// Runs the in-page suites in tests/harness/suites.js against four targets:
//   sample   - the artifact on its built-in sample data (no claude.ai runtime)
//   shared   - the artifact in a shared workspace, using a mock of the claude.ai runtime
//   viewonly - the same shared workspace for a viewer who can't write
//   connected - the shared workspace with a mock Gmail and Google Calendar, for the agents' email, calendar and task tools
//   public   - the portfolio build in public/, with its Content-Security-Policy
// Pages are served from memory, so nothing is read from disk by the browser and no network is used.
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const SOURCE = read('agent-dashboard.html');
const SUITES = read('tests/harness/suites.js');
const MOCK_RUNTIME = read('tests/harness/mock-runtime.js');
const ORIGIN = 'http://dashboard.test';

// The page skeleton claude.ai wraps around an artifact's source.
const artifactPage = () =>
  '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' +
  SOURCE +
  '</body></html>';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.png': 'image/png',
  '.json': 'application/json',
  '.woff2': 'font/woff2'
};

async function open(page, target, query = '') {
  await page.route('https://fonts.googleapis.com/**', r =>
    r.fulfill({ status: 200, contentType: 'text/css', body: '' })
  );
  await page.route('https://fonts.gstatic.com/**', r => r.abort());
  await page.route(ORIGIN + '/**', route => {
    const p = new URL(route.request().url()).pathname;
    if (target !== 'public') return route.fulfill({ contentType: TYPES['.html'], body: artifactPage() });
    const file = path.join(ROOT, 'public', p === '/' ? 'index.html' : path.normalize(p).replace(/^[/\\]+/, ''));
    if (!file.startsWith(path.join(ROOT, 'public')) || !fs.existsSync(file))
      return route.fulfill({ status: 404, body: '' });
    route.fulfill({
      contentType: TYPES[path.extname(file)] || 'application/octet-stream',
      body: fs.readFileSync(file)
    });
  });
  if (['shared', 'viewonly', 'connected'].includes(target)) await page.addInitScript(MOCK_RUNTIME);
  await page.addInitScript(SUITES);
  await page.goto(ORIGIN + '/' + query);
  await page.waitForFunction(
    () =>
      document.querySelectorAll('.kpi').length === 5 && !document.getElementById('main').classList.contains('loading')
  );
  await page.waitForTimeout(400);
}

const PLAN = [
  {
    target: 'sample',
    suites: ['boot', 'filters', 'overview', 'pipeline', 'accounts', 'record', 'tasks', 'agents', 'notif', 'settings']
  },
  { target: 'shared', query: '?seed=1', suites: ['ws', 'playbook', 'daily'] },
  { target: 'viewonly', query: '?seed=1&ro=1&admin=0', suites: ['ro'] },
  { target: 'connected', query: '?seed=1&mcp=1&maxtools=12', suites: ['agentsx'] },
  { target: 'connected', query: '?seed=1&mcp=1', suites: ['toolcap'] },
  { target: 'public', suites: ['public'] }
];

for (const { target, query, suites } of PLAN) {
  test.describe(target, () => {
    for (const suite of suites) {
      test(suite, async ({ page }) => {
        await open(page, target, query);
        const r = await page.evaluate(name => window.__D.run(name), suite);
        test.info().annotations.push({ type: 'checks passed', description: String(r.passed) });
        expect(r.failed, 'failed checks').toEqual([]);
        expect(r.errors, 'page errors').toEqual([]);
        expect(r.passed).toBeGreaterThan(0);
      });
    }
  });
}

// switched on, the daily review runs by itself on the first visit of the day, quietly, and not again on a reload
test('daily review runs once a day', async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('prism.dailyOn.ws', '1');
    } catch (e) {}
  });
  await open(page, 'shared', '?seed=1');
  await page.waitForFunction(() => window.__prompts.length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(1500);
  const first = await page.evaluate(() => ({
    prompts: window.__prompts.length,
    daily: /daily review for/.test(String(window.__prompts[0])),
    drawerOpen: document.getElementById('drawer').classList.contains('open'),
    toast: document.getElementById('toast').textContent,
    strip: document.getElementById('dailyStrip').innerText
  }));
  expect(first.prompts).toBe(1);
  expect(first.daily).toBe(true);
  expect(first.drawerOpen).toBe(false);
  expect(first.toast).toMatch(/Daily review ready/);
  expect(first.strip).toMatch(/Done/);
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('.kpi').length === 5);
  await page.waitForTimeout(4500);
  const again = await page.evaluate(() => ({
    prompts: window.__prompts.length,
    strip: document.getElementById('dailyStrip').innerText
  }));
  expect(again.prompts).toBe(0);
  expect(again.strip).toMatch(/Ran earlier today/);
});

// meridianinterface.com stamps a fixed 46px bar on its hosted demos and sets --meridian-bar.
test('layout sits below the website bar', async ({ page }) => {
  await page.addInitScript(() =>
    addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.textContent =
        ':root{--meridian-bar:46px}body{padding-top:var(--meridian-bar)!important}#bar{position:fixed;top:0;left:0;right:0;height:46px;z-index:2147483000;background:#0f172a}';
      document.head.append(s);
      document.body.insertAdjacentHTML('afterbegin', '<div id="bar"></div>');
    })
  );
  await open(page, 'public');
  const top = sel => page.evaluate(s => document.querySelector(s).getBoundingClientRect().top, sel);
  expect(await top('.side')).toBe(46);
  await page.evaluate(() => window.scrollTo(0, 600));
  expect(await top('.top')).toBe(46);
  await page.click('#avatar');
  await page.waitForTimeout(400);
  expect(await top('.drawer')).toBe(46);
  await page.click('#closeDrawer');
});

test('messages fit on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await open(page, 'public');
  await page.waitForTimeout(1200);
  const box = await page.evaluate(() => {
    const t = document.getElementById('toast').getBoundingClientRect(),
      a = document.querySelector('#toast .tact').getBoundingClientRect();
    return { left: t.left, right: t.right, btnRight: a.right };
  });
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(320);
  expect(box.btnRight).toBeLessThanOrEqual(box.right);
});

test('public build serves its own fonts', async ({ page }) => {
  const outside = [];
  page.on('request', r => {
    if (!r.url().startsWith(ORIGIN)) outside.push(r.url());
  });
  await open(page, 'public');
  const loaded = await page.evaluate(async () => [
    (await document.fonts.load('16px Geist')).length,
    (await document.fonts.load('16px "Geist Mono"')).length
  ]);
  expect(loaded[0]).toBeGreaterThan(0);
  expect(loaded[1]).toBeGreaterThan(0);
  expect(outside, 'requests to other sites').toEqual([]);
});

test('public build is up to date with the source', () => {
  const built = read('public/index.html');
  const scripts = [...SOURCE.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  expect(scripts.length).toBeGreaterThan(0);
  for (const s of scripts) expect(built.includes(s), 'run npm run build after changing the source').toBe(true);
});
