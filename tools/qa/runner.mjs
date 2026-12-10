// QA runner (AP5): runs the existing in-page QA tools in locally installed browsers, without extra
// dependencies (Node >= 22: built-in WebSocket). Chrome via CDP, Firefox via WebDriver BiDi.
// WebKit (V2.0.1) via Playwright's WebKit build, which is NOT a dependency of this repository:
// install Playwright + `playwright install webkit` in a directory OUTSIDE the repo and point
// VDQA_PLAYWRIGHT at it (and PLAYWRIGHT_BROWSERS_PATH at its browser cache). See tools/README.md.
//
//   node tools/qa/runner.mjs --browser chrome|firefox|webkit [--reduce] [--touch] --jobs jobs.json [--out result.json]
//
// jobs.json: [{ "name": "...", "url": "http://127.0.0.1:8787/what-is-visjar/?qa", "width": 390,
//              "height": 844, "scripts": ["collide", "scenarios"], "expr": "VDScenarios.check()" }]
// --inline-scripts supplies the QA scripts from this repository (live site, which does not serve /tools/). --reduce sets the browser's native prefers-reduced-motion (Chrome: media emulation, Firefox:
// ui.prefersReducedMotion pref), so CSS and JS both see it. Each result lists console errors,
// uncaught exceptions and failed or >= 400 requests seen during that job. --touch (webkit only) adds
// touch input + a mobile viewport flag, closer to a phone than a narrow desktop window.
// Serve the site first (e.g. python -m http.server 8787 --bind 127.0.0.1).
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildInject } from './inject.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true); };
const browser = arg('browser', 'chrome'), reduce = !!arg('reduce', false), touch = !!arg('touch', false);
const jobs = JSON.parse(readFileSync(arg('jobs'), 'utf8')), out = arg('out', null);
const EXE = {
  chrome: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  firefox: 'C:/Program Files/Mozilla Firefox/firefox.exe'
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(tmpdir(), 'vdqa-'));

function rpc(url) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(url); let id = 0; const wait = new Map(), handlers = [];
    ws.onopen = () => res({
      send(method, params = {}, extra = {}) { const n = ++id; ws.send(JSON.stringify({ id: n, method, params, ...extra })); return new Promise((ok, ko) => wait.set(n, { ok, ko })); },
      on(fn) { handlers.push(fn); }, close() { try { ws.close(); } catch (e) {} }
    });
    ws.onerror = e => rej(e);
    ws.onmessage = m => {
      const d = JSON.parse(m.data);
      if (d.id && wait.has(d.id)) { const w = wait.get(d.id); wait.delete(d.id); d.error ? w.ko(new Error(JSON.stringify(d.error) + ' ' + (d.message || ''))) : w.ok(d.result); }
      else handlers.forEach(h => h(d));
    };
  });
}

const INLINE = process.argv.includes('--inline-scripts');   // live site: measurement scripts come from this repository
const inject = scripts => buildInject(scripts, INLINE);
const wrap = expr => `(async () => { try { return JSON.stringify(await (${expr})); } catch (e) { return JSON.stringify({ error: String(e && e.stack || e) }); } })()`;

async function chrome() {
  const p = spawn(EXE.chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' });
  let ver; for (let i = 0; i < 100 && !ver; i++) { try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); } catch (e) { await sleep(200); } }
  const c = await rpc(ver.webSocketDebuggerUrl);
  const { targetId } = await c.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await c.send('Target.attachToTarget', { targetId, flatten: true });
  const S = (m, pr) => c.send(m, pr, { sessionId });
  let issues = [], loaded = null;
  c.on(d => {
    if (d.sessionId !== sessionId) return;
    const pr = d.params || {};
    if (d.method === 'Runtime.exceptionThrown') issues.push('exception: ' + (pr.exceptionDetails.exception && pr.exceptionDetails.exception.description || pr.exceptionDetails.text));
    if (d.method === 'Runtime.consoleAPICalled' && (pr.type === 'error' || pr.type === 'warning')) issues.push('console.' + pr.type + ': ' + pr.args.map(a => a.value || a.description).join(' '));
    if (d.method === 'Log.entryAdded' && pr.entry.level === 'error') issues.push('log: ' + pr.entry.text + ' ' + (pr.entry.url || ''));
    if (d.method === 'Network.loadingFailed' && !pr.canceled) issues.push('request failed: ' + pr.errorText);
    if (d.method === 'Network.responseReceived' && pr.response.status >= 400) issues.push('HTTP ' + pr.response.status + ' ' + pr.response.url);
    if (d.method === 'Page.loadEventFired' && loaded) loaded();
  });
  for (const m of ['Page.enable', 'Runtime.enable', 'Network.enable', 'Log.enable']) await S(m);
  if (reduce) await S('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  const ua = (await c.send('Browser.getVersion')).product;
  const results = [];
  for (const j of jobs) {
    issues = [];
    await S('Emulation.setDeviceMetricsOverride', { width: j.width || 1440, height: j.height || 900, deviceScaleFactor: 1, mobile: false });
    const ld = new Promise(r => loaded = r);
    await S('Page.navigate', { url: j.url }); await ld; await sleep(800);
    const ev = async e => { const r = await S('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.value; };
    await ev(inject(j.scripts));
    const res = JSON.parse(await ev(wrap(j.expr || '1')));
    results.push({ name: j.name, browser: ua, reduce, width: j.width, result: res, issues });
    console.error(`[${ua}] ${j.name}: done`);
  }
  c.close(); p.kill(); return results;
}

async function firefox() {
  writeFileSync(join(profile, 'user.js'), [
    'user_pref("ui.prefersReducedMotion", ' + (reduce ? 1 : 0) + ');',
    'user_pref("browser.shell.checkDefaultBrowser", false);',
    'user_pref("datareporting.policy.dataSubmissionEnabled", false);',
    'user_pref("toolkit.telemetry.reportingpolicy.firstRun", false);'
  ].join('\n'));
  const p = spawn(EXE.firefox, ['-headless', '--remote-debugging-port', String(port), '-profile', profile, '-no-remote', 'about:blank'], { stdio: 'ignore' });
  let c; for (let i = 0; i < 100 && !c; i++) { try { c = await rpc(`ws://127.0.0.1:${port}/session`); } catch (e) { await sleep(300); } }
  const sess = await c.send('session.new', { capabilities: { alwaysMatch: { acceptInsecureCerts: false } } });
  const ua = 'Firefox ' + sess.capabilities.browserVersion;
  const ctx = (await c.send('browsingContext.getTree', {})).contexts[0].context;
  let issues = [];
  c.on(d => {
    const pr = d.params || {};
    if (d.method === 'log.entryAdded' && (pr.level === 'error' || pr.level === 'warn')) issues.push(pr.type + '.' + pr.level + ': ' + pr.text);
    if (d.method === 'network.fetchError') issues.push('request failed: ' + pr.errorText + ' ' + pr.request.url);
    if (d.method === 'network.responseCompleted' && pr.response.status >= 400) issues.push('HTTP ' + pr.response.status + ' ' + pr.response.url);
  });
  await c.send('session.subscribe', { events: ['log.entryAdded', 'network.fetchError', 'network.responseCompleted'] });
  const results = [];
  for (const j of jobs) {
    issues = [];
    await c.send('browsingContext.setViewport', { context: ctx, viewport: { width: j.width || 1440, height: j.height || 900 } });
    await c.send('browsingContext.navigate', { context: ctx, url: j.url, wait: 'complete' }); await sleep(800);
    const ev = async e => { const r = await c.send('script.evaluate', { expression: e, target: { context: ctx }, awaitPromise: true, resultOwnership: 'none' }); return r.result.value; };
    await ev(inject(j.scripts));
    const res = JSON.parse(await ev(wrap(j.expr || '1')));
    results.push({ name: j.name, browser: ua, reduce, width: j.width, result: res, issues });
    console.error(`[${ua}] ${j.name}: done`);
  }
  try { await c.send('browser.close', {}); } catch (e) {}
  c.close(); await sleep(500); p.kill(); return results;
}

async function webkit() {
  const dir = process.env.VDQA_PLAYWRIGHT;
  if (!dir) throw new Error('VDQA_PLAYWRIGHT is not set (directory with a local Playwright install, outside this repo)');
  const { webkit: wk } = await import(pathToFileURL(join(dir, 'node_modules', 'playwright', 'index.mjs')).href);
  const b = await wk.launch();
  const ua = 'WebKit ' + b.version();
  const results = [];
  for (const j of jobs) {
    const w = j.width || 1440, h = j.height || 900;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: reduce ? 'reduce' : 'no-preference', hasTouch: touch, isMobile: touch });
    const pg = await ctx.newPage(); const issues = [];
    pg.on('pageerror', e => issues.push('exception: ' + (e.stack || e)));
    pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') issues.push('console.' + m.type() + ': ' + m.text()); });
    pg.on('requestfailed', r => issues.push('request failed: ' + (r.failure() || {}).errorText + ' ' + r.url()));
    pg.on('response', r => { if (r.status() >= 400) issues.push('HTTP ' + r.status() + ' ' + r.url()); });
    await pg.goto(j.url, { waitUntil: 'load' }); await sleep(800);
    await pg.evaluate(inject(j.scripts));
    const res = JSON.parse(await pg.evaluate(wrap(j.expr || '1')));
    results.push({ name: j.name, browser: ua, reduce, width: j.width, result: res, issues });
    console.error(`[${ua}] ${j.name}: done`);
    await ctx.close();
  }
  await b.close(); return results;
}

const results = await (browser === 'firefox' ? firefox() : browser === 'webkit' ? webkit() : chrome());
await sleep(500); try { rmSync(profile, { recursive: true, force: true }); } catch (e) {}
const txt = JSON.stringify(results, null, 1);
if (out) writeFileSync(out, txt); else console.log(txt);
process.exit(0);
