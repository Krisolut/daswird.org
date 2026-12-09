/* Landing logo: startup once, then thinking 3 s / working 5 s, repeating.
 * Status texts come from data-* attributes on .status (per language). */
(function () {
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
    size: 150, initial: 'idle', glow: true, prefix: 'vjt',
    onChange: function (state, info) {
      var t = label(state);
      if (status && t) status.textContent = t;
      if (info && info.after === 'startup' && !timer) next();
    }
  });
  ctl.trigger('startup');
})();
