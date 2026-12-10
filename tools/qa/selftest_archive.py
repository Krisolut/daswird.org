"""Self-test of the V1 archive integrity check (make_archive.py --verify) with positive and negative controls.

    python tools/qa/selftest_archive.py

Everything happens in throw-away clones below the system temp dir; the working tree and the global
git configuration are never touched (core.autocrlf is set per clone with `git clone -c`).
The make_archive.py of the working tree is copied into each clone so the tool under test is the
one being edited, the data under test is the committed state (HEAD).

Controls (the expected result is part of the test):
  P1 LF checkout   (core.autocrlf=false)            -> verify passes
  P2 CRLF checkout (core.autocrlf=true), precondition: text assets really contain CRLF -> verify passes
  N1 one byte changed in a CSS asset (CRLF checkout) -> detected, file named
  N2 one byte changed in a PNG asset                 -> detected
  N3 PNG with 0x0A bytes expanded to CRLF (binary must not be normalized) -> detected
  N4 text change in the archived page                -> detected
  N5 archived asset removed                          -> detected
  N6 text asset with real change AND CRLF endings (CRLF checkout) -> detected (a line-ending artifact must not hide it)
  N7 CRLF content in a checkout WITHOUT conversion (autocrlf=false) -> detected (git would see a real change)
"""
import os, shutil, subprocess, sys, tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(HERE, "..", ".."))
TOOL = os.path.join("tools", "archive", "v1", "make_archive.py")
ADIR = os.path.join("assets", "archive", "v1")


def run(args, cwd=None, **kw):
    return subprocess.run(args, cwd=cwd, capture_output=True, text=True, encoding="utf-8", **kw)


def clone(base, name, autocrlf):
    dest = os.path.join(base, name)
    p = run(["git", "clone", "-q", "--no-hardlinks", "-c", "core.autocrlf=" + autocrlf, REPO, dest])
    if p.returncode:
        raise SystemExit("clone failed: " + p.stderr)
    shutil.copy2(os.path.join(REPO, TOOL), os.path.join(dest, TOOL))      # tool under test = working tree version
    return dest


def verify(root):
    p = run([sys.executable, "-I", "-X", "utf8", os.path.join(root, TOOL), "--verify"], cwd=root)
    return p.returncode, (p.stdout + p.stderr).strip()


def rw(path, fn, mode="rb"):
    with open(path, "rb") as f:
        d = f.read()
    with open(path, "wb") as f:
        f.write(fn(d))


results = []


def check(name, ok, detail=""):
    results.append((name, ok))
    print(("ok   " if ok else "FAIL ") + name + (" - " + detail if detail else ""))


def main():
    base = tempfile.mkdtemp(prefix="visjar-archive-selftest-")
    try:
        lf = clone(base, "lf", "false")
        rc, out = verify(lf)
        check("P1 LF checkout passes", rc == 0, out.splitlines()[-1] if out else "")

        crlf = clone(base, "crlf", "true")
        css = os.path.join(crlf, ADIR, "explainer.css")
        has_crlf = b"\r\n" in open(css, "rb").read()
        check("P2 precondition: CRLF checkout really has CRLF text assets", has_crlf)
        rc, out = verify(crlf)
        check("P2 CRLF checkout (autocrlf=true) passes", rc == 0, out.splitlines()[-1] if out else "")

        # N1: CSS one byte changed, file keeps CRLF endings
        rw(css, lambda d: d.replace(b"a", b"b", 1))
        rc, out = verify(crlf)
        check("N1 changed CSS detected", rc != 0 and "explainer.css" in out, out[-120:])
        run(["git", "checkout", "--", os.path.join(ADIR, "explainer.css")], cwd=crlf)   # restore (CRLF again)

        png = os.path.join(crlf, ADIR, "apple-touch-icon.png")
        orig_png = open(png, "rb").read()
        rw(png, lambda d: d[:-5] + bytes([d[-5] ^ 1]) + d[-4:])
        rc, out = verify(crlf)
        check("N2 changed PNG detected", rc != 0 and "apple-touch-icon.png" in out, out[-120:])
        open(png, "wb").write(orig_png.replace(b"\n", b"\r\n"))
        rc, out = verify(crlf)
        check("N3 PNG with LF->CRLF (binary not normalized) detected", rc != 0 and "apple-touch-icon.png" in out and b"\n" in orig_png, out[-120:])
        open(png, "wb").write(orig_png)

        page = os.path.join(crlf, "what-is-visjar", "v1", "index.html")
        rw(page, lambda d: d.replace(b"VISJAR", b"VISJAX", 1))
        rc, out = verify(crlf)
        check("N4 changed archived page detected", rc != 0 and "what-is-visjar/v1/index.html" in out, out[-120:])
        run(["git", "checkout", "--", "what-is-visjar/v1/index.html"], cwd=crlf)

        svg = os.path.join(crlf, ADIR, "favicon.svg")
        os.remove(svg)
        rc, out = verify(crlf)
        check("N5 missing asset detected", rc != 0 and "favicon.svg" in out, out[-120:])
        run(["git", "checkout", "--", os.path.join(ADIR, "favicon.svg")], cwd=crlf)

        js = os.path.join(crlf, ADIR, "visjar-assistant.js")
        before = open(js, "rb").read()
        rw(js, lambda d: d.replace(b"\r\n", b"\n").replace(b"function", b"functiOn", 1).replace(b"\n", b"\r\n"))
        check("N6 precondition: the mutation changed the file and kept CRLF", open(js, "rb").read() != before and b"\r\n" in open(js, "rb").read())
        rc, out = verify(crlf)
        check("N6 real change inside a CRLF text file detected", rc != 0 and "visjar-assistant.js" in out, out[-120:])
        run(["git", "checkout", "--", os.path.join(ADIR, "visjar-assistant.js")], cwd=crlf)
        rc, out = verify(crlf)
        check("P2b CRLF checkout passes again after restoring", rc == 0, out.splitlines()[-1] if out else "")

        css_lf = os.path.join(lf, ADIR, "explainer.css")
        rw(css_lf, lambda d: d.replace(b"\n", b"\r\n"))
        rc, out = verify(lf)
        check("N7 CRLF content without conversion detected", rc != 0 and "explainer.css" in out, out[-120:])
    finally:
        shutil.rmtree(base, ignore_errors=True)
    bad = [n for n, ok in results if not ok]
    print("\n%d/%d controls as expected" % (len(results) - len(bad), len(results)))
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
