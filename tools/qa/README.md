# QA infrastructure (versioned regression matrix and runner)

Development tooling. It is **not** part of the delivered site (see `tools/deploy/`). No browsers,
`node_modules` or results are stored in the repository.

```text
node tools/qa/qa.mjs --list                                  # suites, runs, areas
node tools/qa/qa.mjs --profile targeted --suite geometry     # one suite, Chrome only (fast iteration)
node tools/qa/qa.mjs --profile regression [--changed origin/main]   # suites selected from the changed files
node tools/qa/qa.mjs --profile release                       # binding gate on the committed candidate
node tools/qa/qa.mjs --profile post-release                  # smoke test of the live site (network)
node tools/qa/selftest.mjs                                   # QA tools: known-good / known-bad controls
```

Options: `--browser chrome,firefox,webkit`, `--out <dir>`, `--parallel <n>` (default 3), `--root <dir>`
(serve another tree, used for negative controls), `--base-url`, `--reuse <summary.json>`,
`--expect-fail` (negative-control mode: the run only passes if a check fails), `--dry-run`,
`--allow-dirty` (rehearsal only, never for the release gate).

## Layout

| path | purpose |
|---|---|
| `matrix/suites.json` | versioned matrix: suites, rows (path, viewport, parameters), runs per browser, areas for the regression profile |
| `matrix/exprs/*.js` | in-page check templates (`{{param}}` placeholders filled from the rows) |
| `evaluate.mjs` | pass/fail rule per suite (positive evidence required, e.g. frames really sampled) |
| `qa.mjs` | runner: server, preflight, execution, evaluation, `summary.json` / `summary.md` |
| `runner.mjs` | browser driver (Chrome CDP, Firefox BiDi, WebKit via external Playwright) |
| `geom.js`, `collide.js`, `scene.js`, `scenarios.js` | in-page measurement scripts (served only with `?qa` by the local test server; for the live site `inject.mjs` runs them inline from the repository, `--inline-scripts`) |
| `syntax.mjs` | syntax checks: executables with `node --check`; matrix templates only after expansion (no unresolved placeholder, no unused row parameter, compile-only) |
| `selftest.mjs`, `selftest_archive.py`, `fixtures/results.json` | validation of the tools themselves |

Results are written **outside** the repository (default: the system temp dir, or `--out`).

## Browsers

* Chrome and Firefox: installed browsers (`VDQA_CHROME`, `VDQA_FIREFOX` override the default Windows paths).
* WebKit: Playwright from a separate directory, **not** from the repository:
  `VDQA_PLAYWRIGHT=<dir with node_modules/playwright>` and `PLAYWRIGHT_BROWSERS_PATH=<dir>/browsers`.
* **A missing required browser is never skipped silently**: the check is reported as `not-run`, the gate
  is marked unmet and the exit code is 2.
* Playwright-WebKit is an engine-level check. It does **not** replace acceptance on a physical iPhone.
* Android is deliberately not covered (open gap, deferred): no emulator, no Chrome-on-Android run.

## Profiles

| profile | selection | static checks |
|---|---|---|
| targeted | `--suite`/`--class`; Chrome unless `--browser` | none |
| regression | suites of the *areas* touched by `git diff <base>...HEAD` (`areas` in `suites.json`); files in no area select everything | syntax, generator (when content changed), selftest (when tools changed) |
| release | **all** suites, all required browsers (Chrome, Firefox, WebKit), committed state only | syntax, selftest, generator, `check_site.py`, archive verify, build + boundary check of the deployment artifact |
| post-release | production smoke tests | none |

Release specifics: the site served to the browsers is the **built deployment artifact**, not the working
tree. Timing-sensitive suites (`collision`) run serially first, all other suites run in parallel
(default 3). If `assets/explainer.figure.js` differs from the base, the full 12-job WebKit collision
matrix runs instead of the 6-job subset. A run that finds a failure in a parallel suite should be repeated
serially (`--parallel 1`) before it is judged; the repetition does not lift a stop condition.

Exit codes: `0` passed, `1` a check failed, `2` gate not met (browser missing, check not executed,
dirty tree), `3` aborted/internal error (the highest applies). Check states: `passed`, `failed`,
`aborted`, `not-run` (with reason), `reused` (with source file, commit and reason).

Evidence reuse (`--reuse`) is allowed only for an identical hash of every input file of the suite
(`inputs` in `suites.json`, evaluator, runner, matrix, expression templates), the same job count and the
same browser version; otherwise the check is executed.

## Which check covers which defect

| defect / class | suite | browsers |
|---|---|---|
| WEB-BUG-001 index button visible for unmapped areas, `[hidden]` overridden by CSS | `index-mapping`, `index-mapping-reduced`, `pause-toggle-reduced` | C, F, W |
| WEB-BUG-002 mobile flow (decision under figure, collapsible legend/log, chips, no forced scroll) | `flow`, `flow-reduced` | C, F, W (touch) |
| WEB-BUG-003 cause 1: rapid scenario changes leave label before geometry | `geometry` (paths `rapid`, `rapidDirect`, `interrupt`) | C, F, W |
| WEB-BUG-003 cause 2: WebKit `commitStyles()` writes the pre-animation value (labels without geometry) | `geometry` (all paths, per-frame invariant) + the pre-fix result is a permanent known-defective fixture (`fixtures/results.json`) | W (mandatory) |
| WEB-BUG-003 module links at the approval gate (also touch) | `geometry` (`linksOk`) | C, F, W + W touch (direct, index) |
| label/node/line collisions, scene jumps, overflow, DE/EN parity | `collision` | C, F, W (subset 6/12; full when the figure engine changed) |
| entry-path equivalence: simulation reached directly equals reached via the index | `geometry` pair rule | C, F, W |
| reduced motion: instant end states, no auto-start, no running animations | `reduced-motion`, `flow-reduced`, `index-mapping-reduced` | C, F (W for flow/index) |
| pause control (WCAG 2.2.2) | `pause-toggle`, `pause-toggle-reduced` | C, F |
| landing page / versions / V1 archive load, no overflow, no broken images | `pages` + `check_site.py` + archive verify | C, F |
| archive integrity regardless of line endings | `selftest_archive.py` | n/a |
| deployment boundary | `tools/deploy/selftest.py`, artifact + boundary check in the release profile | n/a |

Known gaps (documented, not hidden): pause toggle, reduced-motion page checks and the generic pages
check are not run in WebKit; no Android; no physical iOS device in the automated gate; the layout-shift
diagnostic (`ls`) is not a separate suite because the `collision` result carries the layout-shift
measurement.
