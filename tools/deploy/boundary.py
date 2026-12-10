"""Shared logic of the public release boundary: policy, classification, artifact inventory, checks.

Used by build_artifact.py, check_boundary.py and guard_tracked.py. Standard library only.
Never follows symlinks or junctions; never reads outside the directory it is given.
"""
import hashlib, json, os, re, stat, subprocess
from urllib.parse import urlsplit, unquote

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
POLICY_PATH = os.path.join(HERE, "policy.json")


def load_policy(path=None):
    with open(path or POLICY_PATH, encoding="utf-8") as f:
        return json.load(f)


def glob_re(g):
    out, i = "", 0
    while i < len(g):
        if g.startswith("**/", i):
            out += "(?:.*/)?"; i += 3
        elif g.startswith("**", i):
            out += ".*"; i += 2
        elif g[i] == "*":
            out += "[^/]*"; i += 1
        else:
            out += re.escape(g[i]); i += 1
    return re.compile("^" + out + "$")


def matches(path, globs):
    return any(glob_re(g).match(path) for g in globs)


def git(*args, repo=None, binary=False, check=True):
    p = subprocess.run(["git", "-C", repo or REPO, *args], capture_output=True, check=False)
    if check and p.returncode:
        raise RuntimeError("git %s failed: %s" % (" ".join(args), p.stderr.decode("utf-8", "replace").strip()))
    return p.stdout if binary else p.stdout.decode("utf-8", "replace")


# ---- tracked-path guard ----------------------------------------------------------------------------
def tracked_entries(rev=None, repo=None):
    """[(mode, path)] of a revision, or of the index when rev is None."""
    if rev:
        out = git("ls-tree", "-r", "-z", rev, repo=repo)
        return [(e.split(" ", 1)[0], e.split("\t", 1)[1]) for e in out.split("\0") if e]
    out = git("ls-files", "-s", "-z", repo=repo)
    return [(e.split(" ", 1)[0], e.split("\t", 1)[1]) for e in out.split("\0") if e]


def classify(path, pol):
    if matches(path, pol["forbidden_tracked"]):
        return "forbidden"
    if path in set(pol["deploy"]):
        return "deploy"
    if matches(path, pol["repo_only"]):
        return "repo_only"
    return "unclassified"


def guard_tracked(entries, pol):
    """Errors for tracked paths that must never be in the repository or that are not classified."""
    errs = []
    for mode, p in entries:
        c = classify(p, pol)
        if c == "forbidden":
            errs.append("forbidden path is tracked: " + p)
        elif c == "unclassified":
            errs.append("tracked path not classified in tools/deploy/policy.json (deploy or repo_only): " + p)
        if mode in ("120000", "160000"):
            errs.append("tracked %s (symlink/submodule) is not allowed: %s" % ("symlink" if mode == "120000" else "gitlink", p))
    have = {p for _, p in entries}
    for p in pol["deploy"]:
        if p not in have:
            errs.append("deploy path missing from the revision: " + p)
    return errs


# ---- artifact inventory --------------------------------------------------------------------------------
def is_link_like(path):
    try:
        st = os.lstat(path)
    except OSError:
        return True
    if stat.S_ISLNK(st.st_mode):
        return True
    if getattr(st, "st_file_attributes", 0) & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400):
        return True                                                    # Windows junction / reparse point
    return False


def inventory(root):
    """(files, problems): relative posix paths of regular files; links/junctions are reported, never followed."""
    files, problems = [], []
    stack = [""]
    while stack:
        rel = stack.pop()
        d = os.path.join(root, rel) if rel else root
        for e in sorted(os.scandir(d), key=lambda e: e.name):
            r = (rel + "/" + e.name) if rel else e.name
            full = os.path.join(root, r.replace("/", os.sep))
            if is_link_like(full):
                problems.append("symlink/junction in artifact (not followed): " + r)
            elif e.is_dir(follow_symlinks=False):
                stack.append(r)
            elif e.is_file(follow_symlinks=False):
                files.append(r)
            else:
                problems.append("special file in artifact: " + r)
    return sorted(files), problems


def sha256_file(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


# ---- reference extraction --------------------------------------------------------------------------------
ATTR = re.compile(r"""\b(?:href|src|poster|data-src|action)\s*=\s*(?:"([^"]*)"|'([^']*)')""", re.I)
SRCSET = re.compile(r"""\bsrcset\s*=\s*(?:"([^"]*)"|'([^']*)')""", re.I)
META = re.compile(r"""<meta\b[^>]*\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>""", re.I)
CSSURL = re.compile(r"""url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)""", re.I)
CSSIMPORT = re.compile(r"""@import\s+(?:"([^"]*)"|'([^']*)')""", re.I)


def extract_refs(text, ext):
    refs = []
    if ext in (".html", ".svg"):
        for m in ATTR.finditer(text):
            refs.append(m.group(1) if m.group(1) is not None else m.group(2))
        for m in SRCSET.finditer(text):
            for part in (m.group(1) or m.group(2) or "").split(","):
                if part.strip():
                    refs.append(part.strip().split()[0])
        for m in META.finditer(text):                                  # og:image etc. (only when it looks like a URL/path)
            v = m.group(1) if m.group(1) is not None else m.group(2)
            if re.match(r"^(https?:)?//|^/", v or "") and re.search(r"\.(png|jpe?g|svg|webp|gif)\b", v):
                refs.append(v)
    if ext in (".css", ".html", ".svg"):
        for m in CSSURL.finditer(text):
            refs.append(next(g for g in m.groups() if g is not None))
        for m in CSSIMPORT.finditer(text):
            refs.append(m.group(1) or m.group(2))
    return [r.strip() for r in refs if r and r.strip()]


def resolve_ref(ref, page, pol):
    """('ok', artifact_path) | ('skip', why) | ('outside', why). page is the artifact-relative file containing ref."""
    if ref.startswith(("#", "mailto:", "tel:", "data:", "javascript:", "blob:")) or "{{" in ref:
        return "skip", "non-file reference"
    u = urlsplit(ref)
    if u.scheme in ("http", "https") or ref.startswith("//"):
        host = (u.hostname or "").lower()
        if host not in pol["own_hosts"]:
            return "skip", "external host"
        p = u.path
    elif u.scheme:
        return "outside", "unexpected scheme " + u.scheme
    else:
        p = u.path
    if not p:
        return "skip", "empty path"
    p = unquote(p)
    if p.startswith("/"):
        parts = p.lstrip("/")
    else:
        parts = os.path.normpath(os.path.join(os.path.dirname(page), p)).replace(os.sep, "/")
    norm = os.path.normpath(parts).replace(os.sep, "/")
    if norm == ".." or norm.startswith("../") or os.path.isabs(norm):
        return "outside", "resolves above the artifact root: " + ref
    if norm == ".":
        norm = ""
    return "ok", norm


def check_artifact(root, pol, rev=None, repo=None):
    """Returns (errors, manifest). Empty errors = boundary satisfied."""
    errs = []
    root = os.path.abspath(root)
    if not os.path.isdir(root) or is_link_like(root):
        return ["artifact root missing or a link: " + root], None
    files, problems = inventory(root)
    errs += problems
    allowed, have = set(pol["deploy"]), set(files)
    for p in sorted(have - allowed):
        errs.append("unexpected file (not in allowlist): " + p)
    for p in sorted(allowed - have):
        errs.append("missing allowlisted file: " + p)
    for p in sorted(set(pol["mandatory"]) - have):
        errs.append("missing MANDATORY file: " + p)
    for p in files:
        if matches(p, pol["forbidden_in_artifact"]):
            errs.append("forbidden internal path in artifact: " + p)
    text_exts = set(pol["text_exts"])
    forb = [re.compile(x) for x in pol["forbidden_text"]]
    manifest_files = []
    for p in files:
        full = os.path.join(root, p.replace("/", os.sep))
        manifest_files.append({"path": p, "size": os.path.getsize(full), "sha256": sha256_file(full)})
        ext = os.path.splitext(p)[1].lower()
        if ext not in text_exts:
            continue
        try:
            text = open(full, encoding="utf-8").read()
        except UnicodeDecodeError:
            errs.append("text file is not UTF-8: " + p); continue
        for rx in forb:
            m = rx.search(text)
            if m:
                errs.append("local/internal path reference in %s: %r" % (p, text[max(0, m.start() - 10):m.end() + 25].replace("\n", " ")))
        for ref in extract_refs(text, ext):
            kind, val = resolve_ref(ref, p, pol)
            if kind == "outside":
                errs.append("reference outside the artifact in %s: %s (%s)" % (p, ref, val))
            elif kind == "ok":
                t = val
                if t == "" or (t not in have and (t.rstrip("/") + "/index.html") in have):
                    continue                                           # directory URL served by its index.html
                if matches(t, pol["forbidden_in_artifact"]):
                    errs.append("reference to forbidden path in %s: %s" % (p, ref))
                elif t not in have:
                    errs.append("reference to a file that is not in the artifact in %s: %s" % (p, ref))
    if rev:                                                           # artifact bytes == committed blobs
        for f in manifest_files:
            try:
                want = git("rev-parse", "%s:%s" % (rev, f["path"]), repo=repo).strip()
                full = os.path.join(root, f["path"].replace("/", os.sep))
                got = git("hash-object", "--path", f["path"], full, repo=repo).strip()
            except RuntimeError as e:
                errs.append("cannot compare with revision: %s (%s)" % (f["path"], e)); continue
            if want != got:
                errs.append("artifact file differs from revision %s: %s" % (rev[:12], f["path"]))
    tree = hashlib.sha256("".join("%s\0%s\n" % (f["path"], f["sha256"]) for f in manifest_files).encode()).hexdigest()
    return errs, {"schema": 1, "source": rev, "treeSha256": tree, "files": manifest_files}
