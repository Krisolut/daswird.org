/* DasWird.org · landing page
 * 1. Boot sequence (only when <html class="boot">, i.e. first visit per session,
 *    JS on, motion allowed): type the command, then print the output line by line.
 * 2. VISJAR mark: startup on boot, then thinking 3 s / working 5 s, repeating.
 * 3. ASCII colour sweep every 8–12 s (skipped with reduced motion or a hidden tab).
 * Content is complete in the HTML; this script only re-plays it. */
(function () {
  var root = document.documentElement;
  var boot = root.classList.contains('boot');

  /* ---------- terminal ---------- */
  function terminal() {
    var cmd = document.querySelector('.term .cmd');
    var cur = document.querySelector('.term .cmd-cursor');
    var lines = Array.prototype.slice.call(document.querySelectorAll('.term .p, .more'));
    if (!boot || !cmd || !cur) return;

    var text = cmd.getAttribute('data-text') || cmd.textContent;
    cmd.textContent = '';
    root.classList.add('run');

    var finish = function () {
      cmd.textContent = text;
      root.classList.remove('boot', 'run', 'done');
    };
    try {
      var shown = Array.prototype.filter.call(document.querySelectorAll('.ascii'), function (el) { return el.offsetParent !== null; })[0];
      var asciiLines = shown ? shown.querySelectorAll('.l').length : 0;
      var start = Math.min(80 + asciiLines * 40 + 200, 900);   // after the ASCII is drawn
      var t = start;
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
      // sequence over: drop the boot classes so the page sits in its plain final
      // state (and later effects such as the ASCII sweep cannot re-trigger boot CSS)
      at(t + 60, function () { root.classList.remove('boot', 'run', 'done'); });
    } catch (e) { finish(); }
  }

  /* ---------- VISJAR mark ---------- */
  function mark() {
    var host = document.getElementById('vj');
    if (!window.VisjarAssistant || !host) return;
    var status = document.querySelector('.status');
    var label = function (s) { return status ? status.getAttribute('data-' + s) : null; };
    var CYCLE = [['thinking', 3000], ['working', 5000]];
    var step = 0, timer = null, ctl;

    function next() {
      var c = CYCLE[step % CYCLE.length];
      step++;
      ctl.set(c[0]);
      timer = setTimeout(next, c[1]);
    }

    ctl = window.VisjarAssistant.mount(host, {
      size: 150, initial: boot ? 'idle' : 'thinking', glow: false, prefix: 'vjt',
      onChange: function (state, info) {
        var t = label(state);
        if (status && t) { status.textContent = t; status.setAttribute('data-state', state); }
        if (info && info.after === 'startup' && !timer) next();
      }
    });
    if (boot) ctl.trigger('startup');
    else {
      if (status) { status.textContent = label('thinking'); status.setAttribute('data-state', 'thinking'); }
      timer = setTimeout(next, 3000); step = 1;
    }
  }

  /* ---------- ASCII colour sweep ---------- */
  function sweep() {
    var mq = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)');
    var arts = document.querySelectorAll('.ascii');
    if (!arts.length) return;
    function schedule() { setTimeout(run, 8000 + Math.random() * 4000); }
    function run() {
      if (document.hidden || (mq && mq.matches)) return schedule();
      var art = Array.prototype.filter.call(arts, function (el) { return el.offsetParent !== null; })[0];
      if (!art) return schedule();
      var lines = art.querySelectorAll('.l');
      var lastLine = lines[lines.length - 1];
      art.classList.add('sweep');
      lastLine.addEventListener('animationend', function end(e) {
        if (e.animationName !== 'sweep') return;
        lastLine.removeEventListener('animationend', end);
        art.classList.remove('sweep');
        schedule();
      });
    }
    schedule();
  }

  terminal();
  mark();
  sweep();
})();
