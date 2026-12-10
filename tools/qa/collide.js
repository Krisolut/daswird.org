/* QA tool · label collision check for the explainer simulation (VIS-D06, extended in AP2)
 * Load on a page opened with ?qa (exposes window.studyFig), then: await VDCollide.check()
 * AP2 adds rapid phase changes (40–300 ms apart) and interrupted runs (restart mid-run,
 * phase jump while awaiting approval). AP4 adds the three example scenarios with both decisions
 * and rapid switching between scenarios (also from a paused approval).
 * Samples the figure every 25 ms through a complete scripted run (sequence → approval →
 * phase jumps in both directions) and reports every frame in which a visible label overlaps
 * another label, a node, the core, a visible line/segment, the external node, or the live
 * logo overlay. Usage (study page console): await VDCollide.check()  */
window.VDCollide = (function () {
  function effOpacity(el) {
    var o = 1;
    for (var e = el; e && e.nodeType === 1 && e.tagName.toLowerCase() !== 'svg'; e = e.parentNode) o *= parseFloat(getComputedStyle(e).opacity);
    return o;
  }
  function shrink(r, d) { return { l: r.left + d, t: r.top + d, r: r.right - d, b: r.bottom - d }; }
  function hit(a, b) { return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t; }
  function pt(el, x, y) { var m = el.getScreenCTM(), p = el.ownerSVGElement.createSVGPoint(); p.x = x; p.y = y; p = p.matrixTransform(m); return [p.x, p.y]; }
  function segHit(a, b, r) {                                 // Liang–Barsky segment vs rect
    var t0 = 0, t1 = 1, dx = b[0] - a[0], dy = b[1] - a[1];
    var p = [-dx, dx, -dy, dy], q = [a[0] - r.l, r.r - a[0], a[1] - r.t, r.b - a[1]];
    for (var i = 0; i < 4; i++) {
      if (p[i] === 0) { if (q[i] < 0) return false; }
      else { var t = q[i] / p[i]; if (p[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; } else { if (t < t0) return false; if (t < t1) t1 = t; } }
    }
    return true;
  }
  function frame(host) {
    var svg = host.querySelector('svg.vd'), out = [];
    var labels = Array.prototype.filter.call(svg.querySelectorAll('text.lb'), function (t) { return effOpacity(t) > .05; })
      .map(function (t) { return { name: t.textContent, r: shrink(t.getBoundingClientRect(), 1) }; });
    if (!labels.length) return out;
    var live = host.querySelector('.vd-live');
    if (live && parseFloat(getComputedStyle(live).opacity) > .05) out.push('labels visible while live mark visible');
    for (var i = 0; i < labels.length; i++) for (var j = i + 1; j < labels.length; j++)
      if (hit(labels[i].r, labels[j].r)) out.push('label×label ' + labels[i].name + ' / ' + labels[j].name);
    var boxes = [];
    svg.querySelectorAll('circle.node, circle.core, rect.extnode').forEach(function (c) { if (effOpacity(c) > .05) boxes.push({ name: c.getAttribute('class'), r: shrink(c.getBoundingClientRect(), 0) }); });
    var lines = [];
    svg.querySelectorAll('line').forEach(function (l) {
      if (effOpacity(l) < .05) return;
      var len = parseFloat(l.style.strokeDasharray) || 0, off = parseFloat(getComputedStyle(l).strokeDashoffset) || 0;
      if (len && !l.classList.contains('dash') && off > len * .95) return;   // not drawn yet
      var w = parseFloat(getComputedStyle(l).strokeWidth) || 1;
      lines.push({ name: l.getAttribute('class') || 'line', a: pt(l, +l.getAttribute('x1'), +l.getAttribute('y1')), b: pt(l, +l.getAttribute('x2'), +l.getAttribute('y2')), w: w });
    });
    labels.forEach(function (L) {
      boxes.forEach(function (B) { if (hit(L.r, B.r)) out.push('label×' + B.name + ' ' + L.name); });
      lines.forEach(function (S) {
        var m = S.w * (svg.getScreenCTM().a) / 2;            // half stroke width in px
        var r = { l: L.r.l - m, t: L.r.t - m, r: L.r.r + m, b: L.r.b + m };
        if (segHit(S.a, S.b, r)) out.push('label×' + S.name + ' ' + L.name);
      });
    });
    return out;
  }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function check(opts) {
    opts = opts || {};
    var host = document.querySelector('.vd-host'), fig = window.studyFig, t0 = performance.now(), hits = {}, frames = 0, bad = 0;
    var stop = false;
    (async function sample() {
      while (!stop) {
        var f = frame(host); frames++;
        if (f.length) { bad++; f.forEach(function (x) { hits[x] = (hits[x] || 0) + 1; }); }
        await sleep(25);
      }
    })();
    fig.run();
    while (fig.state.mode !== 'await') await sleep(50);
    await sleep(600);
    fig.decide(true);
    while (fig.state.mode !== 'done') await sleep(50);
    var seq = opts.seq || [1, 2, 3, 1, 2, 0, 3, 1, 0, 2];
    for (var i = 0; i < seq.length; i++) { fig.phase(seq[i]); await sleep(i % 3 === 2 ? 450 : 2100); }   // some jumps interrupt mid-transition
    await sleep(2200);
    // AP2: rapid phase changes – every transition interrupted
    var rapid = [[2, 60], [0, 90], [3, 150], [1, 40], [2, 300], [3, 80], [0, 120], [2, 50], [1, 200], [3, 70], [2, 260], [0, 45], [3, 1800]];
    for (var r = 0; r < rapid.length; r++) { fig.phase(rapid[r][0]); await sleep(rapid[r][1]); }
    // AP2: interrupted runs – restart mid-run, restart again, jump while awaiting approval, reject branch
    fig.run(); await sleep(1300); fig.run(); await sleep(3100); fig.run();
    while (fig.state.mode !== 'await') await sleep(50);
    fig.phase(2); await sleep(400); fig.run();
    while (fig.state.mode !== 'await') await sleep(50);
    fig.decide(false);
    while (fig.state.mode !== 'done') await sleep(50);
    await sleep(1500);
    // AP4: the three example scenarios (both decisions) and rapid switching between them
    if (fig.scenario) {
      var until = async function (m) { while (fig.state.mode !== m) await sleep(50); };
      fig.scenario(0); await until('done'); await sleep(1500);
      fig.scenario(2); await until('await'); await sleep(500); fig.decide(true); await until('done'); await sleep(1500);
      fig.scenario(2); await until('await'); fig.decide(false); await until('done'); await sleep(1500);
      var sw = [[0, 80], [2, 150], [1, 60], [0, 400], [2, 900], [1, 40], [0, 1200], [2, 30]];
      for (var w = 0; w < sw.length; w++) { fig.scenario(sw[w][0]); await sleep(sw[w][1]); }
      await until('await'); fig.phase(1); await sleep(300); fig.scenario(0); await sleep(500); fig.scenario(1);
      await until('await'); fig.decide(true); await until('done'); await sleep(1500);
    }
    stop = true;
    return { width: innerWidth, figWidth: Math.round(host.getBoundingClientRect().width), frames: frames, framesWithCollision: bad, seconds: +((performance.now() - t0) / 1000).toFixed(1), hits: hits };
  }
  return { check: check, frame: frame };
})();
