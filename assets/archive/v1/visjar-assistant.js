/*!
 * VISJAR Brand Identity v0.1 · Assistant motion controller
 * Framework-free, no dependencies. Works as <script> (window.VisjarAssistant) or CommonJS (require).
 * Requires visjar-assistant.css on the page.
 */
(function (root) {
'use strict';
var VJ_STATES = [{"id": "idle", "label": "Idle", "kind": "persistent", "priority": 0, "status": "Bereit für dich", "trigger": "Keine aktive Aufgabe, Core verbunden.", "motion": "Der Kern atmet im 4-s-Zyklus, der Halo folgt leise (nur mit Glow).", "rmText": "Kern statisch in voller Helligkeit.", "cost": "1 Transform- und 1 Opacity-Animation, Endlosschleife.", "duration": 0, "rmHold": 0, "next": null}, {"id": "listening", "label": "Listening", "kind": "persistent", "priority": 70, "status": "Ich höre zu …", "trigger": "Push-to-talk aktiv. Pegel kommt vom Audio-Worker (level 0–1).", "motion": "Ein feiner Ring um den Kern weitet sich mit dem Eingangspegel, geglättet über 120 ms.", "rmText": "Ring statisch in mittlerer Größe, der Pegel wird ignoriert.", "cost": "Nur Transform. Pegel-Updates werden pro Frame gebündelt (requestAnimationFrame).", "duration": 0, "rmHold": 0, "next": null}, {"id": "thinking", "label": "Thinking", "kind": "persistent", "priority": 40, "status": "Denke nach …", "trigger": "Anfrage in Bearbeitung: Kontext, Planung, Modellaufruf.", "motion": "Netzlinien aus Entwurf D entstehen nacheinander zwischen Kern, Knoten und Ring (2,4 s).", "rmText": "Vollständiges Netz statisch sichtbar, Speichen und Verbinder gedimmt.", "cost": "Stroke-Dashoffset auf 9 Linien, kein Filter.", "duration": 0, "rmHold": 0, "next": null}, {"id": "speaking", "label": "Speaking", "kind": "persistent", "priority": 65, "status": "Antworte …", "trigger": "TTS-Ausgabe aktiv. Pegel kommt vom Voice-Worker.", "motion": "Kern, Halo und Speichen schwingen mit dem Ausgabepegel.", "rmText": "Kern leicht vergrößert, Speichen voll sichtbar, statisch.", "cost": "Transform und Opacity, Pegel pro Frame gebündelt.", "duration": 0, "rmHold": 0, "next": null}, {"id": "working", "label": "Working", "kind": "persistent", "priority": 30, "status": "Module arbeiten …", "trigger": "Ein Agent oder Modul führt eine Aktion aus.", "motion": "Die Ringsegmente leuchten nacheinander auf (ein Segment steht für einen Modul-Slot).", "rmText": "Zwei Segmente hell, die übrigen gedimmt.", "cost": "Opacity auf 6 Pfaden.", "duration": 0, "rmHold": 0, "next": null}, {"id": "approval", "label": "Approval", "kind": "persistent", "priority": 60, "status": "Freigabe erforderlich", "trigger": "Die Policy verlangt eine Freigabe, bevor eine Aktion läuft.", "motion": "Langsamer pinker Impuls vom Kern nach außen, 2,6 s.", "rmText": "Pinker Ring statisch sichtbar. Das Textlabel steht immer zusätzlich daneben.", "cost": "1 Transform-Animation.", "duration": 0, "rmHold": 0, "next": null}, {"id": "success", "label": "Success", "kind": "event", "priority": 20, "duration": 1000, "rmHold": 1200, "next": "idle", "status": "Erledigt", "trigger": "Eine Aktion wurde bestätigt abgeschlossen.", "motion": "Der Ring wird einmal hell nachgezeichnet, der Kern ploppt kurz.", "rmText": "Ring hell umrandet, Kern leicht größer, 1,2 s gehalten.", "cost": "Einmalig 1 s, danach keine Animation."}, {"id": "error", "label": "Error", "kind": "event", "priority": 85, "duration": 1300, "rmHold": 2000, "next": "previous", "status": "Das hat nicht geklappt", "trigger": "Eine Aktion ist fehlgeschlagen oder wurde abgebrochen.", "motion": "Der Ring zittert kurz, der Kern blitzt rot-pink, dann beruhigt sich alles.", "rmText": "Kern rot-pink, 2 s gehalten. Fehlertext steht immer zusätzlich daneben.", "cost": "Einmalig 1,3 s."}, {"id": "gaming", "label": "Gaming", "kind": "persistent", "priority": 90, "status": "Gaming-Modus · Voice pausiert", "trigger": "Gaming- bzw. Low-Resource-Profil aktiv (ADR-007).", "motion": "Statisch, ohne Glow und ohne Halo. Ereignisse werden nicht abgespielt.", "rmText": "Identisch.", "cost": "0 Animationen, 0 Filter, keine Pegel-Updates.", "duration": 0, "rmHold": 0, "next": null}, {"id": "offline", "label": "Offline", "kind": "persistent", "priority": 100, "status": "Offline · Core nicht erreichbar", "trigger": "Keine Verbindung zum Core.", "motion": "Entsättigt, 55 % Deckkraft, Kern erloschen. Ereignisse werden unterdrückt.", "rmText": "Identisch.", "cost": "0 Animationen.", "duration": 0, "rmHold": 0, "next": null}, {"id": "startup", "label": "Startup", "kind": "event", "priority": 55, "duration": 1600, "rmHold": 900, "next": "idle", "status": "Module werden verbunden …", "trigger": "Verbindung zum Core steht, die Module haben sich registriert.", "motion": "Segmente fahren ein, Verbindungen zeichnen sich, zuletzt zündet der Kern.", "rmText": "Segmente nach Fortschritt hell, Kern gedimmt, kein Netz.", "cost": "Einmalig 1,6 s."}];
function vjConfig(id) {
  for (var i = 0; i < VJ_STATES.length; i++) if (VJ_STATES[i].id === id) return VJ_STATES[i];
  return VJ_STATES[0];
}
/* Maps a state plus options to concrete visual values. Pure: no DOM, no timers. */
function vjVisual(S, o) {
  o = o || {};
  var lv = Math.max(0, Math.min(1, o.level || 0)), rm = !!o.reducedMotion, glow = o.glow !== false, pre = o.prefix || 'vj';
  var p = o.progress == null ? 0.67 : Math.max(0, Math.min(1, o.progress));
  var v = { haloOp: .2, haloScale: 1, dotOp: 1, connOp: .5, spkOp: .75, netOp: 0, hringOp: 0, hringScale: 1, pulseOp: 0, pulseScale: 1, traceOp: 0, coreScale: 1, coreOp: 1, errOp: 0, allOp: 1 };
  var segs = [1, 1, 1, 1, 1, 1];
  var paint = 'url(#' + pre + '-g)', corePaint = 'url(#' + pre + '-c)';
  switch (S) {
    case 'listening': v.hringOp = .9; v.hringScale = rm ? 1.3 : 1 + lv * .9; v.haloOp = .3; v.haloScale = rm ? 1.1 : 1 + lv * .35; break;
    case 'thinking': v.netOp = 1; v.spkOp = .3; v.connOp = .3; break;
    case 'speaking': v.coreScale = rm ? 1.15 : 1 + lv * .35; v.haloOp = .35; v.haloScale = rm ? 1.2 : 1 + lv * .6; v.spkOp = rm ? 1 : .35 + lv * .65; break;
    case 'working': v.netOp = .3; if (rm) { segs[2] = segs[3] = segs[4] = segs[5] = .3; } break;
    case 'approval': v.haloOp = .35; if (rm) { v.pulseOp = .7; v.pulseScale = 1.7; } break;
    case 'success': if (rm) { v.traceOp = .9; v.coreScale = 1.2; } break;
    case 'error': if (rm) { v.errOp = .95; } break;
    case 'startup':
      if (rm) {
        var lit = Math.round(p * 6);
        for (var i = 0; i < 6; i++) segs[i] = i < lit ? 1 : .2;
        v.coreScale = .6; v.coreOp = .45; v.connOp = .15; v.spkOp = .15; v.dotOp = .4;
      } else { v.netOp = 1; }
      break;
    case 'gaming': v.haloOp = 0; break;
    case 'offline': paint = '#6E6780'; corePaint = '#4A4556'; v.allOp = .55; v.haloOp = 0; v.connOp = .3; v.spkOp = .4; break;
  }
  if (!glow) v.haloOp = 0;
  var fx = glow && S !== 'gaming' && S !== 'offline';
  v.paint = paint; v.corePaint = corePaint;
  v.svgFilter = fx ? 'url(#' + pre + '-f)' : 'none';
  v.rootClass = 'vj s-' + S + (rm ? ' rm' : '') + (glow ? '' : ' noglow');
  for (var k = 0; k < 6; k++) v['segOp' + k] = segs[k];
  return v;
}
/* System signals -> persistent state, by priority. Events (success, error, startup) are triggered, never resolved. */
function vjResolve(s) {
  s = s || {};
  if (s.connected === false) return 'offline';
  if (s.lowResource) return 'gaming';
  if (s.listening) return 'listening';
  if (s.speaking) return 'speaking';
  if (s.approvalPending) return 'approval';
  if (s.thinking) return 'thinking';
  if (s.working) return 'working';
  return 'idle';
}
/* State machine. schedule/cancel are injectable for tests. onChange(state, info) fires on every visible change. */
function VjMachine(opts) {
  opts = opts || {};
  this.schedule = opts.schedule || function (fn, ms) { return setTimeout(fn, ms); };
  this.cancel = opts.cancel || function (t) { clearTimeout(t); };
  this.onChange = opts.onChange || function () {};
  this.reducedMotion = !!opts.reducedMotion;
  this.base = opts.initial || 'idle';
  this.state = this.base;
  this.event = null;
  this.timer = null;
  this.signals = null;
  this.level = 0;
}
VjMachine.prototype._go = function (s, info) { this.state = s; this.onChange(s, info || {}); };
VjMachine.prototype.set = function (id) {
  if (vjConfig(id).kind === 'event') return this.trigger(id);
  this.base = id;
  if (this.event) {
    this.baseChanged = true;
    if (vjConfig(id).priority <= vjConfig(this.event).priority) return true;
    this.cancel(this.timer); this.timer = null; this.event = null;
  }
  this._go(id);
  return true;
};
VjMachine.prototype.setSignals = function (sig) {
  this.signals = sig;
  return this.set(vjResolve(sig));
};
VjMachine.prototype.trigger = function (id) {
  var c = vjConfig(id), cur = vjConfig(this.base);
  if (c.kind !== 'event') return this.set(id);
  if (this.base === 'gaming' || this.base === 'offline' || c.priority < cur.priority) return false;
  if (this.event && vjConfig(this.event).priority > c.priority) return false;
  if (this.timer) this.cancel(this.timer);
  var restart = this.event === id;
  this.event = id;
  this.baseChanged = false;
  this._go(id, { restart: restart });
  var self = this;
  this.timer = this.schedule(function () {
    self.timer = null; self.event = null;
    var next = self.signals ? vjResolve(self.signals) : ((c.next === 'previous' || self.baseChanged) ? self.base : c.next);
    self.base = next;
    self._go(next, { after: id });
  }, this.reducedMotion ? c.rmHold : c.duration);
  return true;
};
VjMachine.prototype.setReducedMotion = function (on) {
  this.reducedMotion = !!on;
  if (on) this.level = 0;
  this.onChange(this.state, { motion: true });
};
VjMachine.prototype.setLevel = function (lv) {
  if (this.reducedMotion || this.state === 'gaming' || this.state === 'offline') return false;
  this.level = Math.max(0, Math.min(1, lv));
  this.onChange(this.state, { level: true });
  return true;
};
VjMachine.prototype.dispose = function () { if (this.timer) this.cancel(this.timer); this.timer = null; this.event = null; };

var MARKUP = "<svg class=\"vj s-idle\" data-vj=\"root\" viewBox=\"0 0 120 120\" width=\"__SIZE__\" height=\"__SIZE__\" role=\"img\" aria-label=\"VISJAR Assistent\" style=\"overflow: visible; opacity: 1; transition: opacity .6s\">\n<defs>\n<linearGradient id=\"__PRE__-g\" x1=\"16\" y1=\"12\" x2=\"104\" y2=\"108\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\" stop-color=\"#7C3AED\"></stop><stop offset=\"0.55\" stop-color=\"#C13BEF\"></stop><stop offset=\"1\" stop-color=\"#FF4FA3\"></stop></linearGradient>\n<radialGradient id=\"__PRE__-c\"><stop offset=\"0\" stop-color=\"#FFFFFF\"></stop><stop offset=\"0.45\" stop-color=\"#FF9AD0\"></stop><stop offset=\"1\" stop-color=\"#FF4FA3\"></stop></radialGradient>\n<radialGradient id=\"__PRE__-hl\"><stop offset=\"0\" stop-color=\"#FF4FA3\" stop-opacity=\"0.55\"></stop><stop offset=\"1\" stop-color=\"#C13BEF\" stop-opacity=\"0\"></stop></radialGradient>\n<filter id=\"__PRE__-f\" x=\"-30%\" y=\"-30%\" width=\"160%\" height=\"160%\"><feGaussianBlur stdDeviation=\"2\" result=\"b\"></feGaussianBlur><feComponentTransfer in=\"b\" result=\"b2\"><feFuncA type=\"linear\" slope=\"0.7\"></feFuncA></feComponentTransfer><feMerge><feMergeNode in=\"b2\"></feMergeNode><feMergeNode in=\"SourceGraphic\"></feMergeNode></feMerge></filter>\n<mask id=\"__PRE__-m\" maskUnits=\"userSpaceOnUse\" x=\"-20\" y=\"-20\" width=\"160\" height=\"160\"><rect x=\"-20\" y=\"-20\" width=\"160\" height=\"160\" fill=\"#FFFFFF\"></rect><circle cx=\"37.48\" cy=\"47\" r=\"4.75\" fill=\"#000000\"></circle><circle cx=\"60\" cy=\"86\" r=\"4.75\" fill=\"#000000\"></circle><circle cx=\"82.52\" cy=\"47\" r=\"4.75\" fill=\"#000000\"></circle><circle cx=\"60\" cy=\"60\" r=\"9.5\" fill=\"#000000\"></circle></mask>\n</defs>\n<g data-vj=\"fx\" filter=\"none\">\n<circle class=\"halo tb\" data-vj=\"halo\" cx=\"60\" cy=\"60\" r=\"22\" fill=\"url(#__PRE__-hl)\" style=\"opacity: 0.2; transform: scale(1); transition: transform .12s linear, opacity .6s\"></circle>\n<g class=\"ring\" data-vj=\"ring\" fill=\"none\" stroke=\"url(#__PRE__-g)\" stroke-width=\"5.5\" stroke-linecap=\"round\"><path class=\"seg\" data-vj=\"seg\" d=\"M67.79 16.5 L93.77 31.5\" style=\"--i: 0; --dx: 5px; --dy: -8.66px; opacity: 1\"></path><path class=\"seg\" data-vj=\"seg\" d=\"M101.57 45 L101.57 75\" style=\"--i: 1; --dx: 10px; --dy: 0px; opacity: 1\"></path><path class=\"seg\" data-vj=\"seg\" d=\"M93.77 88.5 L67.79 103.5\" style=\"--i: 2; --dx: 5px; --dy: 8.66px; opacity: 1\"></path><path class=\"seg\" data-vj=\"seg\" d=\"M52.21 103.5 L26.23 88.5\" style=\"--i: 3; --dx: -5px; --dy: 8.66px; opacity: 1\"></path><path class=\"seg\" data-vj=\"seg\" d=\"M18.43 75 L18.43 45\" style=\"--i: 4; --dx: -10px; --dy: 0px; opacity: 1\"></path><path class=\"seg\" data-vj=\"seg\" d=\"M26.23 31.5 L52.21 16.5\" style=\"--i: 5; --dx: -5px; --dy: -8.66px; opacity: 1\"></path></g>\n<g data-vj=\"dots\" fill=\"url(#__PRE__-g)\" style=\"opacity: 1\"><circle cx=\"60\" cy=\"12\" r=\"2.25\"></circle><circle cx=\"101.57\" cy=\"36\" r=\"2.25\"></circle><circle cx=\"101.57\" cy=\"84\" r=\"2.25\"></circle><circle cx=\"60\" cy=\"108\" r=\"2.25\"></circle><circle cx=\"18.43\" cy=\"84\" r=\"2.25\"></circle><circle cx=\"18.43\" cy=\"36\" r=\"2.25\"></circle></g>\n<g data-vj=\"lines\" mask=\"url(#__PRE__-m)\" fill=\"none\" stroke=\"url(#__PRE__-g)\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n<path data-vj=\"conn\" d=\"M37.48 47 L18.43 36 M82.52 47 L101.57 36 M60 86 L60 108\" stroke-width=\"2\" style=\"opacity: 0.5\"></path>\n<path data-vj=\"spk\" d=\"M37.48 47 L60 60 L82.52 47 M60 60 L60 86\" stroke-width=\"2\" style=\"opacity: 0.75; transition: opacity .15s\"></path>\n<g data-vj=\"netl\" stroke-width=\"1.5\" style=\"opacity: 0\"><path class=\"nl\" pathLength=\"1\" stroke-dasharray=\"1\" d=\"M60 22 L37.48 47\" style=\"--i: 0\"></path><path class=\"nl\" pathLength=\"1\" stroke-dasharray=\"1\" d=\"M60 22 L82.52 47\" style=\"--i: 1\"></path><path class=\"nl\" pathLength=\"1\" stroke-dasharray=\"1\" d=\"M92.91 79 L82.52 47\" style=\"--i: 2\"></path><path class=\"nl\" pathLength=\"1\" stroke-dasharray=\"1\" d=\"M92.91 79 L60 86\" style=\"--i: 3\"></path><path class=\"nl\" pathLength=\"1\" stroke-dasharray=\"1\" d=\"M27.09 79 L60 86\" style=\"--i: 4\"></path><path class=\"nl\" pathLength=\"1\" stroke-dasharray=\"1\" d=\"M27.09 79 L37.48 47\" style=\"--i: 5\"></path><path class=\"nl\" pathLength=\"1\" stroke-dasharray=\"1\" d=\"M60 22 L60 12\" style=\"--i: 6\"></path><path class=\"nl\" pathLength=\"1\" stroke-dasharray=\"1\" d=\"M92.91 79 L101.57 84\" style=\"--i: 7\"></path><path class=\"nl\" pathLength=\"1\" stroke-dasharray=\"1\" d=\"M27.09 79 L18.43 84\" style=\"--i: 8\"></path></g>\n<path d=\"M37.48 47 L60 86 L82.52 47\" stroke-width=\"5.5\"></path>\n</g>\n<g data-vj=\"netn\" fill=\"url(#__PRE__-g)\" style=\"opacity: 0\"><circle class=\"nn\" cx=\"60\" cy=\"22\" r=\"2.5\" style=\"--i: 0\"></circle><circle class=\"nn\" cx=\"92.91\" cy=\"79\" r=\"2.5\" style=\"--i: 1\"></circle><circle class=\"nn\" cx=\"27.09\" cy=\"79\" r=\"2.5\" style=\"--i: 2\"></circle></g>\n<g data-vj=\"nodes\" fill=\"none\" stroke=\"url(#__PRE__-g)\" stroke-width=\"2.75\"><circle cx=\"37.48\" cy=\"47\" r=\"4.75\"></circle><circle cx=\"60\" cy=\"86\" r=\"4.75\"></circle><circle cx=\"82.52\" cy=\"47\" r=\"4.75\"></circle></g>\n<circle class=\"hring tb\" data-vj=\"hring\" cx=\"60\" cy=\"60\" r=\"14\" fill=\"none\" stroke=\"#FF4FA3\" stroke-width=\"1.25\" style=\"opacity: 0; transform: scale(1); transition: transform .12s linear, opacity .6s\"></circle>\n<circle class=\"pulse tb\" data-vj=\"pulse\" cx=\"60\" cy=\"60\" r=\"10\" fill=\"none\" stroke=\"#FF4FA3\" stroke-width=\"1.5\" style=\"opacity: 0; transform: scale(1)\"></circle>\n<path class=\"trace\" data-vj=\"trace\" d=\"M60 12 L101.57 36 L101.57 84 L60 108 L18.43 84 L18.43 36 Z\" pathLength=\"1\" stroke-dasharray=\"1\" fill=\"none\" stroke=\"#FFFFFF\" stroke-width=\"2\" stroke-linejoin=\"round\" style=\"opacity: 0\"></path>\n<circle class=\"core tb\" data-vj=\"core\" cx=\"60\" cy=\"60\" r=\"6.5\" fill=\"url(#__PRE__-c)\" style=\"opacity: 1; transform: scale(1); transition: transform .12s linear, opacity .6s\"></circle>\n<circle class=\"err tb\" data-vj=\"err\" cx=\"60\" cy=\"60\" r=\"7\" fill=\"#FF5A6E\" style=\"opacity: 0\"></circle>\n</g>\n</svg>";
var uid = 0;

function vjMarkup(prefix, size) {
  return MARKUP.replace(/__PRE__/g, prefix).replace(/__SIZE__/g, String(size));
}

/* Mounts the animated mark into `container` and returns a controller.
 * opts: { size=160, glow=true, motion='auto'|'reduce', progress, prefix, onChange(state, info) }
 * Reduced motion: 'auto' follows prefers-reduced-motion. Either source sets the SAME machine flag. */
function mount(container, opts) {
  opts = opts || {};
  var prefix = opts.prefix || ('vj' + (++uid));
  container.innerHTML = vjMarkup(prefix, opts.size || 160);
  var svg = container.querySelector('[data-vj="root"]');
  function one(k) { return svg.querySelector('[data-vj="' + k + '"]'); }
  var q = {
    fx: one('fx'), halo: one('halo'), ring: one('ring'), segs: svg.querySelectorAll('[data-vj="seg"]'), dots: one('dots'),
    lines: one('lines'), conn: one('conn'), spk: one('spk'), netl: one('netl'), netn: one('netn'), nodes: one('nodes'),
    hring: one('hring'), pulse: one('pulse'), trace: one('trace'), core: one('core'), err: one('err')
  };
  var glow = opts.glow !== false, motion = opts.motion || 'auto', progress = opts.progress, raf = 0, destroyed = false;
  var hasWin = typeof window !== 'undefined';
  var mq = hasWin && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var hidden = function () { return typeof document !== 'undefined' && document.hidden; };
  function rmOn() { return motion === 'reduce' || (motion === 'auto' && !!(mq && mq.matches)); }
  function op(el, v) { el.style.opacity = String(v); }
  function apply(v) {
    svg.setAttribute('class', v.rootClass + (hidden() ? ' paused' : ''));
    svg.style.opacity = String(v.allOp);
    svg.setAttribute('aria-label', 'VISJAR Assistent, ' + vjConfig(machine.state).status);
    q.fx.setAttribute('filter', v.svgFilter);
    op(q.halo, v.haloOp); q.halo.style.transform = 'scale(' + v.haloScale + ')';
    q.ring.setAttribute('stroke', v.paint); q.lines.setAttribute('stroke', v.paint); q.nodes.setAttribute('stroke', v.paint);
    q.dots.setAttribute('fill', v.paint); q.netn.setAttribute('fill', v.paint);
    for (var i = 0; i < q.segs.length; i++) op(q.segs[i], v['segOp' + i]);
    op(q.dots, v.dotOp); op(q.conn, v.connOp); op(q.spk, v.spkOp); op(q.netl, v.netOp); op(q.netn, v.netOp);
    op(q.hring, v.hringOp); q.hring.style.transform = 'scale(' + v.hringScale + ')';
    op(q.pulse, v.pulseOp); q.pulse.style.transform = 'scale(' + v.pulseScale + ')';
    op(q.trace, v.traceOp);
    q.core.setAttribute('fill', v.corePaint); op(q.core, v.coreOp); q.core.style.transform = 'scale(' + v.coreScale + ')';
    op(q.err, v.errOp);
  }
  function render() {
    if (destroyed) return;
    apply(vjVisual(machine.state, { level: machine.level, reducedMotion: machine.reducedMotion, glow: glow, progress: progress, prefix: prefix }));
  }
  var machine = new VjMachine({
    initial: opts.initial || 'idle',
    reducedMotion: rmOn(),
    onChange: function (s, info) {
      if (info.restart) { svg.setAttribute('class', 'vj'); void svg.getBoundingClientRect(); }
      if (info.level) {
        if (!raf && hasWin && window.requestAnimationFrame) raf = window.requestAnimationFrame(function () { raf = 0; render(); });
        return;
      }
      render();
      if (opts.onChange) opts.onChange(s, info);
    }
  });
  function onMq() { machine.setReducedMotion(rmOn()); }
  function onVis() { render(); }
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq); }
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVis);
  render();
  return {
    machine: machine,
    get state() { return machine.state; },
    get reducedMotion() { return machine.reducedMotion; },
    set: function (id) { return machine.set(id); },
    trigger: function (id) { return machine.trigger(id); },
    setSignals: function (s) { return machine.setSignals(s); },
    setLevel: function (v) { return machine.setLevel(v); },
    setGlow: function (b) { glow = !!b; render(); },
    setMotion: function (m) { motion = m === 'reduce' ? 'reduce' : 'auto'; onMq(); },
    setProgress: function (p) { progress = p; render(); },
    destroy: function () {
      destroyed = true; machine.dispose();
      if (raf && hasWin) window.cancelAnimationFrame(raf);
      if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', onMq); else if (mq.removeListener) mq.removeListener(onMq); }
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVis);
      container.innerHTML = '';
    }
  };
}

var api = {
  version: '0.1.0', STATES: VJ_STATES, config: vjConfig, visual: vjVisual, resolve: vjResolve,
  Machine: VjMachine, markup: vjMarkup, mount: mount
};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VisjarAssistant = api;
})(typeof window !== 'undefined' ? window : this);
