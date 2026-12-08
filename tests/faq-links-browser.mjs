// Browser check for the homepage FAQs: nav, footer and old-URL links all land on /#faqs with the
// heading visible below the header, the accordion works by keyboard, and reduced motion shows everything.
// Usage: BASE_URL=http://localhost:4174 node tests/faq-links-browser.mjs
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:4174";
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
let failures = 0;
const check = (ok, label) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); if (!ok) failures++; };

async function landed(page, label) {
  await page.waitForFunction(() => location.pathname === "/" && location.hash === "#faqs", null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(900);
  const state = await page.evaluate(() => {
    const heading = document.getElementById("faqs-title")?.getBoundingClientRect();
    const header = document.querySelector(".site-header")?.getBoundingClientRect();
    return { path: location.pathname + location.hash, top: heading?.top ?? -1, bottom: heading?.bottom ?? -1, headerBottom: header && header.bottom > 0 ? header.bottom : 0, height: innerHeight };
  });
  check(state.path === "/#faqs" && state.top >= state.headerBottom && state.bottom <= state.height,
    `${label} → ${state.path}, heading at ${Math.round(state.top)}px, header covers to ${Math.round(state.headerBottom)}px`);
}

for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["laptop", { width: 1100, height: 800 }], ["phone", { width: 390, height: 844 }]]) {
  const page = await browser.newPage({ viewport, isMobile: name === "phone", hasTouch: name === "phone" });
  for (const from of ["/", "/about", "/services"]) {
    await page.goto(base + from, { waitUntil: "networkidle" });
    if (name === "phone") { await page.click(".menu-button"); await page.click('.mobile-nav a[href="/#faqs"]'); }
    else await page.click('.desktop-nav a[href="/#faqs"]');
    await landed(page, `${name} nav from ${from}`);
  }
  await page.goto(base + "/contact", { waitUntil: "networkidle" });
  await page.click('footer a[href="/#faqs"] >> nth=0');
  await landed(page, `${name} footer from /contact`);
  await page.goto(base + "/resources", { waitUntil: "networkidle" });
  await page.click('main a[href="/#faqs"]');
  await landed(page, `${name} Resources card`);
  await page.goto(base + "/faqs", { waitUntil: "networkidle" });
  await landed(page, `${name} old /faqs URL`);
  if (name !== "phone") {
    const fits = await page.evaluate(() => { const nav = document.querySelector(".desktop-nav"); const links = [...nav.querySelectorAll("a")]; const tops = new Set(links.map(a => Math.round(a.getBoundingClientRect().top))); return tops.size === 1 && nav.scrollWidth <= nav.clientWidth + 1; });
    check(fits, `${name} desktop nav fits on one line with FAQs`);
  }
  await page.close();
}

// Keyboard: Tab reaches each question, Enter and Space toggle it.
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(base + "/#faqs", { waitUntil: "networkidle" });
const summaries = page.locator("#faqs summary");
await summaries.nth(1).focus();
const before = await page.evaluate(() => document.querySelectorAll("#faqs details")[1].open);
await page.keyboard.press("Enter");
const afterEnter = await page.evaluate(() => document.querySelectorAll("#faqs details")[1].open);
await page.keyboard.press("Space");
const afterSpace = await page.evaluate(() => document.querySelectorAll("#faqs details")[1].open);
check(before === false && afterEnter === true && afterSpace === false, "keyboard: Enter opens, Space closes a question");
await page.keyboard.press("Tab");
check(await page.evaluate(() => document.activeElement === document.querySelectorAll("#faqs summary")[2]), "keyboard: Tab moves to the next question");
const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
check(ring !== "none", `keyboard: focused question shows a focus ring (${ring})`);
await page.close();

// Reduced motion and no JavaScript: every question is visible without scrolling animations.
for (const [label, options] of [["reduced motion", { reducedMotion: "reduce" }], ["no JavaScript", { javaScriptEnabled: false }]]) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
  const p = await context.newPage();
  await p.goto(base + "/#faqs", { waitUntil: "networkidle" });
  const hidden = await p.evaluate(() => [...document.querySelectorAll("#faqs details, #faqs .td-home-faqs-intro")].filter(el => getComputedStyle(el).opacity !== "1" || getComputedStyle(el).transform !== "none").length);
  check(hidden === 0, `${label}: all FAQ items fully visible`);
  await context.close();
}

await browser.close();
if (failures) { console.error(`${failures} FAQ check(s) failed`); process.exit(1); }
