"""Public release boundary check (fails on any deviation; writes a manifest as proof).

    python tools/deploy/check_boundary.py <artifact-dir> [--rev <git rev>] [--manifest manifest.json] [--policy file]

Checks: inventory == allowlist (unexpected / missing / mandatory), no forbidden internal paths, no
symlinks or junctions (never followed), no references to files outside the artifact or to forbidden
paths, no absolute local paths, artifact bytes == committed blobs (with --rev); with --rev also the
tracked-path guard (.concept/.impeccable/unclassified/symlinks tracked). Exit 0 = boundary satisfied.
"""
import argparse, json, sys
import os as _os; sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import boundary as b

ap = argparse.ArgumentParser()
ap.add_argument("artifact")
ap.add_argument("--rev")
ap.add_argument("--manifest")
ap.add_argument("--policy")
a = ap.parse_args()
pol = b.load_policy(a.policy)
errs, manifest = b.check_artifact(a.artifact, pol, rev=a.rev)
if a.rev:
    errs += b.guard_tracked(b.tracked_entries(b.git("rev-parse", a.rev).strip()), pol)
if manifest and a.manifest:
    with open(a.manifest, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, indent=1)
if errs:
    print("BOUNDARY VIOLATED (%d):" % len(errs)); [print("  - " + e) for e in errs]; sys.exit(1)
print("boundary ok: %d files, tree sha256 %s" % (len(manifest["files"]), manifest["treeSha256"][:16]))
