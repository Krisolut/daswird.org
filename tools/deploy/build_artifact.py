"""Build the deployment artifact from a committed revision, never from the working directory.

    python tools/deploy/build_artifact.py --rev HEAD --out <new empty dir>

Writes exactly the files listed in policy.json['deploy'], taken as blobs from the given git revision
(git show), so untracked files, junctions, local edits and CRLF conversion cannot leak in. Refuses to
run if a tracked path is forbidden/unclassified. Prints the tree hash. Nothing is pushed or published.
"""
import argparse, os, shutil, sys
import os as _os; sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import boundary as b

ap = argparse.ArgumentParser()
ap.add_argument("--rev", default="HEAD")
ap.add_argument("--out", required=True)
a = ap.parse_args()
pol = b.load_policy()
rev = b.git("rev-parse", "--verify", a.rev + "^{commit}").strip()
errs = b.guard_tracked(b.tracked_entries(rev), pol)
if errs:
    print("tracked-path guard failed for %s:" % rev[:12]); [print("  - " + e) for e in errs]; sys.exit(1)
out = os.path.abspath(a.out)
if os.path.exists(out) and (b.is_link_like(out) or os.listdir(out)):
    sys.exit("output directory exists and is not empty (or is a link): " + out)
repo = os.path.abspath(b.REPO)
if out == repo or out.startswith(repo + os.sep):
    sys.exit("output directory must be outside the repository")
os.makedirs(out, exist_ok=True)
for p in pol["deploy"]:
    data = b.git("show", "%s:%s" % (rev, p), binary=True)
    dest = os.path.join(out, p.replace("/", os.sep))
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "wb") as f:
        f.write(data)
print("artifact built from %s: %d files -> %s" % (rev[:12], len(pol["deploy"]), out))
