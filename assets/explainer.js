/* What is VISJAR? · core mark, module orbit (concept visualisation), scroll reveal */
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Core mark: startup once, then "working" */
  var host = document.getElementById('vj');
  if (window.VisjarAssistant && host) {
    var ctl = window.VisjarAssistant.mount(host, {
      size: 160, initial: 'working', glow: true, prefix: 'vjw',
      onChange: function (s, info) { if (info && info.after === 'startup') ctl.set('working'); }
    });
    ctl.trigger('startup');
  }

  /* Spokes + module cycle */
  var mods = Array.prototype.slice.call(document.querySelectorAll('#orbit .mod'));
  var g = document.getElementById('spokes'), NS = 'http://www.w3.org/2000/svg', spokes = [];
  mods.forEach(function (m) {
    var a = parseFloat(m.style.getPropertyValue('--a')) * Math.PI / 180;
    var l = document.createElementNS(NS, 'line');
    l.setAttribute('x1', (50 + 17 * Math.cos(a)).toFixed(2)); l.setAttribute('y1', (50 + 17 * Math.sin(a)).toFixed(2));
    l.setAttribute('x2', (50 + 30.5 * Math.cos(a)).toFixed(2)); l.setAttribute('y2', (50 + 30.5 * Math.sin(a)).toFixed(2));
    l.setAttribute('class', 'spoke');
    g.appendChild(l); spokes.push(l);
  });
  var name = document.getElementById('mod-name'), i = 0;
  function show(k) {
    mods.forEach(function (m, j) { m.classList.toggle('on', j === k); spokes[j].classList.toggle('on', j === k); });
    if (name) name.textContent = mods[k].querySelector('span').textContent;
  }
  show(0);
  if (!reduce && mods.length) {
    setInterval(function () { if (!document.hidden) { i = (i + 1) % mods.length; show(i); } }, 900);
  }

  /* Reveal on scroll */
  var items = document.querySelectorAll('.reveal');
  if (reduce || !('IntersectionObserver' in window)) { items.forEach(function (el) { el.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
  items.forEach(function (el) { io.observe(el); });
})();
