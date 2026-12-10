"""Technical checks for the explainer pages, current and archived (AP2).

    python tools/check_site.py

Design lint (impeccable) excludes the archived v1 pages; these technical checks do not:
link and asset integrity, HTML structure, references between ids, basic accessibility
facts, security hygiene, generator consistency and historical integrity of the archive.
Exit code 1 if any error is found. Warnings are reported, not fatal.
"""
import os, re, subprocess, sys
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
PAGES = ["what-is-visjar/index.html", "de/was-ist-visjar/index.html",
         "what-is-visjar/versions/index.html", "de/was-ist-visjar/versionen/index.html",
         "what-is-visjar/v1/index.html", "de/was-ist-visjar/v1/index.html"]
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr",
        "path", "circle", "rect", "line", "stop", "polyline", "polygon", "ellipse", "use"}
SVG_SELF = {"path", "circle", "rect", "line", "stop", "polyline", "polygon", "ellipse", "use", "clippath", "lineargradient", "radialgradient"}


class P(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.errors, self.ids, self.refs, self.urls = [], [], {}, [], []
        self.h1, self.imgs_no_alt, self.blank_no_rel, self.handlers, self.external = 0, 0, 0, [], []
        self.btn, self.btn_text, self.unnamed_buttons, self.html_lang = None, "", 0, None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "html": self.html_lang = a.get("lang")
        if "id" in a:
            if a["id"] in self.ids: self.errors.append("duplicate id '%s'" % a["id"])
            self.ids[a["id"]] = tag
        for k in ("aria-controls", "aria-labelledby", "aria-describedby", "for"):
            if k in a: self.refs += [(k, r) for r in a[k].split()]
        for k in ("href", "src"):
            if a.get(k): self.urls.append((tag, k, a[k]))
        if tag in ("script", "link") and re.match(r"https?://", a.get("src") or (a.get("href") if a.get("rel") == "stylesheet" else "") or ""):
            self.external.append(a.get("src") or a.get("href"))
        if tag == "h1": self.h1 += 1
        if tag == "img" and "alt" not in a: self.imgs_no_alt += 1
        if tag == "a" and a.get("target") == "_blank" and "noopener" not in (a.get("rel") or ""): self.blank_no_rel += 1
        self.handlers += [k for k in a if k.startswith("on")]
        if tag == "button": self.btn, self.btn_text = a, ""
        if tag not in VOID: self.stack.append((tag, self.getpos()[0]))

    def handle_startendtag(self, tag, attrs):
        if tag not in VOID and tag not in SVG_SELF: self.errors.append("self-closed non-void <%s/>" % tag)
        self.handle_starttag(tag, attrs)
        if tag not in VOID: self.stack.pop()

    def handle_endtag(self, tag):
        if tag == "button" and self.btn is not None:
            if not (self.btn_text.strip() or self.btn.get("aria-label")) and not self.btn.get("data-m"): self.unnamed_buttons += 1
            self.btn = None
        if tag in VOID: return
        if not self.stack: self.errors.append("stray </%s> line %d" % (tag, self.getpos()[0])); return
        if self.stack[-1][0] == tag: self.stack.pop(); return
        if tag in [t for t, _ in self.stack]:
            while self.stack and self.stack[-1][0] != tag:
                t, line = self.stack.pop(); self.errors.append("unclosed <%s> (line %d)" % (t, line))
            self.stack.pop()
        else:
            self.errors.append("unexpected </%s> line %d" % (tag, self.getpos()[0]))

    def handle_data(self, d):
        if self.btn is not None: self.btn_text += d


def resolve(page, url):
    u = urlsplit(url)
    if u.scheme or url.startswith("#") or url.startswith("mailto:"): return None
    path = os.path.normpath(os.path.join(os.path.dirname(os.path.join(ROOT, page)), unquote(u.path)))
    if url.endswith("/") or os.path.isdir(path): path = os.path.join(path, "index.html")
    return path


def run(cmd):
    r = subprocess.run([sys.executable] + cmd, cwd=ROOT, capture_output=True, text=True)
    return r.returncode == 0, (r.stdout + r.stderr).strip().splitlines()[-1:] or [""]


def main():
    errors = warnings = 0
    for page in PAGES:
        src = open(os.path.join(ROOT, page), encoding="utf-8").read()
        p = P(); p.feed(src)
        e, w = list(p.errors), []
        for t, line in p.stack: e.append("unclosed <%s> (line %d)" % (t, line))
        for k, r in p.refs:
            if r not in p.ids: e.append("%s -> missing id '%s'" % (k, r))
        for tag, k, url in p.urls:
            f = resolve(page, url)
            if f and not os.path.exists(f): e.append("broken %s %s=%s" % (tag, k, url))
        if p.external: e.append("external runtime resources: %s" % p.external)
        if p.handlers: e.append("inline event handlers: %s" % sorted(set(p.handlers)))
        if p.blank_no_rel: e.append("%d target=_blank without noopener" % p.blank_no_rel)
        if not p.html_lang: e.append("<html> without lang")
        if p.h1 != 1: w.append("%d <h1> elements" % p.h1)
        if p.imgs_no_alt: e.append("%d <img> without alt" % p.imgs_no_alt)
        if p.unnamed_buttons: e.append("%d buttons without accessible name" % p.unnamed_buttons)
        if re.search(r'(href|src)="http://', src): w.append("plain http:// link")
        robots = re.search(r'<meta name="robots" content="([^"]+)"', src)
        if "/v1/" in page and (not robots or "noindex" not in robots.group(1)): e.append("archived page is indexable")
        n_urls = len([u for u in p.urls if resolve(page, u[2])])
        status = "ok" if not e else "FAIL"
        print("%-42s %-4s  %d local refs, %d ids%s" % (page, status, n_urls, len(p.ids), ("  warn: " + "; ".join(w)) if w else ""))
        for x in e: print("    error:", x)
        errors += len(e); warnings += len(w)
    for name, cmd in (("generator", ["tools/build_explainer.py", "--check"]), ("archive v1", ["tools/archive/v1/make_archive.py", "--verify"])):
        ok, out = run(cmd)
        print("%-42s %-4s  %s" % (name, "ok" if ok else "FAIL", out[0]))
        errors += 0 if ok else 1
    print("\n%d error(s), %d warning(s)" % (errors, warnings))
    sys.exit(1 if errors else 0)


if __name__ == "__main__":
    main()
