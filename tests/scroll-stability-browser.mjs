// Scroll stability check for the public site (run against a built server: npm run start -- --port 4174).
// Scrolls each page down in 300px steps and fails if the scroll position ever moves backwards,
// if the bottom is never reached, or if layout shifts after load add up to 0.02 or more.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const base = process.env.BASE_URL ?? "http://localhost:4174";
const viewports = [{ width: 1024, height: 1366 }, { width: 820, height: 1180 }];
const paths = ["/services", "/legal/privacy", "/faqs", "/about"];
const failures = [];
const browser = await chromium.launch();
try {
  for (const viewport of viewports) {
    for (const path of paths) {
      const context = await browser.newContext({ viewport });
      const page = await context.newPage();
      await page.addInitScript(() => {
        window.__entries = [];
        new PerformanceObserver(list => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__entries.push([entry.startTime, entry.value]); }).observe({ type: "layout-shift", buffered: true });
      });
      await page.goto(base + path, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      // The first-paint web-font swap is not scroll related: count shifts from here on.
      const initial = await page.evaluate(() => { const total = window.__entries.reduce((sum, [, value]) => sum + value, 0); window.__entries.length = 0; return total; });
      let last = await page.evaluate(() => scrollY);
      let backwards = 0;
      for (let step = 0; step < 200; step++) {
        const [y, atEnd] = await page.evaluate(() => { scrollBy(0, 300); return [scrollY, scrollY + innerHeight >= document.documentElement.scrollHeight - 2]; });
        await page.waitForTimeout(120);
        const settled = await page.evaluate(() => scrollY);
        if (settled < last - 1 || y < last - 1) backwards++;
        last = Math.max(last, settled);
        if (atEnd) break;
      }
      const end = await page.evaluate(() => ({ y: scrollY, bottom: scrollY + innerHeight >= document.documentElement.scrollHeight - 2, shift: window.__entries.reduce((sum, [, value]) => sum + value, 0) }));
      const label = `${viewport.width}x${viewport.height} ${path}`;
      console.log(`${end.bottom && !backwards && end.shift < 0.02 ? "ok  " : "FAIL"} ${label} backwards=${backwards} bottom=${end.bottom} layoutShift=${end.shift.toFixed(4)} (font swap at load, not counted: ${initial.toFixed(3)})`);
      if (backwards) failures.push(`${label}: scroll moved backwards ${backwards}x`);
      if (!end.bottom) failures.push(`${label}: never reached the bottom`);
      if (end.shift >= 0.02) failures.push(`${label}: layout shift ${end.shift}`);
      await context.close();
    }
  }
} finally { await browser.close(); }
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
