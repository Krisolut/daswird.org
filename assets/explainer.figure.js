/* What is VISJAR? · signature figure (from approved AP−1 study D, aa9e2b6), built on the COMPLETE landing-page logo
 *
 * Identity (start and end) is the real, live VISJAR mark mounted via VisjarAssistant
 * (assets/visjar-assistant.js, unchanged). Underneath sits a geometric twin with exactly
 * the same coordinates: 6 side segments, 6 vertex dots, 3 nodes, spokes, connectors,
 * chevron and core. Leaving identity cross-fades live mark → twin (no visual jump), the
 * twin then becomes the intermediate states; returning cross-fades back to the live mark.
 *
 * Motion vocabulary: impulse = data transfer · flash = processing · transform = state
 * change · emerging line = module activation · dashed = optional integration ·
 * stop at gate = approval · stationary = inactive.
 *
 * State model (single owner): { mode, step } over one flat step list. One runner at a
 * time (abort token). Suspend on hidden tab / off-screen keeps the step; resume continues
 * that step (no re-logging). Log timestamps are simulated time (sum of nominal step
 * durations), so pauses never distort them. The approval gate waits for a decision.
 * The nine nodes are a visual metaphor of the logo, not a fixed module count. */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var R3 = Math.sqrt(3) / 2;
  var V = [[0, -48], [48 * R3, -24], [48 * R3, 24], [0, 48], [-48 * R3, 24], [-48 * R3, -24]];
  var N = [[-22.52, -13], [0, 26], [22.52, -13]];           // nodes: assistant, security, knowledge
  var S = 1.55, VB = [-200, -165, 400, 330];
  // optional integration leaves the core through the free top gap (between Agency and Automation);
  // the request enters Assistant horizontally from the left. Neither path crosses a node or label.
  var EXT = [0, -96], REQ = [-120, -22];
  var uid = 0;

  function el(tag, a, p) { var e = document.createElementNS(NS, tag); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function len(a, b) { return Math.hypot(b[0] - a[0], b[1] - a[1]); }
  function unit(p) { var l = Math.hypot(p[0], p[1]); return [p[0] / l, p[1] / l]; }
  function trim(a, b, ra, rb) { var d = len(a, b); return [lerp(a, b, ra / d), lerp(a, b, 1 - rb / d)]; }
  function T(x, y, s) { return 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px)' + (s != null ? ' scale(' + s + ')' : ''); }
  function line(p, a, b, cls, stroke) {
    var l = el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cls || '' }, p);
    if (stroke) l.setAttribute('stroke', stroke);
    l._len = len(a, b); if (cls !== 'dash') l.style.strokeDasharray = l._len;   // dashed = optional, keep its pattern
    return l;
  }

  window.VisjarFigure2 = function (host, opt) {
    opt = opt || {};
    var L = opt.labels;
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var id = 'vd' + (++uid);
    host.classList.add('vd-host');

    /* ---------- geometric twin ---------- */
    var svg = el('svg', { viewBox: VB.join(' '), class: 'vd', 'aria-hidden': 'true' }); host.appendChild(svg);
    var d = el('defs', {}, svg);
    var g = el('linearGradient', { id: id + 'g', gradientUnits: 'userSpaceOnUse', x1: -44, y1: -48, x2: 44, y2: 48 }, d);
    [['0', '#7C3AED'], ['.55', '#C13BEF'], ['1', '#FF4FA3']].forEach(function (s) { el('stop', { offset: s[0], 'stop-color': s[1] }, g); });
    var rg = el('radialGradient', { id: id + 'c' }, d);
    [['0', '#FFFFFF'], ['.45', '#FF9AD0'], ['1', '#FF4FA3']].forEach(function (s) { el('stop', { offset: s[0], 'stop-color': s[1] }, rg); });
    var GR = 'url(#' + id + 'g)';
    var root = el('g', { transform: 'scale(' + S + ')' }, svg);
    var lG = el('g', {}, root), lL = el('g', {}, root), lS = el('g', {}, root), lT = el('g', { class: 'labels' }, root);

    var sideN = V.map(function (v, i) { return unit(lerp(v, V[(i + 1) % 6], .5)); });
    var sideMid = V.map(function (v, i) { return lerp(v, V[(i + 1) % 6], .5); });
    var nArch = N.map(function (p) { return [p[0] * 44 / 26, p[1] * 44 / 26]; });
    var OUT = 30;                                              // outward shift of segments in architecture
    var segArch = sideMid.map(function (m, i) { return [m[0] + sideN[i][0] * OUT, m[1] + sideN[i][1] * OUT]; });

    var rings = [el('circle', { r: 41.57 + OUT, class: 'ring' }, lG), el('circle', { r: 44, class: 'ring' }, lG)];

    // logo lines (identity): connectors node→vertex, spokes core→node, chevron node→node
    var conn = [[0, 5], [2, 1], [1, 3]].map(function (c) { var t = trim(N[c[0]], V[c[1]], 4.75, 0); return line(lS, t[0], t[1], 'thin', GR); });
    conn.forEach(function (l) { l.style.opacity = .5; });
    var spokes = N.map(function (n) { var t = trim([0, 0], n, 9.5, 4.75); return line(lS, t[0], t[1], 'thin', GR); });
    spokes.forEach(function (l) { l.style.opacity = .75; });
    var chev = [[0, 1], [1, 2]].map(function (c) { var t = trim(N[c[0]], N[c[1]], 4.75, 4.75); return line(lS, t[0], t[1], 'thick', GR); });

    // architecture links (module activation) core → nodes in architecture position
    var links = nArch.map(function (n) { var t = trim([0, 0], n, 11, 6); var l = line(lL, t[0], t[1], 'link'); l.style.strokeDashoffset = l._len; return l; });

    // optional integration (dashed) with an approval gate gap, and the request path
    var ext = el('g', { class: 'ext' }, lL); ext.style.opacity = 0;
    var gA = lerp([0, 0], EXT, .52), gB = lerp([0, 0], EXT, .66), gate = lerp([0, 0], EXT, .59);
    line(ext, lerp([0, 0], EXT, .1), gA, 'dash'); line(ext, gB, lerp(EXT, [0, 0], 7 / len([0, 0], EXT)), 'dash');
    el('rect', { x: EXT[0] - 6, y: EXT[1] - 6, width: 12, height: 12, class: 'extnode' }, ext);
    var gn = unit([EXT[1], -EXT[0]]);
    var gateBar = el('line', { x1: gate[0] - gn[0] * 5, y1: gate[1] - gn[1] * 5, x2: gate[0] + gn[0] * 5, y2: gate[1] + gn[1] * 5, class: 'gate' }, ext);
    // AP4: internal tool path core → Automation (write actions, e.g. calendar), with its own approval gate
    var Apos = segArch[0], Au = unit(Apos), Ar = Math.hypot(Apos[0], Apos[1]);
    function onA(r) { return [Au[0] * r, Au[1] * r]; }
    var tool = el('g', { class: 'tool' }, lL); tool.style.opacity = 0;
    line(tool, onA(11), onA(51), 'link'); line(tool, onA(61), onA(Ar - 7), 'link');
    var tg = onA(56), tgn = [-Au[1], Au[0]];
    var gateBar2 = el('line', { x1: tg[0] - tgn[0] * 5, y1: tg[1] - tgn[1] * 5, x2: tg[0] + tgn[0] * 5, y2: tg[1] + tgn[1] * 5, class: 'gate' }, tool);
    var req = el('g', { class: 'req' }, lL); req.style.opacity = 0;
    line(req, lerp(REQ, nArch[0], .08), lerp(nArch[0], REQ, 7 / len(REQ, nArch[0])), 'dash');

    var segs = V.map(function (v, i) {
      var t = [lerp(v, V[(i + 1) % 6], 9 / 48), lerp(v, V[(i + 1) % 6], 39 / 48)];
      var grp = el('g', { class: 'seg' }, lS); line(grp, t[0], t[1], 'thick', GR); return grp;
    });
    var dots = el('g', {}, lS);
    V.forEach(function (v) { el('circle', { cx: v[0], cy: v[1], r: 2.25, fill: GR }, dots); });
    var nodes = N.map(function (n) { var c = el('circle', { r: 4.75, class: 'node', stroke: GR }, lS); c.style.transform = T(n[0], n[1]); return c; });
    var core = el('circle', { r: 6.5, fill: 'url(#' + id + 'c)', class: 'core' }, lS);
    var flash = el('circle', { r: 8, class: 'flash' }, lS);
    var imp = el('circle', { r: 2.6, class: 'imp' }, lS); imp.style.opacity = 0;

    /* ---------- labels: fixed collision-free slots + numbered compact mode ---------- */
    var labels = [];
    function label(full, num, p, anchor, dy, numDy) {
      var t = el('text', { x: p[0], y: p[1] + (dy || 0), 'text-anchor': anchor, class: 'lb' }, lT);
      var a = el('tspan', { class: 'full' }, t); a.textContent = full;
      var b = el('tspan', { class: 'num', x: p[0], dy: numDy || 0 }, t); b.textContent = num;   // compact mode: bigger glyph, own offset
      t.style.opacity = 0; labels.push(t); return t;
    }
    var legend = [];
    segArch.forEach(function (m, i) {
      var n = sideN[i], p = [m[0] + n[0] * 12, m[1] + n[1] * 12];
      var anchor = Math.abs(n[0]) < .2 ? 'middle' : n[0] > 0 ? 'start' : 'end';
      label(L.outer[i], String(i + 4), p, anchor, n[1] > .3 ? 5 : n[1] < -.3 ? -1 : 2);
      legend[i + 3] = L.outer[i];
    });
    // upper nodes: label above (links run down-inward, so nothing crosses); bottom node: label below
    nArch.forEach(function (p, i) { label(L.inner[i], String(i + 1), [p[0], p[1] + (i === 1 ? 12 : -9)], 'middle', 0, i === 1 ? 4 : 0); legend[i] = L.inner[i]; });
    var lbExt = label(L.ext, 'E', [EXT[0] + 9, EXT[1] + 2], 'start', 0, -3);
    var lbReq = label(L.req, 'R', [REQ[0] - 2, REQ[1] - 9], 'start', 0);
    var lbGate = label(L.gate, '!', [EXT[0] + 9, EXT[1] + 11], 'start', 0, 6);   // beside the integration, clear of the segments
    var lbGate2 = label(L.gate, '!', [tg[0] - 8, tg[1] + 3], 'end', 0, 0);           // beside the tool-path gate
    lbExt.classList.add('opt'); lbReq.classList.add('opt'); lbGate.classList.add('warn'); lbGate2.classList.add('warn');
    var GATES = [lbGate, lbGate2];
    // compact-mode legend: only the entries whose labels are visible in the current phase (AP2)
    var legEls = [];
    if (opt.legendEl) {
      legend.concat([L.req, L.ext, L.gate]).forEach(function (t, i) {
        var li = document.createElement('li'), b = document.createElement('b');
        b.textContent = i < 9 ? String(i + 1) : ['R', 'E', '!'][i - 9];
        li.appendChild(b); li.appendChild(document.createTextNode(t)); li.hidden = true;
        opt.legendEl.appendChild(li); legEls.push(li);
      });
    }
    function setLegend(arch, rq, ex, gate) {
      if (!opt.legendEl) return;
      legEls.forEach(function (li, i) { li.hidden = !(i < 9 ? arch : i === 9 ? rq : i === 10 ? ex : gate); });
      opt.legendEl.hidden = !arch;
    }

    /* ---------- live logo overlay (identity) ---------- */
    var live = document.createElement('div'); live.className = 'vd-live'; live.setAttribute('aria-hidden', 'true'); host.appendChild(live);   // AP5: decorative here; the shared mark's own label is German-only
    var box = 60 * S;                                         // overlay box matches the twin's logo exactly
    live.style.left = ((-box - VB[0]) / VB[2] * 100) + '%'; live.style.width = (2 * box / VB[2] * 100) + '%';
    live.style.top = ((-box - VB[1]) / VB[3] * 100) + '%'; live.style.height = (2 * box / VB[3] * 100) + '%';
    var mark = window.VisjarAssistant ? VisjarAssistant.mount(live, { size: 120, initial: 'idle', glow: false, prefix: id + 'L' }) : null;

    /* ---------- tween helper (WAAPI, interruptible, commits current state) ---------- */
    /* WEB-BUG-003: never rely on commitStyles() alone. If it throws or is not applied (seen on iOS
     * Safari), cancel() would drop the element back to its initial inline style – a segment at its logo
     * position, a logo line visible again. Interrupting: freeze the computed current value inline.
     * Finishing: write the exact target values inline. Resolves true only when the tween completed. */
    function freeze(e, props) {
      var cs = getComputedStyle(e), v = {};
      for (var k in props) v[k] = cs[k];
      e.getAnimations().forEach(function (a) { a.cancel(); });
      for (var k2 in v) e.style[k2] = v[k2];
    }
    function tw(e, props, dur, delay, ease) {
      var run = e.getAnimations();
      if (run.length) { var all = {}; run.forEach(function (a) { (a.effect.getKeyframes ? a.effect.getKeyframes() : []).forEach(function (f) { for (var k in f) if (k in e.style && k !== 'offset' && k !== 'easing' && k !== 'composite' && k !== 'computedOffset') all[k] = 1; }); }); freeze(e, all); }
      if (reduce || !dur) { for (var k in props) e.style[k] = props[k]; return Promise.resolve(true); }
      var a = e.animate([props], { duration: dur, delay: delay || 0, easing: ease || 'cubic-bezier(.65,0,.35,1)', fill: 'forwards' });
      return a.finished.then(function () { for (var k in props) e.style[k] = props[k]; a.cancel(); return true; }, function () { return false; });
    }

    /* ---------- phases ---------- */
    /* Choreography per phase change (VIS-D06): 1 clear – labels out (and live mark out) before
     * anything moves; 2 move – geometry; 3 reveal – labels only once every element has reached
     * its final position. Labels never coexist with moving geometry. */
    var lastGroup = 0, labelsOn = false, liveOn = true, applySeq = 0;
    function group(n) { return n === 0 || n === 4 ? 0 : n === 1 ? 1 : 2; }
    function apply(n) {
      var id0 = n === 0 || n === 4, dec = n === 1, arch = n === 2 || n === 3, fn = n === 3, D = 900, sc = SC[cur];
      function act(i) { return sc.nodes.indexOf(i) > -1; }
      var moving = group(n) !== lastGroup;
      var pre = 0;
      // AP3 direction-aware order. Leaving identity: the logo's connections release first, then the
      // parts separate (ease-out). Returning to identity: the parts converge first, the connections
      // re-form only once nodes are in place, then the live mark takes over. No line ever points at
      // a position its node has already left or not yet reached.
      var leaving = moving && lastGroup === 0, joining = moving && group(n) === 0;
      if (moving && labelsOn) pre = 140;
      if (!id0 && liveOn) pre = Math.max(pre, 220);
      // 1 clear
      if (moving) labels.forEach(function (t) { tw(t, { opacity: 0 }, 120); });
      if (!id0) tw(live, { opacity: 0 }, 200);
      tw(imp, { opacity: 0 }, 120);
      gateBar.classList.remove('blink'); gateBar2.classList.remove('blink');
      var gp = pre + (leaving ? 180 : 0);                     // geometry start
      var EZ = leaving ? 'cubic-bezier(.16,1,.3,1)' : 'cubic-bezier(.65,0,.35,1)';
      // 2 move
      var seq = ++applySeq, geo = [], away = 0;               // WEB-BUG-003: geometry promises of this call
      // is an element already at its target transform? (rapid changes can leave geometry mid-move)
      var at = function (e, tf) { var m = new DOMMatrix(getComputedStyle(e).transform), t = new DOMMatrix(tf); if (Math.abs(m.e - t.e) > .3 || Math.abs(m.f - t.f) > .3 || Math.abs(m.a - t.a) > .01) away++; return tf; };
      segs.forEach(function (s, i) {
        var o = arch ? OUT : dec ? 12 : 0;
        geo[geo.length] = tw(s, { transform: at(s, T(sideN[i][0] * o, sideN[i][1] * o)), opacity: arch ? (fn ? (sc.tool && i === 0 ? 1 : .4) : .6) : 1 }, D, gp + i * 40, EZ);
      });
      tw(dots, { opacity: (dec || arch) ? 0 : 1 }, 400, joining ? gp + D - 200 : pre);
      conn.concat(spokes, chev).forEach(function (l, i) {
        var base = conn.indexOf(l) > -1 ? .5 : spokes.indexOf(l) > -1 ? .75 : 1;
        if (dec || arch) tw(l, { strokeDashoffset: l._len, opacity: 0 }, moving ? 360 : 200, pre + (moving ? i * 30 : 0), 'cubic-bezier(.4,0,1,1)');
        else tw(l, { strokeDashoffset: 0, opacity: base }, 420, joining ? gp + D - 80 + i * 30 : 0, 'cubic-bezier(.3,0,.2,1)');
      });
      nodes.forEach(function (c, i) {
        var p = arch ? nArch[i] : N[i];
        geo[geo.length] = tw(c, { transform: at(c, T(p[0], p[1])), opacity: fn && !act(i) ? .4 : 1 }, joining ? D - 180 : D, gp + (joining ? 0 : 100 + i * 60), EZ);
      });
      geo[geo.length] = tw(core, { transform: at(core, T(0, 0, arch ? 1.3 : 1)) }, D, gp, EZ);
      rings.forEach(function (r) { tw(r, { opacity: arch ? 1 : dec ? .45 : 0 }, D, gp); });
      links.forEach(function (l, i) { tw(l, { strokeDashoffset: fn && act(i) ? 0 : l._len }, fn ? 500 : 200, fn ? gp + (moving ? D : 0) + 200 + i * 180 : 0, 'cubic-bezier(.3,0,.2,1)'); });
      tw(ext, { opacity: fn && sc.ext ? 1 : 0 }, fn && sc.ext ? 400 : 150, fn && sc.ext ? gp + (moving ? D : 0) + 500 : 0);
      tw(tool, { opacity: fn && sc.tool ? 1 : 0 }, fn && sc.tool ? 400 : 150, fn && sc.tool ? gp + (moving ? D : 0) + 500 : 0);
      tw(req, { opacity: fn ? 1 : 0 }, fn ? 400 : 150, fn ? gp + (moving ? D : 0) + 350 : 0);
      // 3 reveal – WEB-BUG-003: labels appear only once every geometry tween started by THIS call has
      // completed. A later call (rapid scenario change) restarts the geometry and supersedes the reveal
      // (sequence guard), so labels can never coexist with moving or stale geometry.
      var labelOn = function (t) { return arch && (t !== lbExt && t !== lbReq && GATES.indexOf(t) < 0) || fn && (t === lbReq || t === lbExt && sc.ext); };
      if (!moving && !away) {                                 // same group, geometry already in place (e.g. phase 2 → 3)
        labels.forEach(function (t, i) {
          if (labelOn(t)) tw(t, { opacity: 1 }, 260, gp + (t === lbExt || t === lbReq ? 500 : 0) + i * 20);
          else tw(t, { opacity: 0 }, 120);
        });
      } else {
        if (!moving) labels.forEach(function (t) { tw(t, { opacity: 0 }, 120); });   // geometry still/again moving: clear first
        Promise.all(geo).then(function () {
          if (seq !== applySeq) return;
          labels.forEach(function (t, i) { if (labelOn(t)) tw(t, { opacity: 1 }, 260, 60 + (t === lbExt || t === lbReq ? 500 : 0) + i * 20); });
        });
      }
      if (id0) tw(live, { opacity: 1 }, 380, joining ? gp + D + 340 : pre);   // after the lines have re-formed
      setLegend(arch, fn, fn && sc.ext, false);
      labelsOn = arch; liveOn = id0; lastGroup = group(n);
    }

    /* ---------- step lists: one flat timeline per example scenario (AP4) ---------- */
    var T_ = opt.log || {};                                   // shared log texts (scenario 1 "current sources")
    var SL = opt.scLog || [];                                 // per-scenario log texts, fall back to T_
    var P = { req: REQ, a: nArch[0], s: nArch[1], k: nArch[2], core: [0, 0], gate: lerp([0, 0], EXT, .5), ext: EXT, tgate: tg, A: onA(Ar) };
    var PRE = [
      { phase: 0, hold: 1800, log: 'identity' },
      { phase: 1, hold: 1800, log: 'deconstruction' },
      { phase: 2, hold: 2200, log: 'architecture' },
      { phase: 3, hold: 1100, log: 'function' }];
    var FN3 = { phase: 3, hold: 600, log: 'function' };       // a selected scenario starts at phase 3 (concept §8)
    var END = { phase: 4, hold: 0, log: 'identity' };
    var IN = [{ move: ['req', 'a'], dur: 600, log: 'request' }, { move: ['a', 'core'], dur: 420 }, { flash: 'core', log: 'plan' }];
    var SC = [
      { nodes: [0, 1, 2], ext: false, tool: false,                                       // 0 summarize notes – local, no approval
        steps: IN.concat([{ move: ['core', 's'], dur: 420, log: 'security' }, { flash: 's' }, { move: ['s', 'core'], dur: 420 },
          { move: ['core', 'k'], dur: 460, log: 'knowledge' }, { flash: 'k' }, { move: ['k', 'core'], dur: 420 },
          { flash: 'core', log: 'model' }, { move: ['core', 'a'], dur: 420, log: 'result' }]) },
      { nodes: [0, 2], ext: true, tool: false,                                           // 1 current sources – external, approval + cost
        steps: IN.concat([{ move: ['core', 'k'], dur: 460, log: 'knowledge' }, { flash: 'k' }, { move: ['k', 'core'], dur: 420 },
          { move: ['core', 'gate'], dur: 520, log: 'model' }, { gate: true, log: 'gate' }]),
        approve: [{ move: ['gate', 'ext'], dur: 420, log: 'approved' }, { flash: 'ext' },
          { move: ['ext', 'core'], dur: 560 }, { move: ['core', 'a'], dur: 420, log: 'result' }],
        reject: [{ move: ['gate', 'core'], dur: 420, log: 'rejected' }, { move: ['core', 'a'], dur: 420, log: 'localResult' }] },
      { nodes: [0, 2], ext: false, tool: true,                                           // 2 move appointment – write action needs approval
        steps: IN.concat([{ move: ['core', 'k'], dur: 460, log: 'knowledge' }, { flash: 'k' }, { move: ['k', 'core'], dur: 420 },
          { flash: 'core', log: 'prepare' }, { move: ['core', 'tgate'], dur: 480 }, { gate: true, log: 'gate' }]),
        approve: [{ move: ['tgate', 'A'], dur: 360, log: 'approved' }, { flash: 'A' },
          { move: ['A', 'core'], dur: 560 }, { move: ['core', 'a'], dur: 420, log: 'result' }],
        reject: [{ move: ['tgate', 'core'], dur: 420, log: 'rejected' }, { move: ['core', 'a'], dur: 420, log: 'localResult' }] }];
    var cur = opt.scenario != null ? opt.scenario : 1;
    function text(k) { return k && ((SL[cur] && SL[cur][k]) || T_[k]); }
    function dur(s) { return s.hold != null ? (s.phase != null ? 900 : 0) + s.hold : s.dur || (s.flash ? 600 : 0); }

    function q(list, pre) { return list.map(function (s, i) { return { s: s, key: pre + i }; }); }
    function list(full) { return q((full ? PRE : [FN3]).concat(SC[cur].steps, [END]), 's' + cur + (full ? 'f' : 'p')); }
    var st = { mode: 'idle', pos: 0, queue: list(true), branch: null, logged: {}, sim: 0 }, token = { aborted: true };
    function emit(key, txt) {
      if (!txt || st.logged[key]) return;                   // never log the same step twice in one run
      st.logged[key] = true;
      if (opt.onLog) opt.onLog('t+' + (st.sim / 1000).toFixed(1) + 's', txt);
    }
    function setMode(m) { st.mode = m; if (opt.onMode) opt.onMode(m, st); }
    function wait(ms, tok) { return new Promise(function (res, rej) { setTimeout(function () { tok.aborted ? rej('abort') : res(); }, reduce ? 0 : ms); }); }

    function exec(s, key, tok) {
      emit(key, text(s.log));
      if (s.phase != null) {
        if (opt.onPhase) opt.onPhase(s.phase);
        apply(s.phase);
        // success plays once the live mark is visible again (it fades in after the lines re-form, AP3)
        if (s.phase === 4 && mark && st.branch !== 'reject') setTimeout(function () { if (!tok.aborted || st.mode === 'done') mark.trigger('success'); }, reduce ? 0 : 1250);
        return wait(900 + s.hold, tok);
      }
      if (s.move) {
        if (!imp._placed) { var f = P[s.move[0]]; imp.style.transform = T(f[0], f[1]); imp._placed = true; }
        imp.style.opacity = 1;
        var to = P[s.move[1]];
        return tw(imp, { transform: T(to[0], to[1]) }, s.dur, 0, 'cubic-bezier(.45,0,.55,1)').then(function () { if (tok.aborted) throw 'abort'; });
      }
      if (s.flash) {
        var p = P[s.flash]; flash.style.transform = T(p[0], p[1], s.flash === 'ext' || s.flash === 'A' ? .8 : 1);
        return tw(flash, { opacity: .95 }, 180).then(function () { return tw(flash, { opacity: 0 }, 420); }).then(function () { if (tok.aborted) throw 'abort'; });
      }
      if (s.gate) {
        var sc = SC[cur];
        (sc.tool ? gateBar2 : gateBar).classList.add('blink'); tw(sc.tool ? lbGate2 : lbGate, { opacity: 1 }, 200);
        setLegend(true, true, sc.ext, true);
        setMode('await');
        return new Promise(function () {});                  // continued by decide()
      }
      return Promise.resolve();
    }

    function runFrom() {
      token.aborted = true;
      var tok = token = { aborted: false };
      setMode('running');
      (function next() {
        var item = st.queue[st.pos];
        if (!item) { setMode('done'); return; }
        exec(item.s, item.key, tok).then(function () {
          if (tok.aborted) return;
          st.sim += dur(item.s); st.pos++;
          next();
        }, function () {});
      })();
    }
    function reset(full) { st.pos = 0; st.queue = list(full !== false); st.branch = null; st.logged = {}; st.sim = 0; imp._placed = false; if (opt.onReset) opt.onReset(); }

    // suspend / resume (off-screen, hidden tab) – keeps step, never re-logs
    var onScreen = true, suspended = false;
    function suspend() { if (st.mode === 'running') { token.aborted = true; suspended = true; setMode('suspended'); } }
    function resume() { if (suspended && onScreen && !document.hidden) { suspended = false; runFrom(); } }
    document.addEventListener('visibilitychange', function () { document.hidden ? suspend() : resume(); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) {
      onScreen = es[0].isIntersecting; onScreen ? resume() : suspend();
      live.classList.toggle('paused', !onScreen);
    }, { threshold: .2 }).observe(host);

    apply(0);
    return {
      run: function () { suspended = false; reset(true); runFrom(); },
      scenario: function (i) {                                // replaces any running flow, starts at phase 3
        token.aborted = true; suspended = false; cur = i;
        if (opt.onScenario) opt.onScenario(i);
        reset(false); runFrom();
      },
      get current() { return cur; },
      decide: function (yes) {
        if (st.mode !== 'await') return;
        gateBar.classList.remove('blink'); gateBar2.classList.remove('blink');
        GATES.forEach(function (t) { tw(t, { opacity: 0 }, 200); });
        setLegend(true, true, SC[cur].ext, false);
        st.branch = yes ? 'approve' : 'reject';
        var last = st.queue[st.queue.length - 1];
        st.queue = st.queue.slice(0, st.pos + 1).concat(q(SC[cur][st.branch], st.branch[0] + cur), [last]);
        st.pos++;                                             // gate step done
        runFrom();
      },
      phase: function (n) { token.aborted = true; suspended = false; reset(); st.pos = st.queue.length; setMode('idle'); if (opt.onPhase) opt.onPhase(n); apply(n); },
      get state() { return st; },
      reduce: reduce
    };
  };
})();
