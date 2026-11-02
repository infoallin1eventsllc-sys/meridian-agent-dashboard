// axe-core accessibility audit (WCAG 2.2 A and AA rules) of every main screen and drawer, in both themes and on a phone.
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const ORIGIN = 'http://dashboard.test';
const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2' };

const SCREENS = {
  overview: async () => {},
  pipeline: page => page.click('#nav [data-view="pipeline"]'),
  contacts: page => page.click('#nav [data-view="contacts"]'),
  agents: page => page.click('#nav [data-view="agents"]'),
  record: async page => {
    await page.click('#nav [data-view="contacts"]');
    await page.click('#acctPanel tbody tr[data-d]');
  },
  'new record': async page => {
    await page.click('#nav [data-view="pipeline"]');
    await page.click('#newDealBtn');
  },
  'agent drawer': async page => {
    await page.click('#nav [data-view="agents"]');
    await page.click('.agent-card [data-a]');
  },
  settings: page => page.click('#avatar'),
  notifications: page => page.click('#bellBtn'),
  about: page => page.click('#aboutBtn')
};

for (const theme of ['light', 'dark']) {
  for (const [name, go] of Object.entries(SCREENS)) {
    test(`${theme} · ${name}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.route(ORIGIN + '/**', route => {
        const p = new URL(route.request().url()).pathname.replace(/^\/+/, '') || 'index.html';
        const file = path.join(PUBLIC, path.normalize(p));
        if (!file.startsWith(PUBLIC) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
        route.fulfill({
          contentType: TYPES[path.extname(file)] || 'application/octet-stream',
          body: fs.readFileSync(file)
        });
      });
      await page.addInitScript(() => {
        try {
          localStorage.setItem('prism.seenAbout', '1');
        } catch (e) {}
      });
      await page.goto(ORIGIN + '/');
      await page.waitForFunction(() => document.querySelectorAll('.kpi').length === 5);
      await go(page);
      await page.waitForTimeout(500);
      const { violations } = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(
        violations.map(
          v =>
            `${v.id} (${v.impact}): ${v.nodes
              .slice(0, 3)
              .map(n => n.target.join(' '))
              .join(', ')}`
        )
      ).toEqual([]);
    });
  }
}

test('phone · overview and menu', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(ORIGIN + '/**', route => {
    const p = new URL(route.request().url()).pathname.replace(/^\/+/, '') || 'index.html';
    const file = path.join(PUBLIC, path.normalize(p));
    if (!file.startsWith(PUBLIC) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
    route.fulfill({
      contentType: TYPES[path.extname(file)] || 'application/octet-stream',
      body: fs.readFileSync(file)
    });
  });
  await page.addInitScript(() => {
    try {
      localStorage.setItem('prism.seenAbout', '1');
    } catch (e) {}
  });
  await page.goto(ORIGIN + '/');
  await page.waitForFunction(() => document.querySelectorAll('.kpi').length === 5);
  for (const step of [async () => {}, () => page.click('#menuBtn')]) {
    await step();
    await page.waitForTimeout(500);
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(
      violations.map(
        v =>
          `${v.id} (${v.impact}): ${v.nodes
            .slice(0, 3)
            .map(n => n.target.join(' '))
            .join(', ')}`
      )
    ).toEqual([]);
  }
});
