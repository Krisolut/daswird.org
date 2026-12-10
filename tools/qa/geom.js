/* Geometry/label synchronisation probe (WEB-BUG-003).
 * Open a page with ?qa (exposes window.studyFig), load this script, then: await VDGeom.check({ path, scenario })
 *
 * Invariant, checked on every animation frame (intermediate states, not only final positions):
 * whenever a module label of the architecture figure is visible (opacity > .5), the figure must be in
 * its architecture geometry:
 *   - all six outer segments displaced by the same offset (spread ≤ .5 px) and not at the logo position,
 *   - no logo line (connector, spoke, chevron) visible (opacity ≤ .05).
 * A segment stuck at its logo position or a logo line left visible while labels show is exactly the
 * state reported in WEB-BUG-003. Earlier QA (collide.js, scenarios.js, scene.js) measured label
 * collisions, flow order and final scene states, so a displaced segment that collides with nothing
 * passed unnoticed.
 *
 * Paths: 'direct' (scenario chip in the window), 'index' (use-case index → "play as simulation",
 * figure off-screen at the start), 'interrupt' (autoplay, scroll away during deconstruction, then the
 * index entry), 'rapid' (six fast index entries), 'rapidDirect' (six fast chip changes).
 */
window.VDGeom = (function () {
  function sl(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function probe() {
    var svg = document.querySelector('#fig svg');
    var segs = [].slice.call(svg.querySelectorAll('g.seg'));
    var lines = [].slice.call(svg.querySelectorAll('line.thin, line.thick')).filter(function (l) { return !l.closest('g.seg') && !l.closest('.ext, .tool, .req'); });
    var texts = [].slice.call(svg.querySelectorAll('text'));
    var bad = [], frames = 0, checked = 0, run = true, maxSpread = 0;
    function off(e) { var m = new DOMMatrix(getComputedStyle(e).transform); return Math.hypot(m.e, m.f); }
    function f() {
      if (!run) return; frames++;
      if (texts.some(function (t) { return +getComputedStyle(t).opacity > .5; })) {
        checked++;
        var o = segs.map(off), mx = Math.max.apply(0, o), mn = Math.min.apply(0, o);
        var vis = lines.filter(function (l) { return +getComputedStyle(l).opacity > .05; }).length;
        maxSpread = Math.max(maxSpread, mx - mn);
        if (mx - mn > .5 || mn < 1 || vis) bad.push({ seg: o.map(function (x) { return x.toFixed(1); }).join(','), logoLines: vis, mode: window.studyFig.state.mode });
      }
      requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
    return function () { run = false; return { frames: frames, checked: checked, bad: bad.length, maxSpread: +maxSpread.toFixed(2), first: bad.slice(0, 3) }; };
  }
  async function check(o) {
    o = o || {}; var sc = o.scenario != null ? o.scenario : 1, ux = [].slice.call(document.querySelectorAll('.ux-list button[aria-controls="uxPanel"]'));
    var sim = document.getElementById('uxSim'), chips = [].slice.call(document.querySelectorAll('#scn .chip'));
    var area = { 0: 1, 1: 2, 2: 3 };                          // scenario → use-case index entry (02, 03, 04)
    function viaIndex(i) { ux[area[i]].scrollIntoView({ block: 'center' }); ux[area[i]].click(); sim.click(); }
    await sl(400);
    var stop = probe(), path = o.path || 'index';
    if (path === 'direct') { document.getElementById('sim').scrollIntoView({ block: 'start' }); await sl(300); chips[sc].click(); }
    else if (path === 'index') viaIndex(sc);
    else if (path === 'interrupt') { document.getElementById('sim').scrollIntoView({ block: 'start' }); await sl(300); document.getElementById('run').click(); await sl(2700); ux[area[sc]].scrollIntoView({ block: 'center' }); await sl(600); viaIndex(sc); }
    else if (path === 'rapid') { var seq = [2, 0, 1, 2, 1, sc]; for (var k = 0; k < seq.length; k++) { viaIndex(seq[k]); await sl(k % 2 ? 90 : 420); } }
    else if (path === 'rapidDirect') { document.getElementById('sim').scrollIntoView({ block: 'start' }); await sl(300); var s2 = [0, 2, 1, 2, 0, sc]; for (var j = 0; j < s2.length; j++) { chips[s2[j]].click(); await sl(j % 2 ? 60 : 300); } }
    var t0 = performance.now();
    while (performance.now() - t0 < 15000 && window.studyFig.state.mode !== 'await' && window.studyFig.state.mode !== 'done') await sl(100);
    await sl(400);
    var svg = document.querySelector('#fig svg'), tf = function (e) { var m = new DOMMatrix(getComputedStyle(e).transform); return m.e.toFixed(1) + ',' + m.f.toFixed(1) + ',' + m.a.toFixed(2); };
    var snap = [].slice.call(svg.querySelectorAll('g.seg, circle.node, circle.core')).map(function (e) { return tf(e) + '/' + (+getComputedStyle(e).opacity).toFixed(2); })
      .concat([].slice.call(svg.querySelectorAll('text')).map(function (t) { return (+getComputedStyle(t).opacity).toFixed(1); }))
      .concat([].slice.call(svg.querySelectorAll('.ext, .tool, .req')).map(function (g) { return (+getComputedStyle(g).opacity).toFixed(1); })).join(' ');
    // module activation: at the approval gate / end of a flow the drawn architecture links (strokeDashoffset 0)
    // must be exactly the modules of the selected scenario (assistant, knowledge[, security]) – PRE-FIX WebKit
    // left links undrawn/drawn because commitStyles() wrote pre-animation values.
    var links = [].slice.call(svg.querySelectorAll('line.link')).filter(function (l) { return !l.closest('.ext, .tool, .req'); }), drawn = links.map(function (l, i) { return parseFloat(getComputedStyle(l).strokeDashoffset) < 0.5 ? i : -1; }).filter(function (i) { return i >= 0; });
    var wantLinks = window.studyFig.state.mode === 'await' ? (sc === 0 ? [0, 1, 2] : [0, 2]) : null;   // after 'done' the figure returns to the identity
    var linksOk = wantLinks == null ? null : drawn.join() === wantLinks.join();
    var r = stop(); r.links = drawn.join(); r.linksOk = linksOk; r.snap = snap; r.path = path; r.scenario = sc; r.mode = window.studyFig.state.mode; r.current = window.studyFig.current;
    r.pressed = chips.findIndex(function (c) { return c.getAttribute('aria-pressed') === 'true'; });
    if (r.current !== sc || r.pressed !== sc) r.scenarioMismatch = true;
    return r;
  }
  return { check: check, probe: probe };
})();
