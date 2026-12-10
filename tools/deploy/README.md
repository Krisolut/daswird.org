# Controlled deployment and public release boundary

Three strictly separate areas:

1. **Internal local documents** – outside the repository (`.concept/`, `.impeccable/` are only local
   junctions, git-ignored and additionally blocked by the tracked-path guard).
2. **Public GitHub repository** – includes development tools (`tools/`, QA matrix, this directory).
3. **Delivered production site** – only what `policy.json` lists under `deploy`.

`policy.json` is the binding positive list. Every tracked path must be classified as `deploy` (exact file
list), `repo_only` (patterns: `tools/**`, `README.md`, `.gitignore`, `.github/**`, `og/template.html`,
`og/mark-a1.svg`) or is forbidden. A new file is **not** published until it is added to `deploy`
(a reviewed change).

```text
python tools/deploy/build_artifact.py --rev HEAD --out <new dir outside the repo>
python tools/deploy/check_boundary.py <dir> --rev HEAD --manifest manifest.json
python tools/deploy/guard_tracked.py [--rev HEAD]       # index (pre-commit) or a revision
python tools/deploy/selftest.py                          # positive and negative controls (isolated temp dirs)
git config core.hooksPath tools/deploy/hooks             # optional, repo-local pre-commit guard
```

* `build_artifact.py` extracts blobs of a committed revision with `git show`; it never copies the working
  directory, so untracked files, junctions, local edits and CRLF conversion cannot reach the artifact.
* `check_boundary.py` fails on: unexpected or missing files, missing mandatory files, forbidden internal
  paths, symlinks/junctions (never followed), references (href/src/srcset/url()/og:image) to files that are
  not in the artifact or outside it, absolute local paths, and artifact bytes that differ from the revision.
  It writes a manifest (path, size, sha256, tree hash) as proof.
* Intentionally **not** delivered although tracked: `README.md`, `tools/**`, `.gitignore`,
  `og/template.html`, `og/mark-a1.svg` (build sources, not referenced by any page).
* `.nojekyll` and `CNAME` are delivered.

## GitHub Pages (prepared, not activated)

`pages.workflow.yml.draft` is an **inactive draft**. It is deliberately not in `.github/workflows/`, so
pushing it does nothing. Activating it needs separate approval: the repository's Pages source must be
switched from "deploy from branch" to "GitHub Actions", the workflow file copied to `.github/workflows/`,
and the action versions pinned to verified commit SHAs. Until then, production keeps publishing the
`main` branch tree (which, with `.nojekyll`, makes every tracked file public - this is exactly the
exposure the artifact route removes).
