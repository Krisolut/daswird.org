// Syntax checks of the QA tooling, with a strict split between two kinds of JavaScript:
//   * executable files (tools/**/*.js|mjs except the templates): checked with `node --check`.
//   * matrix templates (tools/qa/matrix/exprs/*.js): NOT valid JavaScript by themselves ({{param}}
//     placeholders). They are checked AFTER expansion: every row of every suite is expanded and the
//     result must contain no unresolved placeholder, must have no row parameter the template does not
//     use, and must compile as a script (compile only, never executed).
// History: the first release run scanned the templates with `node --check` and failed on `{{SC}}`
// (tool defect, not a defect of the release candidate). This module is the correction.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import vm from 'node:vm';

const TEMPLATE_DIR = ['qa', 'matrix', 'exprs'].join(sep);

export function isTemplate(file) { return file.split(sep).join('/').includes('/' + TEMPLATE_DIR.split(sep).join('/') + '/'); }

export function listJs(dir) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) out.push(...listJs(p)); else if (/\.(mjs|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

/** node --check for executable files; returns [{file, error}] */
export function checkExecutables(files) {
  const bad = [];
  for (const f of files) {
    const p = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    if (p.status) bad.push({ file: f, error: (p.stderr || '').split('\n').find(l => /Error/.test(l)) || 'node --check failed' });
  }
  return bad;
}

/** Compile an expanded expression; null = fine. Never executes it. */
export function checkExpression(text) {
  const ph = text.match(/\{\{\w+\}\}/g);
  if (ph) return 'unresolved placeholder ' + [...new Set(ph)].join(', ');
  try { new vm.Script(text, { filename: 'expanded-template' }); } catch (e) { return 'syntax error: ' + e.message; }
  return null;
}

/**
 * Expand every row of every suite and validate it. `expand(suite)` returns jobs ({name, expr}) and may
 * throw (unresolved placeholder); `templateOf(suite,row)` returns the template text of a row.
 */
export function checkMatrix(suites, expand, templateOf) {
  const errs = [];
  for (const s of suites) {
    let jobs;
    try { jobs = expand(s); } catch (e) { errs.push(`${s.id}: ${e.message}`); continue; }
    for (const j of jobs) { const m = checkExpression(j.expr); if (m) errs.push(`${s.id}/${j.name}: ${m}`); }
    for (const r of s.rows) {
      const t = templateOf(s, r);
      for (const k of Object.keys(r.v || {})) if (!t.includes('{{' + k + '}}')) errs.push(`${s.id}/${r.n}: row parameter "${k}" is not used by the template`);
    }
  }
  return errs;
}
