import { chromium } from '@playwright/test';
import { writeFile } from 'node:fs/promises';

const out = new URL('qa/', import.meta.url);
const browser = await chromium.launch();
const records = [];
for (const width of [1440, 390]) {
  const context = await browser.newContext({viewport: {width, height: width === 390 ? 844 : 900}, reducedMotion: 'reduce'});
  await context.addInitScript(() => localStorage.setItem('ds.cookie-choice.v1', JSON.stringify({schemaVersion: 1, noticeVersion: '2026-10-02-essential-only', choice: 'acknowledged', expiresAt: Date.now() + 15552000000})));
  const page = await context.newPage();
  for (const kind of ['reference', 'rendered']) {
    for (const key of ['home', 'contact', 'quote']) {
      const path = {home: '/', contact: '/contact', quote: '/request-a-quote'}[key];
      await page.goto(kind === 'reference' ? 'http://127.0.0.1:4188/pages/' + key + '.html' : 'http://127.0.0.1:4186' + path, {waitUntil: 'networkidle'});
      await page.evaluate(async () => {
        await document.fonts.ready;
        for (const img of document.querySelectorAll('img')) img.loading = 'eager';
        await Promise.all([...document.querySelectorAll('img')].map(img => img.decode().catch(() => {})));
        scrollTo(0, 0);
      });
      const prefix = 'focus-' + kind + '-' + key + '-' + width;
      if (key === 'home') {
        const rects = await page.evaluate(() => Object.fromEntries(['header', 'footer'].map(tag => {
          const r = document.querySelector(tag).getBoundingClientRect();
          return [tag, {x: r.x, y: r.y + scrollY, width: r.width, height: r.height}];
        })));
        await page.screenshot({path: new URL(prefix + '-full.png', out).pathname, fullPage: true});
        records.push({kind, width, file: prefix + '-full.png', rects});
      } else {
        const r = await page.locator('form').evaluate(form => {
          const bounds = form.getBoundingClientRect();
          return {x: bounds.x, y: bounds.y + scrollY, width: bounds.width, height: bounds.height};
        });
        await page.screenshot({path: new URL(prefix + '-full.png', out).pathname, fullPage: true});
        records.push({kind, width, file: prefix + '-full.png', rects: {form: r}, state: 'idle', key});
      }
    }
  }
  await context.close();
}
await browser.close();
await writeFile(new URL('focus-captures.json', out), JSON.stringify(records, null, 2));
console.log('Focused reference/rendered captures: ' + records.length);
