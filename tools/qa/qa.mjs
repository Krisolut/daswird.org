// Central QA runner: one command for the versioned regression matrix (tools/qa/matrix/).
// No dependencies (Node >= 22). Browsers come from tools/qa/runner.mjs (Chrome CDP, Firefox BiDi,
// WebKit via an external Playwright install, see tools/README.md). Nothing here changes the repo.
//
//   node tools/qa/qa.mjs --profile targeted   --suite geometry [--browser chrome]
//   node tools/qa/qa.mjs --profile regression [--changed origin/main]
//   node tools/qa/qa.mjs --profile release    [--out <dir>]
//   node tools/qa/qa.mjs --list                (suites, runs, job counts, areas)
//   node tools/qa/qa.mjs --profile post-release   (smoke test of the live site, needs network)
//
// Exit codes: 0 all required checks passed | 1 at least one check failed | 2 gate not met (required
// browser unavailable, required check not executed, dirty tree in release profile) | 3 aborted /
// internal error (timeouts, crashed browser, missing results). The highest applicable code wins in
// the order 3 > 2 > 1.
// Check states: passed | failed | aborted | not-run (reason) | reused (evidence reference).
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir, platform } from 'node:os';
import { join, resolve, dirname, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateJob, evaluateGroup } from './evaluate.mjs';
import { listJs, isTemplate, checkExecutables, checkMatrix } from './syntax.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(HERE, '..', '..');
const MATRIX = JSON.parse(readFileSync(join(HERE, 'matrix', 'suites.json'), 'utf8'));
const now = () => Date.now();
const sha = b => createHash('sha256').update(b).digest('hex');
const git = (...a) => spawnSync('git', ['-C', REPO, ...a], { encoding: 'utf8' });

// ---- matrix expansion (exported for the self-test) ------------------------------------------------
export function exprText(id) { return readFileSync(join(HERE, 'matrix', MATRIX.exprs_dir, id + '.js'), 'utf8').replace(/\r?\n$/, ''); }
export function expandSuite(suite, select) {
  const jobs = [];
  for (const row of suite.rows) {
    if (select) {
      if (select.w && !select.w.includes(row.w)) continue;
      if (select.path && !(row.v && select.path.includes(row.v.path))) continue;
      if (select.names && !select.names.includes(row.n)) continue;
    }
    let expr = exprText(row.e || suite.expr);
    for (const [k, v] of Object.entries(row.v || {})) expr = expr.split('{{' + k + '}}').join(String(v));
    if (/\{\{\w+\}\}/.test(expr)) throw new Error('unresolved placeholder in ' + suite.id + ':' + row.n);
    jobs.push({ name: row.n, url: row.p, width: row.w, height: row.h, scripts: row.s || suite.scripts || [], expr });
  }
  return jobs;
}
export const matrix = MATRIX;


async function main() {
  const A = process.argv.slice(2);
  const opt = (k, d) => { const i = A.indexOf('--' + k); return i < 0 ? d : (A[i + 1] && !A[i + 1].startsWith('--') ? A[i + 1] : true); };
  const profile = opt('profile', 'targeted'), list = A.includes('--list'), dry = A.includes('--dry-run');
  const csv = k => { const v = opt(k, null); return v && v !== true ? String(v).split(',') : null; };
  const wantSuites = csv('suite'), wantBrowsers = csv('browser'), klass = opt('class', null);
  const timeoutMin = Number(opt('timeout-min', 40)), conc = Number(opt('parallel', 3));
  const outDir = resolve(opt('out', join(tmpdir(), 'visjar-qa', new Date().toISOString().replace(/[:.]/g, '-'))));
  const expectFail = A.includes('--expect-fail');
  const reuseFile = opt('reuse', null);

  if (list) return printList();
  if (!['targeted', 'regression', 'release', 'post-release'].includes(profile)) fatal('unknown --profile ' + profile, 3);

  mkdirSync(join(outDir, 'raw'), { recursive: true });
  const log = []; const L = m => { const s = new Date().toISOString().slice(11, 19) + ' ' + m; log.push(s); console.log(s); };
  const t0 = now(), summary = { schema: 1, tool: 'tools/qa/qa.mjs', profile, startedAt: new Date(t0).toISOString(), args: A, checks: [], gate: { ok: true, unmet: [] } };
  const unmet = r => { summary.gate.ok = false; summary.gate.unmet.push(r); L('GATE: ' + r); };

  // ---- repository / artifact identity ----
  const head = git('rev-parse', 'HEAD').stdout.trim();
  const dirty = git('status', '--porcelain', '--untracked-files=no').stdout.trim().length > 0;
  summary.repo = { commit: head, branch: git('rev-parse', '--abbrev-ref', 'HEAD').stdout.trim(), dirtyTrackedFiles: dirty };

  // ---- select what to run ----
  const sel = selectRuns({ profile, wantSuites, wantBrowsers, klass, changedBase: opt('changed', null) });
  if (sel.error) fatal(sel.error, 3);
  summary.selection = { staticChecks: sel.static, suites: [...new Set(sel.runs.map(r => r.suite.id))], notes: sel.notes };
  if (dry) { console.log(JSON.stringify({ static: sel.static, runs: sel.runs.map(r => ({ suite: r.suite.id, browser: r.run.browser, flags: r.run.flags || [], jobs: r.jobs.length })) }, null, 1)); return; }

  if (profile === 'release' && dirty && !A.includes('--allow-dirty')) unmet('working tree has uncommitted changes to tracked files (release checks the committed candidate; use --allow-dirty only for a rehearsal)');

  // ---- tool/browser preflight ----
  const env = preflight(); summary.tools = env.versions;
  const available = b => env.ok[b];
  for (const b of new Set(sel.runs.map(r => r.run.browser))) if (!available(b)) L('browser "' + b + '" unavailable: ' + env.why[b]);

  // ---- static checks (release/regression) ----
  let artifactDir = null, siteRoot = null, serverClose = null, base = null;
  const exec = (id, title, cmd, args, cwd = REPO) => {
    const s = now(); const p = spawnSync(cmd, args, { cwd, encoding: 'utf8', timeout: 20 * 60 * 1000, maxBuffer: 1 << 26 });
    const ok = p.status === 0; const c = { id, kind: 'static', title, status: ok ? 'passed' : (p.error ? 'aborted' : 'failed'), durationSec: +((now() - s) / 1000).toFixed(1), exitCode: p.status };
    if (!ok) c.output = ((p.stdout || '') + (p.stderr || '')).split('\n').slice(-12).join('\n');
    summary.checks.push(c); L(`static ${id}: ${c.status} (${c.durationSec}s)`); return c;
  };
  const py = 'python';
  const staticDefs = {
    syntax: () => {
      const s0 = now(), all = listJs(join(REPO, 'tools')), exe = all.filter(f => !isTemplate(f)), tpl = all.filter(isTemplate), bad = [];
      for (const b of checkExecutables(exe)) bad.push(b.file + ': ' + b.error);
      const used = new Set(MATRIX.suites.flatMap(s => s.rows.map(r => r.e || s.expr)));
      for (const t of tpl) { const id = t.split(sep).pop().replace(/\.js$/, ''); if (!used.has(id)) bad.push(t + ': template used by no suite'); }
      const tmplOf = (s, r) => exprText(r.e || s.expr);
      bad.push(...checkMatrix(MATRIX.suites, s => expandSuite(s), tmplOf));
      const pyf = listFiles(join(REPO, 'tools'), /\.py$/); for (const f of pyf) { const p = spawnSync(py, ['-I', '-m', 'py_compile', f], { encoding: 'utf8' }); if (p.status) bad.push(f + ': py_compile failed'); }
      const rows = MATRIX.suites.reduce((a, s) => a + s.rows.length, 0);
      summary.checks.push({ id: 'syntax', kind: 'static', title: 'node --check (executables), expanded matrix templates compiled, py_compile', status: bad.length ? 'failed' : 'passed', executables: exe.length, templates: tpl.length, expandedRows: rows, pythonFiles: pyf.length, bad, durationSec: +((now() - s0) / 1000).toFixed(1) });
      L('static syntax: ' + (bad.length ? 'failed ' + bad.join(' | ') : `passed (${exe.length} scripts, ${tpl.length} templates / ${rows} expanded rows, ${pyf.length} python files)`)); },
    generator: () => exec('generator', 'generated pages match templates and texts', py, ['-I', '-X', 'utf8', 'tools/build_explainer.py', '--check']),
    site: () => exec('site', 'structure, links, assets, a11y facts, archive (check_site.py)', py, ['-I', '-X', 'utf8', 'tools/check_site.py']),
    archive: () => exec('archive', 'V1 archive intact vs baseline (line-ending independent)', py, ['-I', '-X', 'utf8', 'tools/archive/v1/make_archive.py', '--verify']),
    selftest: () => { exec('selftest-qa', 'QA runner/evaluator self-test (positive and negative controls)', 'node', ['tools/qa/selftest.mjs']); exec('selftest-archive', 'archive check: LF/CRLF/tamper controls', py, ['-I', '-X', 'utf8', 'tools/qa/selftest_archive.py']); exec('selftest-deploy', 'deployment boundary: positive and negative controls', py, ['-I', '-X', 'utf8', 'tools/deploy/selftest.py']); },
    boundary: () => {
      artifactDir = join(outDir, 'artifact'); rmSync(artifactDir, { recursive: true, force: true });
      const b = exec('artifact', 'build deployment artifact from committed files (positive list)', py, ['-I', '-X', 'utf8', 'tools/deploy/build_artifact.py', '--rev', head, '--out', artifactDir]);
      const c = exec('boundary', 'public release boundary check of the artifact + tracked-path guard', py, ['-I', '-X', 'utf8', 'tools/deploy/check_boundary.py', artifactDir, '--rev', head, '--manifest', join(outDir, 'deploy-manifest.json')]);
      if (b.status === 'passed' && c.status === 'passed' && existsSync(join(outDir, 'deploy-manifest.json'))) { const m = JSON.parse(readFileSync(join(outDir, 'deploy-manifest.json'), 'utf8')); summary.artifact = { rev: head, files: m.files.length, manifestSha256: m.treeSha256 }; }
    }
  };
  for (const s of sel.static) staticDefs[s]();

  // ---- site root served to the browsers ----
  const customRoot = opt('root', null);
  if (customRoot && customRoot !== true) siteRoot = resolve(customRoot);
  else if (artifactDir && existsSync(artifactDir)) siteRoot = artifactDir;
  else siteRoot = REPO;
  summary.siteRoot = customRoot ? 'custom (--root)' : (siteRoot === REPO ? 'working tree' : 'deployment artifact');
  const baseUrl = opt('base-url', null);
  if (sel.runs.some(r => r.suite.base !== 'production') && sel.runs.length) {
    if (baseUrl && baseUrl !== true) base = baseUrl.replace(/\/$/, '');
    else { const s = await startServer(siteRoot); base = s.base; serverClose = s.close; L('test server ' + base + ' serving ' + summary.siteRoot); }
  }

  // ---- reuse of earlier evidence (explicit, only with identical inputs) ----
  const reuse = reuseFile && reuseFile !== true ? JSON.parse(readFileSync(reuseFile, 'utf8')) : null;

  // ---- build work units ----
  const units = [];
  for (const r of sel.runs) {
    const key = r.suite.id + '/' + r.run.browser + ((r.run.flags || []).length ? '+' + r.run.flags.join('+') : '');
    const inputsHash = hashInputs(r.suite);
    const rec = { id: 'browser:' + key, kind: 'browser', suite: r.suite.id, browser: r.run.browser, flags: r.run.flags || [], required: !!r.run.required, jobs: r.jobs.length, inputsHash, timing: !!r.suite.timing };
    const prev = reuse && reuse.checks.find(c => c.id === rec.id && c.status === 'passed' && c.inputsHash === inputsHash && c.jobs === rec.jobs && sameVersion(c, env));
    if (prev) { rec.status = 'reused'; rec.reusedFrom = { file: reuseFile, commit: reuse.repo && reuse.repo.commit, startedAt: reuse.startedAt, reason: 'identical input hash (' + inputsHash.slice(0, 12) + '), job count and browser version' }; rec.browserVersion = prev.browserVersion; summary.checks.push(rec); continue; }
    if (!available(r.run.browser)) { rec.status = 'not-run'; rec.reason = 'browser unavailable: ' + env.why[r.run.browser]; summary.checks.push(rec); if (rec.required || profile !== 'targeted') unmet(rec.id + ' not executed (' + rec.reason + ')'); continue; }
    units.push({ rec, r, key });
  }

  // ---- execute: timing-sensitive checks serially first, then the rest in parallel ----
  const phases = [units.filter(u => u.rec.timing), units.filter(u => !u.rec.timing)];
  summary.phases = [];
  for (const [i, ph] of phases.entries()) {
    if (!ph.length) continue; const p0 = now(); const c = i === 0 ? 1 : Math.max(1, conc);
    L(`phase ${i === 0 ? 'serial (timing-sensitive)' : 'parallel x' + c}: ${ph.length} check(s)`);
    await pool(ph, c, u => runUnit(u, base, outDir, env, timeoutMin, L));
    summary.phases.push({ kind: i === 0 ? 'serial-timing-sensitive' : 'parallel', concurrency: c, checks: ph.length, wallSec: +((now() - p0) / 1000).toFixed(1), sumOfCheckSec: +ph.reduce((a, u) => a + u.rec.durationSec, 0).toFixed(1) });
    ph.forEach(u => summary.checks.push(u.rec));
  }
  // production smoke needs no local server (units ran with absolute base)
  if (serverClose) serverClose();

  // ---- negative-control mode / gate / exit code ----
  const by = s => summary.checks.filter(c => c.status === s);
  const counts = { passed: by('passed').length, failed: by('failed').length, aborted: by('aborted').length, notRun: by('not-run').length, reused: by('reused').length };
  summary.counts = counts; summary.finishedAt = new Date().toISOString(); summary.durationSec = +((now() - t0) / 1000).toFixed(1);
  summary.jobTotals = summary.checks.filter(c => c.jobs && c.status !== 'not-run').reduce((a, c) => { a.jobs += c.jobs; a.passed += c.jobsPassed || 0; a.failed += c.jobsFailed || 0; return a; }, { jobs: 0, passed: 0, failed: 0 });
  let code = 0;
  if (expectFail) { summary.expectFail = true; code = counts.failed > 0 ? 0 : 1; if (code) L('EXPECTED a failing check (negative control), none failed: the check does not detect the known defect'); else L('negative control: failures detected as expected (' + counts.failed + ')'); }
  else { if (counts.failed) code = 1; if (!summary.gate.ok) code = 2; if (counts.aborted) code = 3; }
  summary.exitCode = code;
  writeFileSync(join(outDir, 'summary.json'), JSON.stringify(summary, null, 1));
  writeFileSync(join(outDir, 'summary.md'), humanSummary(summary));
  writeFileSync(join(outDir, 'log.txt'), log.join('\n') + '\n');
  console.log(humanSummary(summary).split('\n').slice(0, 40).join('\n') + '\nresults: ' + outDir);
  process.exit(code);
}

// ---------------------------------------------------------------------------------------------------
function fatal(m, c) { console.error('qa: ' + m); process.exit(c); }

function printList() {
  console.log('Suites (' + MATRIX.suites.length + '):');
  for (const s of MATRIX.suites) {
    console.log(`  ${s.id.padEnd(24)} ${String(s.rows.length).padStart(3)} jobs  ${s.timing ? 'serial' : 'parallel-ok'}  runs: ` + s.runs.map(r => r.browser + (r.flags ? '+' + r.flags.join('+') : '') + (r.required ? '' : '(optional)')).join(', '));
    console.log('      ' + s.title); console.log('      covers: ' + s.covers.join('; '));
  }
  console.log('Areas (regression profile):'); for (const [k, v] of Object.entries(MATRIX.areas)) console.log('  ' + k.padEnd(18) + ' ' + v.files.join(', ') + ' -> ' + (v.suites.join(', ') || '(static checks only)'));
}

function selectRuns({ profile, wantSuites, wantBrowsers, klass, changedBase }) {
  const notes = [], res = { runs: [], static: [], notes };
  let suites = MATRIX.suites;
  const baseRev = () => { for (const r of [changedBase && changedBase !== true ? changedBase : null, 'origin/main', 'main']) if (r && git('rev-parse', '--verify', '-q', r).status === 0) return r; return null; };
  const changedFiles = () => { const b = baseRev(); if (!b) return null; const o = git('diff', '--name-only', b + '...HEAD'); const w = git('diff', '--name-only', 'HEAD'); return [...new Set((o.stdout + '\n' + w.stdout).split('\n').filter(Boolean))]; };
  const globRe = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*') + '$');
  const changed = (profile === 'regression' || profile === 'release') ? changedFiles() : null;
  const figureChanged = changed ? changed.includes('assets/explainer.figure.js') : (profile === 'release');
  if (profile === 'targeted') {
    suites = suites.filter(s => s.base !== 'production');
    if (wantSuites) suites = suites.filter(s => wantSuites.includes(s.id)); else if (klass) suites = suites.filter(s => s.covers.join(' ').toLowerCase().includes(String(klass).toLowerCase()));
    else return { error: 'targeted profile needs --suite <id,...> or --class <text> (see --list)' };
    if (!suites.length) return { error: 'no suite matches' };
  } else if (profile === 'regression') {
    suites = suites.filter(s => s.base !== 'production');
    const aff = new Set(); let unmapped = [];
    if (!changed) { notes.push('no base revision to diff against: all suites selected'); suites.forEach(s => aff.add(s.id)); }
    else {
      for (const f of changed) { let hit = false; for (const a of Object.values(MATRIX.areas)) if (a.files.some(g => globRe(g).test(f))) { hit = true; a.suites.forEach(s => aff.add(s)); if (a.selftest && !res.static.includes('selftest')) res.static.push('selftest'); } if (!hit) unmapped.push(f); }
      if (unmapped.length) { notes.push('files in no documented area -> all suites selected: ' + unmapped.slice(0, 6).join(', ')); suites.forEach(s => aff.add(s.id)); }
      notes.push('changed files vs ' + baseRev() + ': ' + changed.length);
    }
    suites = suites.filter(s => aff.has(s.id)); if (wantSuites) suites = suites.filter(s => wantSuites.includes(s.id));
    res.static.push('syntax'); if (changed && changed.some(f => /^(tools\/(explainer|build_explainer|static_figures)|what-is-visjar|de\/was)/.test(f))) res.static.push('generator');
  } else if (profile === 'release') {
    suites = suites.filter(s => s.base !== 'production');
    res.static = ['syntax', 'selftest', 'generator', 'site', 'archive', 'boundary'];
    if (figureChanged) notes.push('assets/explainer.figure.js changed vs ' + baseRev() + ': full WebKit collision regression');
  } else if (profile === 'post-release') suites = suites.filter(s => s.base === 'production');
  res.static = [...new Set(res.static)];
  for (const s of suites) for (const run of s.runs) {
    if (wantBrowsers && !wantBrowsers.includes(run.browser)) continue;
    if (profile === 'targeted' && !wantBrowsers && run.browser !== 'chrome') continue;      // fast iteration default
    if (profile === 'regression' && !run.required && run.browser === 'webkit') continue;
    if (profile === 'release' && !run.required && run.browser === 'webkit') { notes.push(`${s.id}/${run.browser}: not part of the gate (documented gap)`); continue; }
    let select = run.select;
    if (select && run.full_on && figureChanged) { select = undefined; }                      // full relevant regression when the figure engine changed
    if (select && run.full_on && profile === 'targeted') select = undefined;
    const jobs = expandSuite(s, select);
    res.runs.push({ suite: s, run, jobs });
  }
  return res;
}

function listFiles(dir, re) { const out = []; for (const e of readdirSync(dir, { withFileTypes: true })) { const p = join(dir, e.name); if (e.isSymbolicLink()) continue; if (e.isDirectory()) out.push(...listFiles(p, re)); else if (re.test(e.name)) out.push(p); } return out; }

function hashInputs(suite) {
  const files = new Set(['tools/qa/evaluate.mjs', 'tools/qa/runner.mjs', 'tools/qa/matrix/suites.json']);
  for (const g of suite.inputs || []) files.add(g);
  const h = createHash('sha256');
  for (const f of [...files].sort()) { const p = join(REPO, f); h.update(f + '\0'); if (existsSync(p) && statSync(p).isFile()) h.update(readFileSync(p).toString('latin1').replace(/\r\n/g, '\n')); else h.update('missing'); }
  for (const j of suite.rows) { h.update(j.e || suite.expr || ''); }
  const ex = new Set(suite.rows.map(r => r.e || suite.expr)); for (const e of [...ex].sort()) h.update(exprText(e));
  return h.digest('hex');
}
const sameVersion = (c, env) => c.browserVersion && Object.values(env.versions.browsers).includes(c.browserVersion);

function preflight() {
  const v = { node: process.version, python: (spawnSync('python', ['--version'], { encoding: 'utf8' }).stdout || '').trim(), browsers: {} }, ok = {}, why = {};
  const chrome = process.env.VDQA_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', ff = process.env.VDQA_FIREFOX || 'C:/Program Files/Mozilla Firefox/firefox.exe';
  ok.chrome = existsSync(chrome); why.chrome = ok.chrome ? '' : 'not found at ' + chrome + ' (set VDQA_CHROME)';
  ok.firefox = existsSync(ff); why.firefox = ok.firefox ? '' : 'not found at ' + ff + ' (set VDQA_FIREFOX)';
  const pw = process.env.VDQA_PLAYWRIGHT; ok.webkit = false; why.webkit = 'VDQA_PLAYWRIGHT not set';
  if (pw) {
    const idx = join(pw, 'node_modules', 'playwright', 'index.mjs');
    if (!existsSync(idx)) why.webkit = 'Playwright not found in ' + pw;
    else {
      const p = spawnSync('node', ['-e', `import(${JSON.stringify('file:///' + idx.replace(/\\/g, '/'))}).then(m=>{const e=m.webkit.executablePath();process.stdout.write(e)})`], { encoding: 'utf8', env: process.env });
      const exe = (p.stdout || '').trim();
      if (exe && existsSync(exe)) { ok.webkit = true; why.webkit = ''; try { v.playwright = JSON.parse(readFileSync(join(pw, 'node_modules', 'playwright', 'package.json'), 'utf8')).version; } catch (e) { } } else why.webkit = 'WebKit browser not installed (PLAYWRIGHT_BROWSERS_PATH?)';
    }
  }
  return { ok, why, versions: v };
}

async function pool(items, n, fn) { const q = [...items]; await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) await fn(q.shift()); })); }

async function runUnit(u, base, outDir, env, timeoutMin, L) {
  const { rec, r } = u; const t0 = now(); const prod = r.suite.base === 'production';
  const origin = prod ? 'https://daswird.org' : base;
  const chunk = r.suite.timing ? 1 : 16, parts = [];
  for (let i = 0; i < r.jobs.length; i += chunk) parts.push(r.jobs.slice(i, i + chunk));
  const items = new Map(); rec.chunks = []; let version = null;
  for (const [pi, part] of parts.entries()) {
    const tag = (rec.suite + '__' + rec.browser + (rec.flags.length ? '+' + rec.flags.join('+') : '') + '__' + pi).replace(/[^\w+.-]/g, '_');
    const jf = join(outDir, 'raw', tag + '.jobs.json'), of = join(outDir, 'raw', tag + '.json');
    writeFileSync(jf, JSON.stringify(part.map(j => ({ ...j, url: origin + j.url }))));
    rmSync(of, { force: true });
    const args = [join(HERE, 'runner.mjs'), '--browser', rec.browser, '--jobs', jf, '--out', of]; if (prod) args.push('--inline-scripts'); if (rec.flags.includes('reduce')) args.push('--reduce'); if (rec.flags.includes('touch')) args.push('--touch');
    const c0 = now(); const res = await runChild('node', args, timeoutMin * 60 * 1000, env);
    rec.chunks.push({ jobs: part.map(j => j.name), sec: +((now() - c0) / 1000).toFixed(1), exit: res.code, timedOut: res.timedOut });
    if (existsSync(of)) { try { for (const x of JSON.parse(readFileSync(of, 'utf8'))) { items.set(x.name + '\0' + (items.has(x.name + '\0') ? pi : ''), x); version = version || x.browser; } } catch (e) { } }
  }
  rec.browserVersion = version; rec.durationSec = +((now() - t0) / 1000).toFixed(1);
  const ctx = { reduce: rec.flags.includes('reduce') }; const ev = MATRIX.suites.find(s => s.id === rec.suite).evaluator;
  let passed = 0, failed = 0, aborted = 0; const fails = []; const ordered = [];
  for (const j of r.jobs) {
    const it = [...items.entries()].find(([k]) => k.startsWith(j.name + '\0')); const item = it && it[1];
    const e = evaluateJob(ev, { n: j.name, p: j.url }, item, ctx); ordered.push({ job: { n: j.name, p: j.url }, result: item && item.result });
    if (e.status === 'passed') passed++; else if (e.status === 'failed') { failed++; fails.push({ job: j.name, reasons: e.reasons.slice(0, 4) }); } else { aborted++; fails.push({ job: j.name, aborted: true, reasons: e.reasons }); }
  }
  const g = evaluateGroup(ev, ordered); if (g.fails.length) { failed += g.fails.length; g.fails.forEach(x => fails.push({ job: x.name, reasons: x.reasons })); }
  rec.jobsPassed = passed; rec.jobsFailed = failed; rec.jobsAborted = aborted; rec.pairsCompared = g.pairs || undefined;
  rec.status = aborted ? 'aborted' : failed ? 'failed' : 'passed'; if (fails.length) rec.failures = fails.slice(0, 12);
  L(`${rec.id}: ${rec.status} (${passed}/${r.jobs.length} jobs, ${rec.durationSec}s)`);
}

function runChild(cmd, args, timeoutMs, env) {
  return new Promise(res => {
    const p = spawn(cmd, args, { stdio: 'ignore', env: process.env, windowsHide: true }); let done = false, to = false;
    const t = setTimeout(() => { to = true; if (platform() === 'win32') spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F']); else p.kill('SIGKILL'); }, timeoutMs);
    p.on('exit', code => { if (done) return; done = true; clearTimeout(t); res({ code, timedOut: to }); });
    p.on('error', () => { if (done) return; done = true; clearTimeout(t); res({ code: -1, timedOut: false }); });
  });
}

const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ico': 'image/x-icon', '.txt': 'text/plain' };
export function startServer(root) {
  return new Promise(ok => {
    const srv = createServer((req, res) => {
      try {
        let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
        let file;
        if (/^\/tools\/qa\/[\w-]+\.js$/.test(p)) file = join(HERE, p.split('/').pop());           // QA scripts always come from the repository
        else { file = resolve(join(root, p)); if (file !== resolve(root) && !file.startsWith(resolve(root) + sep)) { res.writeHead(403).end(); return; } }
        if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
        if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end('not found'); return; }
        res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(readFileSync(file));
      } catch (e) { console.error("server error", e.message); res.writeHead(500).end(); }
    });
    srv.listen(0, '127.0.0.1', () => ok({ base: 'http://127.0.0.1:' + srv.address().port, close: () => srv.close() }));
  });
}

function humanSummary(s) {
  const L = ['# QA summary · profile ' + s.profile, '', `commit ${s.repo.commit.slice(0, 7)} (${s.repo.branch})${s.repo.dirtyTrackedFiles ? ' DIRTY' : ''} · served: ${s.siteRoot} · ${s.startedAt} · ${s.durationSec}s · exit ${s.exitCode}`, ''];
  if (s.counts) L.push(`checks: ${s.counts.passed} passed, ${s.counts.failed} failed, ${s.counts.aborted} aborted, ${s.counts.notRun} not run, ${s.counts.reused} reused; jobs ${s.jobTotals.passed}/${s.jobTotals.jobs} passed`);
  if (!s.gate.ok) L.push('GATE NOT MET: ' + s.gate.unmet.join(' | '));
  if (s.expectFail) L.push('negative-control mode: failures are the expected result');
  L.push('', '| check | status | jobs | seconds | browser version |', '|---|---|---|---|---|');
  for (const c of s.checks) L.push(`| ${c.id} | ${c.status}${c.reason ? ' (' + c.reason + ')' : ''} | ${c.jobs ? (c.jobsPassed ?? '-') + '/' + c.jobs : ''} | ${c.durationSec ?? ''} | ${c.browserVersion || ''} |`);
  for (const c of s.checks) if (c.failures) { L.push('', '**' + c.id + '**'); c.failures.forEach(f => L.push('- ' + f.job + ': ' + f.reasons.join('; '))); }
  for (const c of s.checks) if (c.output) L.push('', '**' + c.id + '** output tail:', '```', c.output, '```');
  if (s.phases && s.phases.length) { L.push('', 'phases: ' + s.phases.map(p => `${p.kind} x${p.concurrency}: wall ${p.wallSec}s (sum of checks ${p.sumOfCheckSec}s)`).join('; ')); }
  return L.join('\n') + '\n';
}

// entry point last, so that every module-level constant is initialised before main() runs
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
