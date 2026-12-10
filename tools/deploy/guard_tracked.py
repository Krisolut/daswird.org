"""Guard against accidentally tracked internal content (.gitignore alone is not enough).

    python tools/deploy/guard_tracked.py            # staged/index content (pre-commit)
    python tools/deploy/guard_tracked.py --rev HEAD # a committed revision (CI, release)

Fails if .concept/, .impeccable/ (or other forbidden paths), symlinks/submodules or paths that are not
classified in policy.json are tracked. Install locally (repo-local, nothing global):
    git config core.hooksPath tools/deploy/hooks
"""
import argparse, sys
import os as _os; sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import boundary as b

ap = argparse.ArgumentParser()
ap.add_argument("--rev")
a = ap.parse_args()
pol = b.load_policy()
entries = b.tracked_entries(b.git("rev-parse", a.rev).strip() if a.rev else None)
errs = b.guard_tracked(entries, pol)
if errs:
    print("tracked-path guard FAILED:"); [print("  - " + e) for e in errs]; sys.exit(1)
print("tracked-path guard ok: %d tracked paths classified" % len(entries))
