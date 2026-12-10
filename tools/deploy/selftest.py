"""Self-test of the deployment boundary with positive and negative controls (isolated temp dirs only).

    python tools/deploy/selftest.py [--rev HEAD]

Expected failures of the negative controls are the PASS condition; a control whose injected fault is
NOT detected is a QA defect and makes this script fail (exit 1).
"""
import argparse, hashlib, http.server, json, os, shutil, subprocess, sys, tempfile, threading, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import boundary as b

ap = argparse.ArgumentParser()
ap.add_argument("--rev", default="HEAD")
a = ap.parse_args()
pol = b.load_policy()
rev = b.git("rev-parse", a.rev).strip()
base = tempfile.mkdtemp(prefix="visjar-deploy-selftest-")
results = []


def check(name, ok, detail=""):
    results.append(ok)
    print(("ok   " if ok else "FAIL ") + name + (" - " + detail if detail else ""))


def fresh(name):
    d = os.path.join(base, name)
    subprocess.run([sys.executable, "-I", "-X", "utf8", os.path.join(b.HERE, "build_artifact.py"), "--rev", rev, "--out", d], check=True, capture_output=True)
    return d


def detect(name, d, needle, use_rev=True):
    errs, _ = b.check_artifact(d, pol, rev=rev if use_rev else None)
    hit = [e for e in errs if needle in e]
    check(name, bool(hit), (hit[0] if hit else "NOT DETECTED; errors=%s" % errs[:3])[:150])


def edit(path, fn):
    with open(path, "rb") as f:
        d = f.read()
    with open(path, "wb") as f:
        f.write(fn(d))


try:
    good = fresh("good")
    errs, man = b.check_artifact(good, pol, rev=rev)
    check("P1 correct artifact accepted", not errs, "; ".join(errs[:2]))
    have = {f["path"] for f in man["files"]}
    check("P2 landing page, both languages, V2 explainer, versions and V1 archive present",
          all(p in have for p in ["index.html", "de/index.html", "what-is-visjar/index.html", "de/was-ist-visjar/index.html",
                                  "what-is-visjar/v1/index.html", "de/was-ist-visjar/v1/index.html", "what-is-visjar/versions/index.html",
                                  "de/was-ist-visjar/versionen/index.html", "assets/archive/v1/explainer.css", "CNAME"]))
    b2 = fresh("good2")
    check("P3 build is reproducible (identical tree hash)", b.check_artifact(b2, pol, rev=rev)[1]["treeSha256"] == man["treeSha256"])
    gerrs = b.guard_tracked(b.tracked_entries(rev), pol)
    check("P4 tracked-path guard accepts the revision", not gerrs, "; ".join(gerrs[:2]))

    d = fresh("n-internal"); os.makedirs(os.path.join(d, "tools")); open(os.path.join(d, "tools", "x.py"), "w").write("x=1\n")
    detect("N1 added internal file (tools/) detected", d, "tools/x.py")
    d = fresh("n-concept"); os.makedirs(os.path.join(d, ".concept")); open(os.path.join(d, ".concept", "a.md"), "w").write("secret\n")
    detect("N2 .concept/ content detected", d, ".concept/a.md")
    d = fresh("n-unexpected"); open(os.path.join(d, "extra.txt"), "w").write("hi\n")
    detect("N3 unexpected file detected", d, "unexpected file")
    d = fresh("n-missing"); os.remove(os.path.join(d, "de", "index.html"))
    detect("N4 missing site file detected", d, "missing MANDATORY file: de/index.html")
    d = fresh("n-missing-asset"); os.remove(os.path.join(d, "assets", "explainer.css"))
    detect("N4b missing stylesheet detected (also as broken reference)", d, "reference to a file that is not in the artifact")
    d = fresh("n-extref")
    edit(os.path.join(d, "index.html"), lambda x: x.replace(b"</body>", b'<img src="file:///E:/VISJAR/Projects/daswird.org-internal/x.png"></body>', 1))
    detect("N5 reference to an external local workspace (file://) detected", d, "index.html")
    d = fresh("n-updir")
    edit(os.path.join(d, "de", "index.html"), lambda x: x.replace(b"</body>", b'<img src="../../daswird.org-internal/x.png"></body>', 1))
    detect("N5b reference above the artifact root detected", d, "reference outside the artifact")
    d = fresh("n-winpath")
    edit(os.path.join(d, "assets", "landing.js"), lambda x: x + b"\n// E:\\VISJAR\\Projects\\notes\n")
    detect("N5c absolute local path in a script detected", d, "local/internal path reference")
    d = fresh("n-css")
    edit(os.path.join(d, "assets", "landing.css"), lambda x: x + b"\n.a{background:url(/.concept/x.png)}\n")
    detect("N5d CSS reference to forbidden path detected", d, ".concept")
    d = fresh("n-changed")
    edit(os.path.join(d, "assets", "landing.js"), lambda x: x + b"\n// tampered\n")
    detect("N6 artifact file differs from the committed revision detected", d, "differs from revision")

    d = fresh("n-link"); outside = os.path.join(base, "outside"); os.makedirs(outside); open(os.path.join(outside, "secret.txt"), "w").write("x")
    link = os.path.join(d, "linked")
    try:
        if os.name == "nt":
            subprocess.run(["cmd", "/c", "mklink", "/J", link, outside], check=True, capture_output=True)
        else:
            os.symlink(outside, link)
        errs, _ = b.check_artifact(d, pol, rev=rev)
        check("N7 junction/symlink detected and not followed", any("symlink/junction" in e for e in errs) and not any("secret.txt" in e for e in errs), "; ".join(errs[:2])[:150])
        if os.name == "nt":
            os.rmdir(link)                                                   # removes the junction only
    except (subprocess.CalledProcessError, OSError) as e:
        check("N7 junction/symlink detected and not followed", False, "could not create link: %s" % e)
    check("N7b junction target untouched", os.path.exists(os.path.join(outside, "secret.txt")))

    # tracked-path guard in an isolated throw-away repository
    t = os.path.join(base, "trepo"); os.makedirs(t)
    run = lambda *c: subprocess.run(["git", "-C", t, "-c", "user.email=t@example.invalid", "-c", "user.name=t", *c], check=True, capture_output=True)
    run("init", "-q"); os.makedirs(os.path.join(t, ".concept")); open(os.path.join(t, ".concept", "n.md"), "w").write("x")
    open(os.path.join(t, "index.html"), "w").write("<html></html>")
    run("add", "-f", ".concept/n.md", "index.html")
    errs = b.guard_tracked(b.tracked_entries(None, repo=t), pol)
    check("N8 tracked .concept/ content detected by the guard", any("forbidden path is tracked: .concept/n.md" in e for e in errs))
    run("rm", "-q", "--cached", ".concept/n.md"); open(os.path.join(t, "new.txt"), "w").write("x"); run("add", "new.txt")
    errs = b.guard_tracked(b.tracked_entries(None, repo=t), pol)
    check("N9 unclassified tracked path detected by the guard", any("new.txt" in e and "not classified" in e for e in errs))
    os.makedirs(os.path.join(t, ".impeccable")); open(os.path.join(t, ".impeccable", "cfg.json"), "w").write("{}"); run("add", "-f", ".impeccable/cfg.json")
    errs = b.guard_tracked(b.tracked_entries(None, repo=t), pol)
    check("N10 tracked .impeccable/ content detected by the guard", any(".impeccable/cfg.json" in e for e in errs))
    p = subprocess.run([sys.executable, "-I", "-X", "utf8", os.path.join(b.HERE, "check_boundary.py"), os.path.join(base, "n-internal")], capture_output=True, text=True)
    check("N11 CLI exit code is 1 on a violation", p.returncode == 1)

    # local preview of the real artifact
    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(s, *x, **k): super().__init__(*x, directory=good, **k)
        def log_message(s, *x): pass
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    port = srv.server_address[1]; bad = []
    for f in man["files"]:
        try:
            r = urllib.request.urlopen("http://127.0.0.1:%d/%s" % (port, f["path"]), timeout=10).read()
            if hashlib.sha256(r).hexdigest() != f["sha256"]:
                bad.append("hash " + f["path"])
        except Exception as e:
            bad.append("%s: %s" % (f["path"], e))
    for u in ["/", "/de/", "/what-is-visjar/", "/de/was-ist-visjar/", "/what-is-visjar/v1/", "/de/was-ist-visjar/v1/"]:
        try:
            if urllib.request.urlopen("http://127.0.0.1:%d%s" % (port, u), timeout=10).status != 200: bad.append(u)
        except Exception as e:
            bad.append("%s: %s" % (u, e))
    srv.shutdown()
    check("P5 local preview serves every artifact file and the directory URLs", not bad, "; ".join(bad[:3]))
finally:
    shutil.rmtree(base, ignore_errors=True)
print("\n%d/%d controls as expected" % (sum(results), len(results)))
sys.exit(0 if all(results) else 1)
