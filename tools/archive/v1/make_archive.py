"""Website v1 archive – reproducible snapshot of the explainer as published in production.

    python tools/archive/v1/make_archive.py            # (re)write the archive
    python tools/archive/v1/make_archive.py --verify   # exit 1 if committed archive differs

Baseline: production branch `main` at 96aba63 (explainer content last changed in bd04222,
published 2026-12-09). Pages and every asset they use are read straight from that commit
with `git show`, so the archive never picks up later edits to shared files. Assets are frozen
into assets/archive/v1/; only paths, the robots/canonical/alternate tags and a small archive
notice are changed. The script also proves that the preserved v1 generator (build_de.py)
still turns the v1 English page into the published German page byte for byte.
"""
import os, subprocess, sys, tempfile

COMMIT = "96aba63"
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
ASSETS = {  # frozen copy: source path in COMMIT -> file name in assets/archive/v1/
    "assets/explainer.css": "explainer.css",
    "assets/explainer.js": "explainer.js",
    "assets/visjar-assistant.css": "visjar-assistant.css",
    "assets/visjar-assistant.js": "visjar-assistant.js",
    "favicon.svg": "favicon.svg",
    "apple-touch-icon.png": "apple-touch-icon.png",
    "og/og-visjar-en.png": "og-visjar-en.png",
    "og/og-visjar-de.png": "og-visjar-de.png",
}
NOTE_STYLE = ("margin:0;padding:9px 20px;background:#000;color:#A79FC0;border-bottom:1px solid #2A2433;"
              "font:13px/1.5 ui-monospace,'Cascadia Mono',Consolas,monospace;text-align:center")
LINK_STYLE = "color:#F2EEFF"


def git(path, binary=False):
    out = subprocess.run(["git", "-C", ROOT, "show", "%s:%s" % (COMMIT, path)], capture_output=True, check=True).stdout
    return out if binary else out.decode("utf-8").replace("\r\n", "\n")


def rep(s, a, b, count=1):
    n = s.count(a)
    assert n == count, (n, a[:80])
    return s.replace(a, b)


def archive_page(s, lang):
    en = lang == "en"
    up = "../../" if en else "../../../"                      # page depth → site root
    a = up + "assets/archive/v1/"
    old = "../" if en else "../../"                           # asset prefix used by the original page
    for f in ("explainer.css", "visjar-assistant.css", "explainer.js", "visjar-assistant.js"):
        s = rep(s, old + "assets/" + f, a + f)
    s = rep(s, old + "favicon.svg", a + "favicon.svg", 3)
    s = rep(s, old + "apple-touch-icon.png", a + "apple-touch-icon.png", 2)
    self_url = "https://daswird.org/what-is-visjar/v1/" if en else "https://daswird.org/de/was-ist-visjar/v1/"
    cur_url = "https://daswird.org/what-is-visjar/" if en else "https://daswird.org/de/was-ist-visjar/"
    s = rep(s, '<link rel="canonical" href="%s">' % cur_url, '<meta name="robots" content="noindex, follow">\n<link rel="canonical" href="%s">' % self_url)
    s = rep(s, '<meta property="og:url" content="%s">' % cur_url, '<meta property="og:url" content="%s">' % self_url)
    s = rep(s, 'hreflang="en" href="https://daswird.org/what-is-visjar/"', 'hreflang="en" href="https://daswird.org/what-is-visjar/v1/"')
    s = rep(s, 'hreflang="de" href="https://daswird.org/de/was-ist-visjar/"', 'hreflang="de" href="https://daswird.org/de/was-ist-visjar/v1/"')
    s = rep(s, 'hreflang="x-default" href="https://daswird.org/what-is-visjar/"', 'hreflang="x-default" href="https://daswird.org/what-is-visjar/v1/"')
    og = "og-visjar-en.png" if en else "og-visjar-de.png"
    s = rep(s, "https://daswird.org/og/" + og, "https://daswird.org/assets/archive/v1/" + og, 2)
    if en:
        s = rep(s, "<title>What is VISJAR?</title>", "<title>What is VISJAR? · website v1 (archived)</title>")
        s = rep(s, 'href="../de/was-ist-visjar/" hreflang="de"', 'href="../../de/was-ist-visjar/v1/" hreflang="de"')
        s = rep(s, 'href="../"', 'href="../../"', 3)                # lockup, back link, footer → home
        note = ('Archived website version 1 · published December 2026 · '
                '<a href="../" style="%s">Current version</a> · <a href="../versions/" style="%s">All versions</a>')
    else:
        s = rep(s, "<title>Was ist VISJAR?</title>", "<title>Was ist VISJAR? · Website v1 (archiviert)</title>")
        s = rep(s, 'href="../../what-is-visjar/" hreflang="en"', 'href="../../../what-is-visjar/v1/" hreflang="en"')
        s = rep(s, 'href="../"', 'href="../../"', 3)                # lockup, back link, footer → German home
        note = ('Archivierte Website-Version 1 · veröffentlicht im Dezember 2026 · '
                '<a href="../" style="%s">Zur aktuellen Version</a> · <a href="../versionen/" style="%s">Alle Versionen</a>')
    note = note % (LINK_STYLE, LINK_STYLE)
    s = rep(s, "<body>\n", '<body>\n<p class="archive-note" role="note" style="%s">%s</p>\n' % (NOTE_STYLE, note))
    return s


def asset_matches(adir, name, src):
    """Byte-exact integrity check that is independent of the checkout's line-ending conversion.

    The working file is hashed the way git would store it (`git hash-object --path`, i.e. through
    git's own clean filter: CRLF->LF only for text files when core.autocrlf=true) and compared with
    the blob id of the baseline. Binary files are never converted, so they stay strictly byte-exact,
    and any real content change (also in a text file) changes the hash. No manual normalization.
    """
    full = os.path.join(adir, name)
    if not os.path.isfile(full):
        return False
    rel = os.path.relpath(full, ROOT).replace(os.sep, "/")
    want = subprocess.run(["git", "-C", ROOT, "rev-parse", "%s:%s" % (COMMIT, src)], capture_output=True, check=True, text=True).stdout.strip()
    got = subprocess.run(["git", "-C", ROOT, "hash-object", "--path", rel, full], capture_output=True, check=True, text=True).stdout.strip()
    return got == want


def main():
    en, de = git("what-is-visjar/index.html"), git("de/was-ist-visjar/index.html")

    # provenance check: the preserved generator reproduces the published German page
    with tempfile.TemporaryDirectory() as tmp:
        src, out = os.path.join(tmp, "en.html"), os.path.join(tmp, "de.html")
        open(src, "w", encoding="utf-8", newline="\n").write(en)
        subprocess.run([sys.executable, os.path.join(HERE, "build_de.py"), src, out], check=True, capture_output=True)
        same = open(out, encoding="utf-8").read() == de
    print("build_de.py reproduces published DE page:", same)
    if not same:
        sys.exit("generator does not reproduce the baseline – archive not written")

    adir = os.path.join(ROOT, "assets", "archive", "v1")
    if "--verify" in sys.argv:                                 # historical integrity check, writes nothing
        bad = [n for src, n in ASSETS.items() if not asset_matches(adir, n, src)]
        for lang, html, path in (("en", en, "what-is-visjar/v1/index.html"), ("de", de, "de/was-ist-visjar/v1/index.html")):
            full = os.path.join(ROOT, path)
            if not os.path.exists(full) or open(full, encoding="utf-8").read().replace("\r\n", "\n") != archive_page(html, lang):
                bad.append(path)
        if bad:
            sys.exit("archive v1 differs from baseline %s: %s" % (COMMIT, ", ".join(bad)))
        print("archive v1 intact: 2 pages + %d assets match baseline %s" % (len(ASSETS), COMMIT))
        return
    os.makedirs(adir, exist_ok=True)
    for src, name in ASSETS.items():
        data = git(src, binary=True)
        open(os.path.join(adir, name), "wb").write(data)
    for lang, html, path in (("en", en, "what-is-visjar/v1/index.html"), ("de", de, "de/was-ist-visjar/v1/index.html")):
        full = os.path.join(ROOT, path)
        os.makedirs(os.path.dirname(full), exist_ok=True)
        open(full, "w", encoding="utf-8", newline="\n").write(archive_page(html, lang))
        print("wrote", path)
    print("frozen assets:", len(ASSETS), "-> assets/archive/v1/")


if __name__ == "__main__":
    main()
