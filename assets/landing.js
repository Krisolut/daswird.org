/* DasWird.org · landing page
 * 1. ASCII intro on every load (html.intro, set by the head script): lines are
 *    written in top to bottom via CSS; the class is removed once they are done.
 * 2. Terminal boot (html.boot, first visit per session only): type the command,
 *    then print the output line by line.
 * 3. VISJAR mark: startup on boot, then thinking 3 s / working 5 s, repeating.
 *    Two stacked instances (one per state) are cross-faded, so a state change
 *    never cuts a running keyframe animation mid-way.
 * 4. ASCII colour sweep every 8–12 s (skipped with reduced motion or a hidden tab).
 * Content is complete in the HTML; this script only re-plays it. */
(function () {
  var root = document.documentElement;
  var boot = root.classList.contains('boot');
  var mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');

  function visibleArt() {
    return Array.prototype.filter.call(document.querySelectorAll('.ascii'), function (el) {
      return el.offsetParent !== null;
    })[0];
  }

  /* ---------- 1. ASCII intro ---------- */
  var art = visibleArt();
  var artLines = art ? art.querySelectorAll('.l').length : 0;
  var introEnd = 60 + Math.max(artLines - 1, 0) * 40 + 300;   // matches landing.css
  if (root.classList.contains('intro')) {
    setTimeout(function () { root.classList.remove('intro'); }, introEnd + 50);
  }

  /* ---------- 2. terminal ---------- */
  function terminal() {
    var cmd = document.querySelector('.term .cmd');
    var cur = document.querySelector('.term .cmd-cursor');
    var lines = Array.prototype.slice.call(document.querySelectorAll('.term .p, .more'));
    if (!boot || !cmd || !cur) return;

    var text = cmd.getAttribute('data-text') || cmd.textContent;
    cmd.textContent = '';
    root.classList.add('run');

    try {
      var t = Math.min(introEnd + 150, 1100);                  // after the ASCII is written
      var at = function (ms, fn) { setTimeout(fn, ms); };

      cur.classList.add('idle');                                // waiting at the prompt
      t += 420;
      at(t, function () { cur.classList.remove('idle'); });    // solid while typing
      for (var i = 1; i <= text.length; i++) {
        // human rhythm: 55–145 ms per key, slight hesitation mid-word
        t += 55 + Math.round(Math.random() * 90) + (i === 4 ? 70 : 0);
        (function (n) { at(t, function () { cmd.textContent = text.slice(0, n); }); })(i);
      }
      t += 240;                                                  // Enter
      at(t, function () { root.classList.add('done'); });
      lines.forEach(function (el) {
        t += 45;
        at(t, function () { el.classList.add('on'); });
      });
      // sequence over: drop the boot classes; the page now sits in its plain final state
      at(t + 60, function () { root.classList.remove('boot', 'run', 'done'); });
    } catch (e) {
      cmd.textContent = text;
      root.classList.remove('boot', 'run', 'done');
    }
  }

  /* ---------- 3. VISJAR mark ---------- */
  function mark() {
    var host = document.getElementById('vj');
    var VA = window.VisjarAssistant;
    if (!VA || !host) return;
    var status = document.querySelector('.status');
    function setStatus(state) {
      var t = status && status.getAttribute('data-' + state);
      if (t) { status.textContent = t; status.setAttribute('data-state', state); }
    }

    function layer(cls) {
      var el = document.createElement('div');
      el.className = 'layer ' + cls;
      host.appendChild(el);
      return el;
    }
    // A runs startup and then rests in "thinking"; B runs "working" only
    var A = layer('on'), B = layer('rest');
    var a = VA.mount(A, { size: 150, initial: boot ? 'idle' : 'thinking', glow: false, prefix: 'vja',
      onChange: function (s, info) { if (info && info.after === 'startup') { a.set('thinking'); cycle(); } } });
    VA.mount(B, { size: 150, initial: 'working', glow: false, prefix: 'vjb' });

    function show(on, off, state) {
      on.classList.remove('rest');
      on.classList.add('on');
      off.classList.remove('on');
      setStatus(state);
      // pause the hidden instance once it has faded out
      setTimeout(function () { if (!off.classList.contains('on')) off.classList.add('rest'); }, 750);
    }
    var started = false;
    function cycle() {
      if (started) return;
      started = true;
      var thinking = true;
      setStatus('thinking');
      (function loop() {
        setTimeout(function () {
          thinking = !thinking;
          if (thinking) show(A, B, 'thinking'); else show(B, A, 'working');
          loop();
        }, thinking ? 3000 : 5000);
      })();
    }

    if (boot) { setStatus('startup'); a.trigger('startup'); }
    else cycle();
  }

  /* ---------- 4. ASCII colour sweep ---------- */
  function sweep() {
    function schedule() { setTimeout(run, 8000 + Math.random() * 4000); }
    function run() {
      var el = visibleArt();
      if (document.hidden || (mq && mq.matches) || !el || root.classList.contains('intro')) return schedule();
      var lines = el.querySelectorAll('.l');
      var lastLine = lines[lines.length - 1];
      el.classList.add('sweep');
      lastLine.addEventListener('animationend', function end(e) {
        if (e.animationName !== 'sweep') return;
        lastLine.removeEventListener('animationend', end);
        el.classList.remove('sweep');
        schedule();
      });
    }
    schedule();
  }

  terminal();
  mark();
  sweep();
})();
