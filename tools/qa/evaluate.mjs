// Pass/fail rules for the result of each QA job (used by qa.mjs and its self-test).
// A rule returns a list of failure reasons; an empty list means "passed". The rules encode what the
// regression checks are meant to prove (see tools/qa/README-matrix.md for the defect each one covers).
// They are deliberately strict about *positive* evidence (e.g. "frames were actually sampled"),
// so a check that silently measured nothing cannot pass.

const LANG_TEXT = {
  en: { pause: 'Pause animation', pr4: 'Open Source as a Goal', decision: ['Approve (simulated)', 'Reject (simulated)', 'decision required · the flow waits for you'] },
  de: { pause: 'Animation anhalten', pr4: 'Open Source als Ziel', decision: ['Freigeben (simuliert)', 'Ablehnen (simuliert)', 'Entscheidung nötig · der Ablauf wartet auf dich'] }
};
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const langOf = (job, r) => (r && r.lang) || (job.p.startsWith('/de/') ? 'de' : 'en');

function need(f, cond, msg) { if (!cond) f.push(msg); }

const rules = {
  collision(job, r) {
    const f = [];
    need(f, r.collide && r.collide.frames >= 1500, 'collision test sampled too few frames (' + (r.collide && r.collide.frames) + ')');
    need(f, r.collide && r.collide.collisions === 0, 'collisions: ' + (r.collide && r.collide.collisions));
    need(f, r.scene && eq(r.scene.conflicts, {}), 'scene state conflicts: ' + JSON.stringify(r.scene && r.scene.conflicts));
    need(f, r.scene && r.scene.finalsOk === true, 'scene end states not exact');
    need(f, r.scene && r.scene.maxStep < 100, 'scene jumped back (max step ' + (r.scene && r.scene.maxStep) + ' px)');
    need(f, r.scene && r.scene.layout && r.scene.layout.sceneDriftPx <= 0.5, 'scene layout drift ' + (r.scene && r.scene.layout && r.scene.layout.sceneDriftPx) + ' px');
    need(f, eq(r.scenarioFails, []), 'scenario checks failed: ' + JSON.stringify(r.scenarioFails));
    need(f, r.overflow === 0, 'horizontal overflow ' + r.overflow + ' px');
    need(f, r.parity && r.parity.ux === 8 && r.parity.chips === 3 && r.parity.briefs === 3 && r.parity.phases === 4 && r.parity.sections === 8, 'structure/parity: ' + JSON.stringify(r.parity));
    return f;
  },
  geometry(job, r) {
    const f = [];
    need(f, r.checked >= 50, 'too few label-visible frames checked (' + r.checked + ')');
    need(f, r.bad === 0, r.bad + ' frames violate the geometry invariant (max spread ' + r.maxSpread + ' px)');
    need(f, !('linksOk' in r) || r.linksOk !== false, 'module links at the approval gate wrong: drawn=' + JSON.stringify(r.links));
    // 'suspended' is a designed state of the figure engine (simulation paused while less than 20 % of it is
    // on screen or the tab is hidden, see suspend()/resume() in explainer.figure.js). After rapid changes the
    // run can legitimately end in it, depending on where the page was scrolled; the frame invariant above
    // still has to hold. Accepted only for the rapid/interrupt paths, never for the direct/index entries.
    const okModes = ['done', 'await', 'running'].concat(/^(rapid|rapidDirect|interrupt)$/.test(r.path) ? ['suspended'] : []);
    need(f, okModes.includes(r.mode), 'unexpected final mode ' + r.mode + ' for path ' + r.path);
    need(f, r.snap !== undefined, 'no state snapshot');
    return f;
  },
  flow(job, r) {
    const f = [];
    if (job.n.startsWith('desk-')) {
      need(f, r.legT === false && r.logT === false, 'toggles must be absent on desktop');
      need(f, r.runRow === '2' && r.decRow === '3', 'desktop grid rows changed (' + r.runRow + '/' + r.decRow + ')');
      need(f, r.scnDisplay === 'flex' && r.order === '0', 'desktop selector layout changed');
      return f;
    }
    const await_ = r.sc !== 0, mobile = r.w <= 640, lang = langOf(job, r);
    need(f, eq(r.err, []), 'script errors: ' + JSON.stringify(r.err));
    need(f, r.chipWidthsEqual === true, 'scenario chips unequal widths');
    need(f, r.chipMinH >= 44, 'touch target ' + r.chipMinH + ' px');
    need(f, r.forcedScroll === false, 'page scrolled by itself');
    need(f, r.figMoved === false, 'figure moved during playback');
    need(f, r.logVisibleCollapsed === 1, 'collapsed log shows ' + r.logVisibleCollapsed + ' lines');
    need(f, r.final === 'done', 'final mode ' + r.final);
    need(f, r.awaitSeen === await_, 'approval gate seen=' + r.awaitSeen + ' expected ' + await_);
    need(f, r.decisionBackBelow === true && r.runPrimaryAfter === true, 'decision/restart order after completion');
    need(f, r.logToggleVisible === true && r.logExpanded === 'true:6' && r.logCollapsedAgain === 1, 'event log toggle');
    need(f, r.legToggleVisible === false, 'legend toggle visible although no legend');
    need(f, r.overflow === 0, 'overflow ' + r.overflow);
    if (await_) {
      need(f, r.decisionGap === 16 && r.decisionBeforeRun === true && r.runPrimary === false, 'decision must sit 16 px under the figure and before the (non-primary) restart');
      need(f, eq(r.btnH, [44, 44]), 'decision buttons ' + JSON.stringify(r.btnH));
      need(f, eq(r.names, LANG_TEXT[lang].decision), 'decision names ' + JSON.stringify(r.names));
      need(f, r.focusAfter === 'run', 'focus after decision: ' + r.focusAfter);
      need(f, r.legToggleAtAwait === mobile, 'legend toggle at gate expected ' + mobile);
      if (mobile) need(f, /^true:true:\d+$/.test(r.legendOpenAwait || ''), 'legend toggle state ' + r.legendOpenAwait);
      if (r.w >= 768) need(f, r.decisionInView === true, 'decision not in view');
    }
    return f;
  },
  index(job, r, ctx) {
    const f = [], reduced = !!(ctx && ctx.reduce), lang = langOf(job, r);
    need(f, eq(r.errors, []), 'errors ' + JSON.stringify(r.errors));
    need(f, r.switch === '45/45', 'repeated switching ' + r.switch);
    need(f, typeof r.intro === 'string' && r.intro.length > 20, 'intro sentence missing');
    need(f, r.introBelowGap > 0, 'intro overlaps');
    need(f, r.overflow === 0, 'overflow ' + r.overflow);
    need(f, r.motionVisible === !reduced, 'pause toggle visible=' + r.motionVisible + ' expected ' + !reduced);
    need(f, Array.isArray(r.areas) && r.areas.length === 8, 'expected 8 areas');
    const modes = reduced ? ['done', 'await', 'await'] : ['running', 'running', 'running'];
    (r.areas || []).forEach(a => {
      const mapped = a.n >= 2 && a.n <= 4;
      need(f, a.visible === mapped, 'area ' + a.n + ' simulation button visible=' + a.visible + ' expected ' + mapped);
      need(f, a.expanded === 'true', 'area ' + a.n + ' not expanded');
      if (mapped) {
        need(f, a.scenario === a.n - 2, 'area ' + a.n + ' -> scenario ' + a.scenario);
        need(f, a.name.indexOf(a.expectName) >= 0 && a.focus === 'scn:' + a.name, 'area ' + a.n + ' focus/name ' + a.focus);
        need(f, a.mode === modes[a.n - 2], 'area ' + a.n + ' mode ' + a.mode);
        need(f, a.simTop >= 0 && a.simTop <= 60, 'area ' + a.n + ' simulation not aligned (' + a.simTop + ')');
      }
    });
    return f;
  },
  toggle(job, r) {
    const f = [], t = LANG_TEXT[langOf(job, r)];
    if (job.n.startsWith('reg-')) return rules.sceneShort(job, r);
    need(f, r.rm === false && r.hidden === false, 'pause toggle hidden without reduced motion');
    need(f, r.name === t.pause && r.pr4 === t.pr4, 'texts ' + r.name + ' / ' + r.pr4);
    need(f, r.paused === true && r.ls === '1', 'pause not applied/stored');
    need(f, r.resumedRunning === false && r.lsAfter === null, 'toggle did not resume/clear');
    need(f, r.overflow === 0, 'overflow');
    return f;
  },
  sceneShort(job, r) {
    const f = [];
    need(f, r.scene && eq(r.scene.conf, {}) && r.scene.finalsOk === true, 'scene state ' + JSON.stringify(r.scene));
    need(f, r.scene && r.scene.drift <= 0.5, 'scene drift ' + (r.scene && r.scene.drift));
    need(f, eq(r.scenarioFails, []), 'scenario checks ' + JSON.stringify(r.scenarioFails));
    need(f, r.overflow === 0, 'overflow');
    return f;
  },
  'toggle-reduced'(job, r) {
    const f = [], t = LANG_TEXT[langOf(job, r)];
    need(f, r.rm === true && r.hidden === true, 'pause toggle must be hidden with reduced motion');
    need(f, r.name === t.pause && r.pr4 === t.pr4 && r.overflow === 0, 'texts/overflow');
    return f;
  },
  'index-reduced'(job, r, ctx) { return rules.index(job, r, { ...ctx, reduce: true }); },
  'reduced-motion'(job, r) {
    const f = [];
    need(f, r.mq === true, 'reduced motion not active');
    need(f, r.heroBreathCss === 'none', 'hero keeps breathing animation: ' + r.heroBreathCss);
    if ('autoplayMode' in r) need(f, r.autoplayMode === 'idle', 'simulation auto-started: ' + r.autoplayMode);
    if ('sc3After300' in r) need(f, r.sc3After300 === 'await', 'scenario 3 did not jump to the gate: ' + r.sc3After300);
    if ('afterReject' in r) need(f, r.afterReject === 'done', 'reject did not finish: ' + r.afterReject);
    if ('uxImmediate' in r) need(f, r.uxImmediate === true, 'index did not draw immediately');
    if ('sc1' in r) need(f, r.sc1 === 'done', 'scenario 1 did not finish at once: ' + r.sc1);
    const run = r.runningAnims;
    need(f, Array.isArray(run) ? run.length === 0 || run.every(x => /breath|core/i.test(String(x))) : run === 0 || run === undefined, 'running animations: ' + JSON.stringify(run));
    return f;
  },
  pages(job, r) {
    const f = [];
    need(f, typeof r.title === 'string' && r.title.length > 0, 'no title');
    need(f, r.lang === 'en' || r.lang === 'de', 'language ' + r.lang);
    need(f, r.overflow === 0, 'overflow ' + r.overflow);
    need(f, eq(r.imgsBroken, []), 'broken images ' + JSON.stringify(r.imgsBroken));
    return f;
  },
  'production-smoke'(job, r, ctx) {
    if (job.n.startsWith('toggle')) return rules.toggle(job, r, ctx);
    if (job.n.startsWith('reg')) return rules.sceneShort(job, r, ctx);
    return rules.pages(job, r, ctx);
  }
};

export const EVALUATORS = Object.keys(rules);

// Rules that need several results at once (e.g. both entry paths must end in the same state).
const groups = {
  geometry(items) {
    const fails = [], by = new Map();
    for (const it of items) {
      const m = /^geom-(\w+)-(\d+)-(direct|index)-sc(\d)$/.exec(it.job.n);
      if (!m || !it.result || it.result.error) continue;
      const k = m[1] + '-' + m[2] + '-sc' + m[4]; (by.get(k) || by.set(k, {}).get(k))[m[3]] = it;
    }
    for (const [k, v] of by) {
      if (!v.direct || !v.index) continue;       // pair incomplete (subset runs): nothing to compare
      const same = eq(v.direct.result.snap, v.index.result.snap) && v.direct.result.mode === v.index.result.mode;
      if (!same) fails.push({ name: 'pair:' + k, reasons: ['direct and index entry end in different states'] });
    }
    return { pairs: [...by.values()].filter(v => v.direct && v.index).length, fails };
  }
};

export function evaluateJob(evaluator, job, item, ctx = {}) {
  if (!item) return { status: 'aborted', reasons: ['no result returned'] };
  if (item.result && item.result.error) return { status: 'failed', reasons: ['page script error: ' + String(item.result.error).slice(0, 200)] };
  if (item.issues && item.issues.length) return { status: 'failed', reasons: ['browser reported: ' + JSON.stringify(item.issues).slice(0, 300)] };
  const rule = rules[evaluator];
  if (!rule) return { status: 'aborted', reasons: ['unknown evaluator ' + evaluator] };
  let reasons;
  try { reasons = rule(job, item.result || {}, ctx); } catch (e) { reasons = ['evaluator crashed: ' + e.message]; }
  return reasons.length ? { status: 'failed', reasons } : { status: 'passed', reasons: [] };
}

export function evaluateGroup(evaluator, items) { return groups[evaluator] ? groups[evaluator](items) : { pairs: 0, fails: [] }; }
