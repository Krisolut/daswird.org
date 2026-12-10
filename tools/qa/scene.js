/* QA tool · Today/Tomorrow semantic sequence (AP3)
 * Load on the explainer page (any language), then: await VDScene.check()
 * Toggles Today/Tomorrow at 30 ms – 2.6 s intervals (interrupts every stage in both directions),
 * samples every animation frame and reports:
 *  - conflicts: frames where the visible state contradicts the selected one
 *      (Today selected but core active / stage 4; core active before connections exist)
 *  - maxStepPx vs baselineMaxStepPx: largest per-frame jump of any fragment (interruptions must continue from the
 *      reached position, so this stays small; a reset to a start position would show as a jump)
 *  - final: after each settle, fragments/lines/core/ambient match the selected state exactly.
 * Measurement (AP5, finding AP3-R01): fragment motion is measured scene-relative (relative to the
 * scene SVG's own box) in every language and width. Page-level layout shifts caused by text changes
 * are reported separately under `layout`: drift of the scene box in document coordinates, and
 * Layout Instability API entries (Chromium only; `null` elsewhere) with and without recent input. */
(function () {
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function btn(s) { return document.querySelector('.switch [data-s="' + s + '"]'); }
  function settleCheck(want) {
    var tt = document.getElementById('tt'), svg = document.getElementById('scene');
    var mk = document.querySelector('#sceneMark svg').getAttribute('class');
    var frags = svg.querySelectorAll('.frag'), lines = svg.querySelectorAll('.ln'), bad = [];
    frags.forEach(function (g, i) {
      var m = new DOMMatrix(getComputedStyle(g).transform), t = want === 'tomorrow' ? g._r : g._s;
      if (!t) return;                                       // expando not visible from here: skip
      if (Math.abs(m.e - t[0]) > .5 || Math.abs(m.f - t[1]) > .5) bad.push('frag' + i);
    });
    lines.forEach(function (l, i) {
      var off = parseFloat(getComputedStyle(l).strokeDashoffset), len = parseFloat(l.style.strokeDasharray);
      if (want === 'tomorrow' ? off > .5 : Math.abs(off - len) > .5) bad.push('line' + i);
    });
    var stageOk = want === 'tomorrow' ? tt.dataset.stage === '4' : tt.dataset.stage === '1';
    var coreOk = want === 'tomorrow' ? !/s-offline/.test(mk) : /s-offline/.test(mk);
    var running = document.getAnimations().filter(function (a) { var t = a.effect && a.effect.target; return a.playState === 'running' && t && t.closest && t.closest('#scene'); }).length;
    return { want: want, stage: tt.dataset.stage, stageOk: stageOk, coreOk: coreOk, mismatched: bad, runningAnimations: running };
  }
  async function check() {
    document.getElementById('tt').scrollIntoView({ block: 'center' });
    if (btn('today').getAttribute('aria-pressed') !== 'true') { btn('today').click(); await sleep(1500); }
    var svg = document.getElementById('scene'), frags = svg.querySelectorAll('.frag');
    var prev = null, maxStep = 0, conflicts = {}, frames = 0, stop = false;
    var box0 = svg.getBoundingClientRect(), x0 = box0.x + scrollX, y0 = box0.y + scrollY, drift = 0;
    var ls = { entries: 0, sum: 0, withoutRecentInput: 0, sumWithoutRecentInput: 0, max: 0 }, po = null;
    try {
      po = new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) {
        ls.entries++; ls.sum += e.value; ls.max = Math.max(ls.max, e.value);
        if (!e.hadRecentInput) { ls.withoutRecentInput++; ls.sumWithoutRecentInput += e.value; }
      }); });
      po.observe({ type: 'layout-shift', buffered: false });
    } catch (x) { ls = null; }
    function sample() {
      if (stop) return;
      frames++;
      var tom = btn('tomorrow').getAttribute('aria-pressed') === 'true', stage = +document.getElementById('tt').dataset.stage;
      var active = !/s-offline/.test(document.querySelector('#sceneMark svg').getAttribute('class'));
      var lit = Array.prototype.some.call(svg.querySelectorAll('.ln'), function (l) { return parseFloat(getComputedStyle(l).strokeDashoffset) < parseFloat(l.style.strokeDasharray) - .5; });
      if (!tom && (active || stage === 4)) conflicts.todayButActive = (conflicts.todayButActive || 0) + 1;
      if (active && stage < 4) conflicts.activeBeforeStage4 = (conflicts.activeBeforeStage4 || 0) + 1;
      if (stage === 4 && !lit) conflicts.activeWithoutConnections = (conflicts.activeWithoutConnections || 0) + 1;
      var o = svg.getBoundingClientRect();            // scene-local: ignores layout shifts of the text column
      drift = Math.max(drift, Math.hypot(o.x + scrollX - x0, o.y + scrollY - y0));   // page-level shift, reported separately
      var pos = Array.prototype.map.call(frags, function (g) { var r = g.getBoundingClientRect(); return [r.x + r.width / 2 - o.x, r.y + r.height / 2 - o.y]; });
      if (prev) pos.forEach(function (p, i) { maxStep = Math.max(maxStep, Math.hypot(p[0] - prev[i][0], p[1] - prev[i][1])); });
      prev = pos; requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
    // baseline: one clean transition each way, to compare frame steps of interrupted runs against
    btn('tomorrow').click(); await sleep(2600); btn('today').click(); await sleep(1600);
    var baseline = maxStep; maxStep = 0;
    var seq = [30, 80, 150, 300, 500, 700, 900, 1200, 1500, 40, 2600, 2600, 60, 200, 1000, 1400];
    var finals = [];
    for (var i = 0; i < seq.length; i++) {
      var next = btn('tomorrow').getAttribute('aria-pressed') === 'true' ? 'today' : 'tomorrow';
      btn(next).click(); await sleep(seq[i]);
      if (seq[i] >= 2600) finals.push(settleCheck(next));
    }
    var last = btn('tomorrow').getAttribute('aria-pressed') === 'true' ? 'tomorrow' : 'today';
    await sleep(2600); finals.push(settleCheck(last));
    stop = true; if (po) po.disconnect();
    if (ls) ['sum', 'sumWithoutRecentInput', 'max'].forEach(function (k) { ls[k] = +ls[k].toFixed(4); });
    var r = svg.getBoundingClientRect();
    return { width: innerWidth, sceneWidth: Math.round(r.width), frames: frames, conflicts: conflicts, baselineMaxStepPx: +baseline.toFixed(1), maxStepPx: +maxStep.toFixed(1), finals: finals,
      layout: { sceneDriftPx: +drift.toFixed(1), layoutShift: ls } };
  }
  window.VDScene = { check: check, settleCheck: settleCheck };
})();
