// Motion evidence for the public site (run against a built server: npm run start -- --port 4174).
// 1. Screenshots at 1440 and 390 after scrolling so reveals fire. 2. Reduced motion and no-JavaScript:
// every [data-reveal] element is fully visible. 3. No horizontal overflow on any public page.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const base = process.env.BASE_URL ?? "http://localhost:4174";
const out = new URL("../docs/design/tideline/evidence/motion/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const paths = ["/", "/about", "/services", "/industries", "/safety-compliance", "/resources", "/company-profile", "/faqs", "/contact", "/careers", "/request-a-quote", "/legal/privacy", "/legal/terms", "/legal/popia", "/legal/cookies", "/legal/accessibility", "/legal/paia"];
const shots = { "/services": "services", "/legal/privacy": "legal-privacy", "/faqs": "faqs" };
const failures = [];
const browser = await chromium.launch();
const scrollThrough = async page => { for (let i = 0; i < 60; i++) { const done = await page.evaluate(() => { scrollBy(0, 400); return scrollY + innerHeight >= document.documentElement.scrollHeight - 2; }); await page.waitForTimeout(80); if (done) break; } await page.waitForTimeout(900); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300); };

// 1 + 3: screenshots and overflow
for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["mobile", { width: 390, height: 844 }]]) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  for (const path of paths) {
    await page.goto(base + path, { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    await scrollThrough(page);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const hidden = await page.evaluate(() => [...document.querySelectorAll("[data-reveal]")].filter(el => el.getClientRects().length && !el.classList.contains("is-revealed")).length);
    console.log(`${overflow <= 0 && !hidden ? "ok  " : "FAIL"} ${name} ${path} overflow=${overflow}px unrevealedAfterScroll=${hidden}`);
    if (overflow > 0) failures.push(`${name} ${path}: horizontal overflow ${overflow}px`);
    if (hidden) failures.push(`${name} ${path}: ${hidden} reveal elements never revealed`);
    if (shots[path]) await page.screenshot({ path: `${out}${shots[path]}-${name}.jpg`, type: "jpeg", quality: 80, fullPage: true });
  }
  await context.close();
}

// 2: reduced motion, and no JavaScript
for (const [label, options] of [["reduced-motion", { reducedMotion: "reduce" }], ["no-javascript", { javaScriptEnabled: false }]]) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  const page = await context.newPage();
  let elements = 0;
  for (const path of paths) {
    await page.goto(base + path, { waitUntil: "load" });
    await page.waitForTimeout(400);
    const result = await page.evaluate(() => { const list = [...document.querySelectorAll("[data-reveal]")]; return { count: list.length, bad: list.filter(el => getComputedStyle(el).opacity !== "1").length, ready: document.documentElement.classList.contains("reveal-ready") }; });
    elements += result.count;
    if (result.bad) failures.push(`${label} ${path}: ${result.bad} of ${result.count} reveal elements not at opacity 1`);
  }
  console.log(`${failures.some(f => f.startsWith(label)) ? "FAIL" : "ok  "} ${label}: ${elements} [data-reveal] elements across ${paths.length} pages, all computed opacity 1`);
  await context.close();
}
await browser.close();
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
