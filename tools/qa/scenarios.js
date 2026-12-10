/* QA tool · example scenarios and use-case index (AP4)
 * Open a page with ?qa (exposes window.studyFig), load this script, then: await VDScenarios.check()
 * Checks state consistency, not geometry (geometry: collide.js):
 *  - each scenario: decision controls only while awaiting, exactly the scenario's own gate blinks,
 *    only the scenario's channel is visible (external model / tool path), brief and chooser in sync,
 *    log without duplicates, timestamps non-decreasing, expected first/last entries
 *  - rapid switching (30 ms – 1.2 s): afterwards one flow only, log entries all from the last scenario
 *  - use-case index: rapid selection, then exactly one item expanded and figure/panel matching it;
 *    the "play as simulation" link starts the linked scenario */
window.VDScenarios = (function () {
  var I = JSON.parse(document.getElementById('i18n').textContent);
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fig, m, max) { var t = 0; while (fig.state.mode !== m && t < (max || 30000)) { await sleep(50); t += 50; } return fig.state.mode === m; }
  function logRows() { return Array.prototype.map.call(document.querySelectorAll('#log li'), function (li) { return { t: parseFloat(li.firstChild.textContent.slice(2)), x: li.lastChild.textContent }; }); }
  function texts(i) { var o = {}, L = I.sc[i].log, k; for (k in I.log) o[k] = I.log[k]; for (k in L) o[k] = L[k]; return o; }
  function op(sel) { var e = document.querySelector('#fig ' + sel); return e ? parseFloat(getComputedStyle(e).opacity) : -1; }
  function stateAt(i, phase) {
    var bad = [], gates = document.querySelectorAll('#fig line.gate'), dec = !document.getElementById('approve').disabled;
    var pressed = Array.prototype.map.call(document.querySelectorAll('#scn .chip'), function (b) { return b.getAttribute('aria-pressed') === 'true'; });
    var shown = Array.prototype.filter.call(document.querySelectorAll('#briefs .brief'), function (b) { return !b.hidden; }).map(function (b) { return +b.dataset.sc; });
    if (pressed.indexOf(true) !== i || pressed.lastIndexOf(true) !== i) bad.push('chooser');
    if (shown.length !== 1 || shown[0] !== i) bad.push('brief');
    if (phase === 'await') {
      if (!dec) bad.push('decision disabled while awaiting');
      var blink = Array.prototype.map.call(gates, function (g) { return g.classList.contains('blink'); });
      if (blink[0] !== (i === 1) || blink[1] !== (i === 2)) bad.push('wrong gate ' + JSON.stringify(blink));
      if ((op('.ext') > .9) !== (i === 1)) bad.push('external channel ' + op('.ext'));
      if ((op('.tool') > .9) !== (i === 2)) bad.push('tool channel ' + op('.tool'));
    }
    if (phase === 'done' && dec) bad.push('decision enabled after done');
    var rows = logRows(), seen = {}, T = texts(i), allowed = {};
    Object.keys(T).forEach(function (k) { allowed[T[k]] = 1; });
    rows.forEach(function (r, n) {
      if (seen[r.x]) bad.push('duplicate log: ' + r.x); seen[r.x] = 1;
      if (n && r.t < rows[n - 1].t) bad.push('time goes back at ' + r.x);
      if (!allowed[r.x]) bad.push('foreign log entry: ' + r.x);
    });
    return bad;
  }
  async function sim() {
    var fig = window.studyFig, out = {};
    document.getElementById('sim').scrollIntoView({ block: 'start' }); await sleep(400);
    var cases = [[0, null], [1, true], [1, false], [2, true], [2, false]];
    for (var c = 0; c < cases.length; c++) {
      var i = cases[c][0], yes = cases[c][1], name = 'sc' + i + (yes == null ? '' : yes ? '-approve' : '-reject'), bad = [];
      fig.scenario(i);
      if (yes != null) { if (!(await until(fig, 'await'))) bad.push('no await'); else bad = bad.concat(stateAt(i, 'await')); fig.decide(yes); }
      if (!(await until(fig, 'done'))) bad.push('not done'); else bad = bad.concat(stateAt(i, 'done'));
      var rows = logRows(), T = texts(i);
      if (rows[0].x !== T['function']) bad.push('first entry ' + rows[0].x);
      if (rows[rows.length - 1].x !== T.identity) bad.push('last entry ' + rows[rows.length - 1].x);
      var res = yes === false ? T.localResult : T.result;
      if (!rows.some(function (r) { return r.x === res; })) bad.push('missing result ' + res);
      out[name] = bad.length ? bad : 'ok';
      await sleep(1300);
    }
    var seq = [[2, 30], [0, 80], [1, 150], [2, 300], [0, 600], [1, 1000], [2, 40], [0, 1200], [2, 60], [1, 30]], bad2 = [];
    for (var s = 0; s < seq.length; s++) { document.querySelectorAll('#scn .chip')[seq[s][0]].click(); await sleep(seq[s][1]); }
    var last = seq[seq.length - 1][0];
    if (!(await until(fig, 'await'))) bad2.push('no await'); else bad2 = bad2.concat(stateAt(last, 'await'));
    document.getElementById('reject').click();
    if (!(await until(fig, 'done'))) bad2.push('not done'); else bad2 = bad2.concat(stateAt(last, 'done'));
    out.rapidSwitch = bad2.length ? bad2 : 'ok';
    return out;
  }
  async function ux() {
    var btns = Array.prototype.slice.call(document.querySelectorAll('.ux-list > li > button')), out = {};
    document.getElementById('ux').scrollIntoView({ block: 'start' }); await sleep(300);
    var seq = [3, 1, 6, 0, 2, 7, 5, 4, 1, 3, 2], gaps = [20, 40, 60, 90, 120, 200, 30, 300, 50, 10, 900];
    for (var n = 0; n < seq.length; n++) { btns[seq[n]].click(); await sleep(gaps[n]); }
    var sel = btns[seq[seq.length - 1]], bad = [], on = sel.dataset.m.split(' ');
    var exp = btns.filter(function (b) { return b.getAttribute('aria-expanded') === 'true'; });
    if (exp.length !== 1 || exp[0] !== sel) bad.push('aria-expanded');
    var fig = document.querySelector('#uxFig svg');
    var segOn = fig.querySelectorAll('.seg.on, .nd.on').length, lbOn = fig.querySelectorAll('.lb.on').length;
    if (segOn !== on.length) bad.push('parts on ' + segOn + '/' + on.length);
    if (lbOn !== on.length) bad.push('labels on ' + lbOn + '/' + on.length);
    var lks = fig.querySelectorAll('.lk');
    if (lks.length !== on.length) bad.push('links ' + lks.length + '/' + on.length);
    Array.prototype.forEach.call(lks, function (l) { if (parseFloat(getComputedStyle(l).strokeDashoffset) > .5) bad.push('link not drawn'); });
    if (document.getElementById('uxTitle').textContent !== sel.querySelector('b').textContent) bad.push('title');
    if (document.getElementById('uxCtx').textContent !== I.ux[btns.indexOf(sel)]) bad.push('context');
    var link = document.getElementById('uxSim');
    if (link.hidden !== (sel.dataset.sc == null)) bad.push('sim link visibility');
    var panel = document.getElementById('uxPanel');
    if (matchMedia('(max-width: 900px)').matches ? panel.parentNode !== sel.parentNode : panel.parentNode !== document.getElementById('ux')) bad.push('panel placement');
    out.rapidSelect = bad.length ? bad : 'ok';
    btns[3].click(); await sleep(100); link.click(); await sleep(400);     // Calendar → "move appointment"
    var fig2 = window.studyFig, b2 = [];
    if (fig2.current !== 2) b2.push('scenario ' + fig2.current);
    var r = document.getElementById('sim').getBoundingClientRect();
    await sleep(900); r = document.getElementById('sim').getBoundingClientRect();
    if (r.top > innerHeight * .5 || r.bottom < 0) b2.push('simulation not scrolled into view');
    if (document.activeElement !== document.querySelectorAll('#scn .chip')[2]) b2.push('focus');
    out.simLink = b2.length ? b2 : 'ok';
    return out;
  }
  async function check() { var u = await ux(); await until(window.studyFig, 'await'); window.studyFig.decide(false); await until(window.studyFig, 'done'); var s = await sim(); return { width: innerWidth, lang: document.documentElement.lang, ux: u, sim: s }; }
  return { check: check, sim: sim, ux: ux };
})();
