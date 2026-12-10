/* What is VISJAR? · page wiring (website v2, AP1)
 * Hero mark · Today/Tomorrow scene · use-case index · simulation window.
 * Texts come from the page (#i18n, generated per language). Web Animations API only,
 * reduced motion → end states, paused off-screen. */
(function () {
  var I = JSON.parse(document.getElementById('i18n').textContent);
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var VA = window.VisjarAssistant;
  var sim = null;                                            // simulation controller, set in §05 (used by the index link, AP4)
  var NS = 'http://www.w3.org/2000/svg';
  function $(id) { return document.getElementById(id); }
  function mk(t, a, p) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; }
  function pauseOffscreen(el) { if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { el.classList.toggle('paused', !es[0].isIntersecting); }).observe(el); }
  function settle(e, to, o) {                                // interruptible tween, keeps the reached state
    var from = {}, cs = getComputedStyle(e); for (var k2 in to) from[k2] = cs[k2];   // WEB-BUG-003: freeze the reached state
    e.getAnimations().forEach(function (a) { a.cancel(); });                          // without relying on commitStyles()
    for (var k3 in from) e.style[k3] = from[k3];
    if (reduce || !o) { for (var k in to) e.style[k] = to[k]; return; }
    var a = e.animate([from, to], Object.assign({ fill: 'forwards' }, o));
    a.finished.then(function () { for (var k in to) e.style[k] = to[k]; a.cancel(); }, function () {});
  }

  /* ---------- AP5-D01: pause continuous decorative motion (WCAG 2.2.2) ----------
   * Reduced motion already stops all loops, so the toggle only appears without it. The choice is kept
   * locally (localStorage) so it applies on the next visit; nothing leaves the device. */
  var mt = $('motionToggle'), MK = 'vd-motion-paused', motionPaused = false;
  if (mt && !reduce) {
    try { motionPaused = localStorage.getItem(MK) === '1'; } catch (x) {}
    var setMotion = function (p) {
      motionPaused = p;
      document.documentElement.classList.toggle('motion-paused', p);
      mt.setAttribute('aria-pressed', String(p));
      try { if (p) localStorage.setItem(MK, '1'); else localStorage.removeItem(MK); } catch (x) {}
    };
    setMotion(motionPaused); mt.hidden = false;
    mt.addEventListener('click', function () { setMotion(!motionPaused); });
  }

  /* ---------- hero: the complete mark, startup once, then idle ---------- */
  var hm = $('heroMark');
  if (VA && hm) {
    var hero = VA.mount(hm, { size: 360, initial: 'idle', glow: false, prefix: 'xh' });
    var hs = hm.querySelector('svg'); if (hs) hs.setAttribute('aria-hidden', 'true');   // AP5: the container carries the localized name
    if (!reduce) hero.trigger('startup');
    pauseOffscreen(hm);
  }

  /* ---------- §01 today / tomorrow ---------- */
  (function () {
    var svg = $('scene'), tt = $('tt'), sm = $('sceneMark'), cap = $('sceneCap');
    if (!svg || !VA) return;
    var ICONS = [
      'M-7 -10h10l5 5v15h-15z M3 -10v5h5 M-4 -2h9 M-4 3h9',          // notes
      'M-9 -7h18v16h-18z M-9 -2h18 M-4 -11v6 M4 -11v6',               // calendar
      'M-10 -7h7l2 3h11v13h-20z',                                     // files
      'M-10 -9h20v13h-11l-5 5v-5h-4z',                                // chats
      'M-9 -6l2 2 3-4 M0 -5h9 M-9 3l2 2 3-4 M0 4h9',                  // tasks
      'M-10 -7h20v14h-20z M-10 -7l10 8 10-8'                          // mail
    ];
    var scattered = [[-112, -110, -9], [104, -92, 8], [-124, 40, 6], [84, 112, -7], [-30, 132, 10], [130, 14, -11]];
    var lines = [], frags = ICONS.map(function (d, i) {
      var a = (-90 + i * 60) * Math.PI / 180, ring = [Math.cos(a) * 118, Math.sin(a) * 118];
      // the connection grows from the information (outer end) towards the core, and retracts the same way
      var s = [ring[0] * .8, ring[1] * .8], e = [ring[0] * .4, ring[1] * .4];
      var l = mk('line', { x1: s[0], y1: s[1], x2: e[0], y2: e[1], class: 'ln' }, svg);
      l._len = Math.hypot(e[0] - s[0], e[1] - s[1]); l.style.strokeDasharray = l._len; lines.push(l);
      var g = mk('g', { class: 'frag' }, svg);
      mk('path', { d: d, class: 'ic' }, g);
      mk('text', { y: 26 }, g).textContent = I.scene.items[i];
      var u = Math.hypot(ring[0], ring[1]);
      mk('circle', { cx: -ring[0] / u * 16, cy: -ring[1] / u * 16, r: 2.4, class: 'dot' }, g);
      g._s = scattered[i]; g._r = ring; return g;
    });
    var scene = VA.mount(sm, { size: 80, initial: 'offline', glow: false, prefix: 'xs' });

    /* AP3 semantic sequence. Stage = what the system state means, not decoration:
     *   1 scattered   – fragments loose, the core is not there (offline mark: grey, no animation)
     *   2 organized   – fragments take their place around the core (context)
     *   3 connected   – connections grow from each fragment to the core
     *   4 active      – the core ignites once (startup event), ambient light comes up, then calm idle
     * Tomorrow plays 1→4, Today plays 4→1 (deactivate, retract, scatter). Every step starts from the
     * state actually reached, so rapid switching interrupts and reverses without jumps or mixed states. */
    var stage = 1, timers = [];
    function at(ms, fn) { if (reduce || !ms) fn(); else timers.push(setTimeout(fn, ms)); }
    function mark(n) { stage = n; svg.dataset.stage = n; tt.dataset.stage = n; }
    function organize(on, anim) {
      frags.forEach(function (g, i) {
        var to = on ? 'translate(' + g._r[0] + 'px,' + g._r[1] + 'px) rotate(0deg)' : 'translate(' + g._s[0] + 'px,' + g._s[1] + 'px) rotate(' + g._s[2] + 'deg)';
        settle(g, { transform: to }, anim && { duration: 700, delay: (on ? i : 5 - i) * 45, easing: on ? 'cubic-bezier(.16,1,.3,1)' : 'cubic-bezier(.55,0,.75,.3)' });
      });
    }
    function connect(on, anim) {
      lines.forEach(function (l, i) {
        settle(l, { strokeDashoffset: String(on ? 0 : l._len) }, anim && { duration: on ? 420 : 260, delay: on ? i * 60 : 0, easing: on ? 'cubic-bezier(.3,0,.2,1)' : 'ease-in' });
      });
    }
    function set(state, animate) {
      var tom = state === 'tomorrow', anim = animate && !reduce;
      timers.forEach(clearTimeout); timers = [];
      tt.classList.toggle('tomorrow', tom);
      cap.textContent = tom ? I.scene.tomorrow : I.scene.today;
      if (tom) {
        mark(2); organize(true, anim);                                         // 2 organize
        at(anim ? 760 : 0, function () { mark(3); connect(true, anim); });   // 3 connect
        at(anim ? 1380 : 0, function () {                                      // 4 activate
          mark(4); scene.set('idle'); if (anim) scene.trigger('startup');
        });
      } else {
        var from = stage;
        scene.set('offline'); mark(Math.min(from, 3));                         // core off first
        connect(false, anim);                                                  // retract
        at(anim && from >= 3 ? 220 : 0, function () { mark(1); organize(false, anim); });  // scatter
      }
    }
    set('today', false);
    // AP5 (AP3-R01): reserve the taller of both text states, so switching never moves the scene or the
    // rest of the page. Measured synchronously (no paint in between), again on resize and font load.
    var itemsEl = tt.querySelector('.items');
    function reserve() {
      if (!itemsEl) return;
      var was = tt.classList.contains('tomorrow');
      itemsEl.style.minHeight = '';
      tt.classList.toggle('tomorrow', false); var h1 = itemsEl.offsetHeight;
      tt.classList.toggle('tomorrow', true); var h2 = itemsEl.offsetHeight;
      tt.classList.toggle('tomorrow', was);
      itemsEl.style.minHeight = Math.max(h1, h2) + 'px';
    }
    reserve();
    var rsT = 0; window.addEventListener('resize', function () { clearTimeout(rsT); rsT = setTimeout(reserve, 150); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(reserve);
    var btns = document.querySelectorAll('.switch button');
    Array.prototype.forEach.call(btns, function (b) {
      b.addEventListener('click', function () {
        if (b.getAttribute('aria-pressed') === 'true') return;
        Array.prototype.forEach.call(btns, function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        set(b.dataset.s, true);
      });
    });
    pauseOffscreen(sm);
  })();

  /* ---------- §03 use-case index: modules involved light up ---------- */
  (function () {
    var ux = $('ux'), host = $('uxFig'), panel = $('uxPanel');
    if (!ux || !host) return;
    var R3 = Math.sqrt(3) / 2, OUT = 30;
    var V = [[0, -48], [48 * R3, -24], [48 * R3, 24], [0, 48], [-48 * R3, 24], [-48 * R3, -24]];
    var N = [[-22.52, -13], [0, 26], [22.52, -13]].map(function (p) { return [p[0] * 44 / 26, p[1] * 44 / 26]; });
    function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    var svg = mk('svg', { viewBox: '-140 -95 280 190' }, host);
    var g = mk('linearGradient', { id: 'uxg', gradientUnits: 'userSpaceOnUse', x1: -80, y1: -80, x2: 80, y2: 80 }, mk('defs', {}, svg));
    [['0', '#7C3AED'], ['.55', '#C13BEF'], ['1', '#FF4FA3']].forEach(function (s) { mk('stop', { offset: s[0], 'stop-color': s[1] }, g); });
    mk('circle', { r: 71.57, class: 'ring' }, svg); mk('circle', { r: 44, class: 'ring' }, svg);
    var lk = mk('g', {}, svg), parts = {}, labels = {}, ends = {};
    var OUTER = ['A', 'D', 'I', 'O', 'M', 'G'], INNER = ['a', 's', 'k'];
    V.forEach(function (v, i) {
      var w = V[(i + 1) % 6], mid = lerp(v, w, .5), u = Math.hypot(mid[0], mid[1]), n = [mid[0] / u, mid[1] / u];
      var a = lerp(v, w, 9 / 48), b = lerp(v, w, 39 / 48);
      var key = OUTER[i];
      parts[key] = mk('line', { x1: a[0] + n[0] * OUT, y1: a[1] + n[1] * OUT, x2: b[0] + n[0] * OUT, y2: b[1] + n[1] * OUT, class: 'seg' }, svg);
      ends[key] = [n[0] * (u + OUT - 6), n[1] * (u + OUT - 6)];
      var p = [n[0] * (u + OUT + 12), n[1] * (u + OUT + 12)];
      var anchor = Math.abs(n[0]) < .2 ? 'middle' : n[0] > 0 ? 'start' : 'end';
      labels[key] = mk('text', { x: p[0], y: p[1] + (n[1] > .3 ? 6 : n[1] < -.3 ? -1 : 3), 'text-anchor': anchor, class: 'lb' }, svg);
    });
    N.forEach(function (p, i) {
      var key = INNER[i];
      parts[key] = mk('circle', { cx: p[0], cy: p[1], r: 4.75, class: 'nd' }, svg);
      var u = Math.hypot(p[0], p[1]); ends[key] = [p[0] / u * (u - 6.5), p[1] / u * (u - 6.5)];
      var lp = i === 1 ? [p[0], p[1] + 15, 'middle'] : [p[0] + (i === 0 ? -9 : 9), p[1] - 5, i === 0 ? 'end' : 'start'];
      labels[key] = mk('text', { x: lp[0], y: lp[1], 'text-anchor': lp[2], class: 'lb' }, svg);
    });
    var rg = mk('radialGradient', { id: 'uxc' }, svg.querySelector('defs'));
    [['0', '#FFFFFF'], ['.45', '#FF9AD0'], ['1', '#FF4FA3']].forEach(function (s) { mk('stop', { offset: s[0], 'stop-color': s[1] }, rg); });
    mk('circle', { r: 8.5, fill: 'url(#uxc)' }, svg);          // the core, as in the logo
    Object.keys(labels).forEach(function (k) { labels[k].textContent = I.modules[k]; });
    pauseOffscreen(host);

    var btns = Array.prototype.slice.call(ux.querySelectorAll('.ux-list > li > button'));
    var narrow = window.matchMedia('(max-width: 900px)');
    function place(btn) {                                   // panel beside the list (desktop) or under the item (mobile)
      if (narrow.matches) btn.parentNode.appendChild(panel); else ux.appendChild(panel);
    }
    function select(btn, animate) {
      btns.forEach(function (b) { b.setAttribute('aria-expanded', String(b === btn)); });
      var on = btn.dataset.m.split(' ');
      Object.keys(parts).forEach(function (k) { parts[k].classList.toggle('on', on.indexOf(k) > -1); labels[k].classList.toggle('on', on.indexOf(k) > -1); });
      while (lk.firstChild) lk.removeChild(lk.firstChild);
      on.forEach(function (k, i) {
        var e = ends[k], u = Math.hypot(e[0], e[1]), s = [e[0] / u * 11, e[1] / u * 11];
        var l = mk('line', { x1: s[0], y1: s[1], x2: e[0], y2: e[1], class: 'lk' }, lk), len = Math.hypot(e[0] - s[0], e[1] - s[1]);
        l.style.strokeDasharray = len; l.style.strokeDashoffset = len;
        settle(l, { strokeDashoffset: '0' }, animate && { duration: 500, delay: i * 90, easing: 'cubic-bezier(.3,0,.2,1)' });
      });
      $('uxTitle').textContent = btn.querySelector('b').textContent;
      $('uxMods').textContent = I.involved + ': ' + on.map(function (k) { return I.modules[k]; }).join(' · ');
      $('uxCtx').textContent = I.ux[btns.indexOf(btn)];
      var sc = btn.dataset.sc; uxSim.hidden = sc == null; uxSim.dataset.sc = sc || '';
      place(btn);
    }
    var uxSim = $('uxSim');
    // AP4: use cases with a worked example open it in the simulation (§05), starting at phase 3
    uxSim.addEventListener('click', function () {
      if (!sim || uxSim.dataset.sc === '') return;
      sim.play(+uxSim.dataset.sc);
      $('sim').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
      sim.focus();
    });
    btns.forEach(function (b) { b.addEventListener('click', function () { select(b, true); }); });
    var cur = function () { return btns.filter(function (b) { return b.getAttribute('aria-expanded') === 'true'; })[0] || btns[0]; };
    (narrow.addEventListener ? narrow.addEventListener.bind(narrow, 'change') : narrow.addListener.bind(narrow))(function () { place(cur()); });
    select(btns[0], false);
  })();

  /* ---------- §05 simulation ---------- */
  (function () {
    var host = $('fig');
    if (!host || !window.VisjarFigure2) return;
    var log = $('log'), stateEl = $('state'), cap = $('figcap'), approve = $('approve'), reject = $('reject');
    var chips = $('chips'), decision = $('decision'), declbl = $('declbl'), runBtn = $('run'), scn = $('scn'), win = $('sim');
    // WEB-BUG-002: disclosure toggles for the compact legend and the event log (visible on small screens only, CSS)
    function disclose(btn, box, cls) {
      btn.addEventListener('click', function () { var o = btn.getAttribute('aria-expanded') !== 'true'; btn.setAttribute('aria-expanded', String(o)); box.classList.toggle(cls, o); });
    }
    disclose($('legToggle'), $('figcol'), 'leg-open'); disclose($('logToggle'), win, 'log-open');
    var briefs = Array.prototype.slice.call(document.querySelectorAll('#briefs .brief'));
    var scEls = I.sc.map(function (x, i) {                   // example scenarios (AP4): one flow at a time
      var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = (i + 1) + ' ' + x.name;
      b.addEventListener('click', function () { started = true; fig.scenario(i); }); scn.appendChild(b); return b;
    });
    var started = false;
    function showScenario(i) {
      scEls.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
      briefs.forEach(function (b) { b.hidden = +b.dataset.sc !== i; });
    }
    var M = I.modules;
    cap.textContent = I.phases[0];
    var chipEls = I.phases.map(function (p, i) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = i + ' ' + p; b.setAttribute('aria-pressed', String(i === 0));
      b.addEventListener('click', function () { fig.phase(i); }); chips.appendChild(b); return b;
    });
    function mode(m) {
      var md = I.modes[m] || I.modes.idle;
      stateEl.dataset.mode = m; stateEl.firstChild.textContent = md[0]; stateEl.lastChild.textContent = md[1];
      approve.disabled = reject.disabled = m !== 'await';
      decision.classList.toggle('on', m === 'await');
      win.dataset.mode = m;                                  // WEB-BUG-002: mobile layout puts the decision first while it waits
      declbl.textContent = m === 'await' ? I.decOn : I.decIdle;
      runBtn.textContent = m === 'running' || m === 'await' || m === 'suspended' ? I.restart : m === 'done' ? I.again : I.run;
    }
    var fig = VisjarFigure2(host, {
      legendEl: $('legend'),
      log: I.log,
      scLog: I.sc.map(function (x) { return x.log; }),
      scenario: 1,
      onScenario: showScenario,
      labels: { inner: [M.a, M.s, M.k], outer: [M.A, M.D, M.I, M.O, M.M, M.G], ext: I.ext, req: I.req, gate: I.gate },
      onPhase: function (n) { var k = n === 4 ? 0 : n; chipEls.forEach(function (c, i) { c.setAttribute('aria-pressed', String(i === k)); }); cap.textContent = I.phases[k]; },
      onLog: function (t, txt) {
        var prev = log.querySelector('.last'); if (prev) prev.classList.remove('last');
        var li = document.createElement('li'); li.className = 'last';
        var a = document.createElement('span'); a.className = 't'; a.textContent = t;
        var b = document.createElement('span'); b.textContent = txt;
        li.appendChild(a); li.appendChild(b); log.appendChild(li);
        while (log.children.length > 10) log.removeChild(log.firstChild);
      },
      onReset: function () { log.innerHTML = ''; },
      onMode: mode
    });
    mode('idle'); showScenario(fig.current);
    sim = { play: function (i) { started = true; fig.scenario(i); }, focus: function () { scEls[fig.current].focus({ preventScroll: true }); } };
    if (/[?&]qa\b/.test(location.search)) window.studyFig = fig;   // QA only: collision check (.concept/studies/collide.js)
    runBtn.addEventListener('click', function () { started = true; fig.run(); });
    // the decision buttons disable themselves; keep keyboard focus inside the simulation (AP2)
    function decideKeepFocus(ok) { var had = document.activeElement === approve || document.activeElement === reject; fig.decide(ok); if (had) runBtn.focus(); }
    approve.addEventListener('click', function () { decideKeepFocus(true); });
    reject.addEventListener('click', function () { decideKeepFocus(false); });
    if (!reduce && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) { if (es[0].isIntersecting) { io.disconnect(); if (!started && !motionPaused) fig.run(); } }, { threshold: .5 });   // AP5-D01: no autoplay while motion is paused
      io.observe(host);
    }
  })();
})();
