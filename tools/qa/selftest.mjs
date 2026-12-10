// Self-test of the QA infrastructure (no browser needed): matrix integrity, evaluator controls with
// known-good and known-bad results, and the runner's exit codes / error handling.
//   node tools/qa/selftest.mjs
// Negative controls: a control passes only if the injected fault IS detected. A missed fault is a QA
// defect and fails this script (exit 1).
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluateJob, evaluateGroup, EVALUATORS } from './evaluate.mjs';
import { matrix, expandSuite, exprText } from './qa.mjs';
import { checkExpression, checkExecutables, checkMatrix, isTemplate } from './syntax.mjs';
import { writeFileSync } from 'node:fs';
import { buildInject } from './inject.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const fx = JSON.parse(readFileSync(join(HERE, 'fixtures', 'results.json'), 'utf8'));
let total = 0, okc = 0;
const check = (name, ok, detail = '') => { total++; if (ok) okc++; console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail ? ' - ' + detail : '')); };
const clone = o => JSON.parse(JSON.stringify(o));
const ev = (e, it, ctx) => evaluateJob(e, { n: it.n, p: it.p }, { result: it.result, issues: [] }, ctx || {});

// ---- matrix integrity ------------------------------------------------------------------------------
const EXPECT = { geometry: 48, collision: 12, flow: 32, 'flow-reduced': 20, 'index-mapping': 8, 'index-mapping-reduced': 4, 'pause-toggle': 8, 'pause-toggle-reduced': 4, 'reduced-motion': 2, pages: 12, 'production-smoke': 20 };
for (const s of matrix.suites) {
  const jobs = expandSuite(s);
  check('M1 suite ' + s.id + ' expands to the documented job count', jobs.length === EXPECT[s.id], jobs.length + ' jobs');
  check('M2 suite ' + s.id + ' has unique job names, no unresolved placeholders, known evaluator', new Set(jobs.map(j => j.name)).size === jobs.length && jobs.every(j => !/\{\{\w+\}\}/.test(j.expr)) && EVALUATORS.includes(s.evaluator));
}
check('M3 every suite has defect coverage text and at least one required run (except post-release)', matrix.suites.every(s => s.covers.length && (s.base === 'production' || s.runs.some(r => r.required))));
check('M4 WebKit is a required run for the gate suites', ['collision', 'geometry', 'flow', 'flow-reduced', 'index-mapping'].every(id => matrix.suites.find(s => s.id === id).runs.some(r => r.browser === 'webkit' && r.required)));
const geo = matrix.suites.find(s => s.id === 'geometry');
check('M5 geometry covers all five paths (direct, index, interrupt, rapid, rapidDirect)', ['direct', 'index', 'interrupt', 'rapid', 'rapidDirect'].every(p => geo.rows.some(r => r.v.path === p)));
check('M6 no absolute local paths in the matrix', !/[A-Za-z]:[\\/]|file:\/\//.test(readFileSync(join(HERE, 'matrix', 'suites.json'), 'utf8')));

// ---- positive controls: real passing results ---------------------------------------------------------
for (const [e, items] of Object.entries(fx.good)) {
  const reduce = e.endsWith('reduced');
  items.forEach(it => { const r = ev(e, it, { reduce }); check('P ' + e + ' accepts real passing result ' + it.n, r.status === 'passed', r.reasons.join('; ')); });
}
const gpair = fx.good.geometry.map(it => ({ job: { n: it.n }, result: it.result }));
check('P geometry pair rule accepts equal direct/index end state', evaluateGroup('geometry', gpair).fails.length === 0);

// ---- negative controls: injected faults must be detected ------------------------------------------------
const mut = (e, idx, fn, label, ctx) => {
  const it = clone(fx.good[e][idx]); fn(it.result);
  const r = ev(e, it, ctx); check('N ' + e + ': ' + label + ' detected', r.status === 'failed', r.reasons[0] || 'NOT DETECTED');
};
mut('collision', 0, r => { r.collide.collisions = 1; }, 'label collision');
mut('collision', 0, r => { r.collide.frames = 3; }, 'zero-evidence run (too few frames)');
mut('collision', 0, r => { r.scene.finalsOk = false; }, 'wrong end state');
mut('collision', 0, r => { r.scene.maxStep = 400; }, 'scene jump');
mut('collision', 0, r => { r.overflow = 12; }, 'horizontal overflow');
mut('collision', 0, r => { r.scenarioFails = ['x']; }, 'scenario failure');
mut('geometry', 0, r => { r.bad = 5; r.maxSpread = 12; }, 'geometry invariant violation');
mut('geometry', 0, r => { r.checked = 0; }, 'zero checked frames (silent no-op)');
mut('geometry', 2, r => { r.linksOk = false; }, 'wrong module link');
const rapidFx = fx.good.geometry.findIndex(x => x.result.path === 'rapid');
const sus = (idx, fn) => { const it = clone(fx.good.geometry[idx]); fn(it.result); return ev('geometry', it); };
check('P geometry: rapid ending in "suspended" with 0 violations is accepted (designed off-screen state)', sus(rapidFx, r => { r.mode = 'suspended'; }).status === 'passed');
check('N geometry: rapid "suspended" WITH frame violations still fails', sus(rapidFx, r => { r.mode = 'suspended'; r.bad = 4; }).status === 'failed');
check('N geometry: direct entry ending in "suspended" still fails', sus(0, r => { r.mode = 'suspended'; }).status === 'failed');
check('N geometry: unknown final mode on rapid still fails', sus(rapidFx, r => { r.mode = 'bogus'; }).status === 'failed');
mut('flow', 1, r => { r.chipMinH = 30; }, 'small touch target');
mut('flow', 1, r => { r.forcedScroll = true; }, 'forced scroll');
mut('flow', 1, r => { r.final = 'running'; }, 'flow not finished');
mut('flow', 1, r => { r.decisionGap = 40; }, 'decision not under figure');
mut('flow', 0, r => { r.legT = true; }, 'desktop toggle shown');
mut('index', 0, r => { r.areas[0].visible = true; }, 'button shown for unmapped area');
mut('index', 0, r => { r.areas[1].scenario = 2; }, 'wrong scenario mapping');
mut('index', 0, r => { r.switch = '44/45'; }, 'lost repeated switch');
mut('index-reduced', 0, r => { r.areas[2].mode = 'running'; }, 'reduced motion: animation instead of end state', { reduce: true });
mut('toggle', 0, r => { r.hidden = true; }, 'pause toggle hidden');
mut('toggle-reduced', 0, r => { r.hidden = false; }, 'pause toggle shown with reduced motion');
mut('pages', 0, r => { r.imgsBroken = ['x.png']; }, 'broken image');
mut('pages', 0, r => { r.overflow = 3; }, 'overflow');
const pairBad = clone(gpair); pairBad[1].result.snap = { different: true };
check('N geometry pair rule: different end state of direct/index detected', evaluateGroup('geometry', pairBad).fails.length === 1);
const kd = fx.knownDefective.geometry.map(it => ev('geometry', it));
check('N known-defective WebKit result (pre-fix V2.0.0 behaviour) is classified as failing', kd.length > 0 && kd.every(r => r.status === 'failed'));
check('N browser-reported issue fails the job', evaluateJob('pages', { n: 'x', p: '/' }, { result: clone(fx.good.pages[0].result), issues: ['console error'] }).status === 'failed');
check('N missing result is "aborted", not "passed"', evaluateJob('pages', { n: 'x', p: '/' }, undefined).status === 'aborted');
check('N page script error fails the job', evaluateJob('pages', { n: 'x', p: '/' }, { result: { error: 'boom' }, issues: [] }).status === 'failed');
check('N unknown evaluator is "aborted"', evaluateJob('nope', { n: 'x', p: '/' }, { result: {}, issues: [] }).status === 'aborted');

// ---- syntax check: executables vs. templates ------------------------------------------------------------
const tmplOf = (s, r) => exprText(r.e || s.expr);
check('S1 all expanded matrix rows compile, no unresolved placeholder, no unused row parameter (real matrix)', checkMatrix(matrix.suites, s => expandSuite(s), tmplOf).length === 0);
const flowTpl = join(HERE, 'matrix', 'exprs', 'flow.js');
check('S2 a raw template is not valid JavaScript (why templates must not be checked with node --check)', checkExecutables([flowTpl]).length === 1 && isTemplate(flowTpl));
check('S3 unresolved placeholder in an expanded expression detected', /unresolved placeholder/.test(checkExpression('(async()=>{const a={{X}};})()') || ''));
check('S4 real syntax error in an expanded expression detected', /syntax error/.test(checkExpression('(async()=>{ const = ; })()') || ''));
check('S5 valid expression accepted', checkExpression('(async()=>{ return 1 })()') === null);
const fake = { id: 'fake', expr: 'geom', evaluator: 'geometry', rows: [{ n: 'a', p: '/', w: 1, h: 1, v: { path: 'direct' } }] };    // parameter "scenario" missing
check('S6 row without a required parameter detected (expansion error)', checkMatrix([fake], s => expandSuite(s), tmplOf).some(e => /unresolved placeholder/.test(e)));
const fake2 = { id: 'fake2', expr: 'geom', rows: [{ n: 'a', p: '/', w: 1, h: 1, v: { path: 'direct', scenario: 0, extra: 1 } }] };
check('S7 row parameter unknown to the template detected', checkMatrix([fake2], s => expandSuite(s), tmplOf).some(e => /"extra" is not used/.test(e)));
const tdir = mkdtempSync(join(tmpdir(), 'visjar-syntax-selftest-'));
writeFileSync(join(tdir, 'good.mjs'), 'export const a = 1;\n'); writeFileSync(join(tdir, 'bad.mjs'), 'export const = ;\n');
check('S8 executable with a syntax error detected, valid one accepted', checkExecutables([join(tdir, 'good.mjs')]).length === 0 && checkExecutables([join(tdir, 'bad.mjs')]).length === 1);
rmSync(tdir, { recursive: true, force: true });

// ---- script injection for the live site (served vs. inline) ---------------------------------------------
const srcScene = readFileSync(join(HERE, 'scene.js'), 'utf8');
const inl = buildInject(['scene'], true), srv = buildInject(['scene'], false);
check('P1 inline mode embeds the exact repository source of the QA script and fetches nothing from /tools/', inl.includes(JSON.stringify(srcScene).slice(1, -1).slice(0, 200)) && !inl.includes('/tools/qa/') && inl.includes('data-qa-inline'));
check('P2 served mode (local test server) is unchanged: script tag with src /tools/qa/', srv.includes("'/tools/qa/' + n") && !srv.includes('data-qa-inline'));
check('P3 inline mode fails loudly for a QA script missing from the repository', (() => { try { buildInject(['no-such-script'], true); return false; } catch (e) { return /ENOENT|no such/i.test(String(e)); } })());
check('P4 script names are restricted (no path traversal)', (() => { try { buildInject(['../x'], true); return false; } catch (e) { return /invalid QA script name/.test(String(e)); } })());
check('P5 inline expression is syntactically valid and returns ok when evaluated against a stub document', await (async () => {
  const els = []; const doc = { head: { appendChild: e => els.push(e) }, createElement: () => ({ setAttribute() { } }) };
  return (await new Function('document', 'return ' + inl)(doc)) === 'ok' && els.length === 1 && els[0].textContent === srcScene; })());

// ---- runner exit codes and error handling (no browser started) ------------------------------------------
const out = mkdtempSync(join(tmpdir(), 'visjar-qa-selftest-'));
const qa = (args, env = {}) => spawnSync('node', [join(HERE, 'qa.mjs'), ...args, '--out', join(out, String(Math.random()).slice(2))], { encoding: 'utf8', env: { ...process.env, ...env } });
let p = spawnSync('node', [join(HERE, 'qa.mjs'), '--list'], { encoding: 'utf8' });
check('R1 --list exits 0', p.status === 0 && p.stdout.includes('geometry'));
p = qa(['--profile', 'targeted']);
check('R2 targeted without --suite is a usage error (exit 3)', p.status === 3, 'exit ' + p.status);
p = qa(['--profile', 'bogus']);
check('R3 unknown profile is an error (exit 3)', p.status === 3, 'exit ' + p.status);
p = qa(['--profile', 'targeted', '--suite', 'pages', '--browser', 'chrome'], { VDQA_CHROME: join(out, 'no-such-chrome.exe') });
check('R4 missing required browser = gate not met, exit 2, check "not-run" (never silently skipped)', p.status === 2 && /not-run/.test(p.stdout), 'exit ' + p.status);
const delEnv = { VDQA_PLAYWRIGHT: '' };
p = qa(['--profile', 'targeted', '--suite', 'geometry', '--browser', 'webkit'], delEnv);
check('R5 missing WebKit = gate not met, exit 2', p.status === 2 && /not-run/.test(p.stdout), 'exit ' + p.status);
p = qa(['--profile', 'targeted', '--suite', 'geometry', '--browser', 'webkit', '--dry-run']);
check('R6 --dry-run lists the selection (suite geometry, WebKit) and exits 0 without running', p.status === 0 && /"suite": "geometry"/.test(p.stdout) && /"browser": "webkit"/.test(p.stdout));
p = qa(['--profile', 'release', '--dry-run']);
const sel = p.status === 0 ? JSON.parse(p.stdout) : { runs: [], static: [] };
check('R7 release profile selects boundary, archive, selftest, generator and site static checks', ['boundary', 'archive', 'selftest', 'generator', 'site'].every(s => sel.static.includes(s)));
const wk = sel.runs.filter(r => r.browser === 'webkit').map(r => r.suite);
check('R8 release profile includes WebKit for collision, geometry, flow, flow-reduced, index-mapping', ['collision', 'geometry', 'flow', 'flow-reduced', 'index-mapping'].every(s => wk.includes(s)));
check('R9 release keeps full Chrome and Firefox coverage', ['chrome', 'firefox'].every(b => ['collision', 'geometry', 'flow', 'flow-reduced', 'index-mapping', 'index-mapping-reduced', 'pause-toggle', 'pause-toggle-reduced', 'reduced-motion', 'pages'].every(s => sel.runs.some(r => r.browser === b && r.suite === s))));
rmSync(out, { recursive: true, force: true });

console.log('\n' + okc + '/' + total + ' controls as expected');
process.exit(okc === total ? 0 : 1);
