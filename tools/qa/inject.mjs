// Builds the in-page expression that loads the QA measurement scripts (tools/qa/*.js).
// served: the scripts come from the tested server under /tools/qa/ (local test server).
// inline: the scripts are read from THIS repository and executed inline in the page. Used for the
//         live site, which (by design) no longer serves /tools/. The page under test still loads all
//         of its own resources from the origin; only the measurement code is supplied locally.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));

export function buildInject(scripts, inline, read = f => readFileSync(f, 'utf8')) {
  const names = scripts || [];
  for (const n of names) if (!/^[\w-]+$/.test(n)) throw new Error('invalid QA script name: ' + n);
  if (!inline) return `(async () => { for (const n of ${JSON.stringify(names)}) {
  const s = document.createElement('script'); s.src = '/tools/qa/' + n + '.js?' + Date.now();
  document.head.appendChild(s); await new Promise((r, j) => { s.onload = r; s.onerror = j; }); } return 'ok'; })()`;
  const src = names.map(n => [n, read(join(HERE, n + '.js'))]);        // throws if a script is missing
  return `(async () => { for (const [n, code] of ${JSON.stringify(src)}) {
  const s = document.createElement('script'); s.setAttribute('data-qa-inline', n); s.textContent = code;
  document.head.appendChild(s); } return 'ok'; })()`;
}
