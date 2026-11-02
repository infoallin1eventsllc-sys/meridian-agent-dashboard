// Formats the code inside agent-dashboard.html (its <style> and <script> blocks) and the test files with Prettier.
// The HTML markup between them is left as written: reflowing it can change the whitespace the page renders.
//   node tools/format.mjs          rewrite the files
//   node tools/format.mjs --check  exit 1 if anything isn't formatted (used in CI)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as prettier from 'prettier';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const check = process.argv.includes('--check');
const OPTS = { printWidth: 120, singleQuote: true, trailingComma: 'none', arrowParens: 'avoid' };

async function block(src, open, close, parser) {
  const i = src.indexOf(open),
    j = src.indexOf(close, i);
  if (i < 0 || j < 0) throw new Error('missing ' + open);
  const start = i + open.length;
  const out = await prettier.format(src.slice(start, j), { ...OPTS, parser });
  return src.slice(0, start) + '\n' + out + src.slice(j);
}

const jobs = [
  [
    'agent-dashboard.html',
    async s => block(await block(s, '<style>', '</style>', 'css'), '<script>', '</script>', 'babel')
  ],
  ...[
    'tests/harness/suites.js',
    'tests/harness/mock-runtime.js',
    'tests/dashboard.spec.js',
    'tests/a11y.spec.js',
    'playwright.config.js',
    'tools/format.mjs'
  ].map(f => [f, s => prettier.format(s, { ...OPTS, parser: 'babel' })])
];

let dirty = [];
for (const [f, fmt] of jobs) {
  const file = path.join(ROOT, f);
  const before = fs.readFileSync(file, 'utf8');
  const after = await fmt(before);
  if (after === before) continue;
  dirty.push(f);
  if (!check) fs.writeFileSync(file, after);
}
if (check && dirty.length) {
  console.error('Not formatted: ' + dirty.join(', ') + '. Run npm run format.');
  process.exit(1);
}
console.log(dirty.length ? (check ? '' : 'Formatted: ' + dirty.join(', ')) : 'All formatted.');
