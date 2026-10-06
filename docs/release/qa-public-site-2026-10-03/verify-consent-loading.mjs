import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

// Browser-only fixtures hold real public RSC requests. They never replace pending/readiness,
// patch history, submit a form, touch a private route's APIs or contact an external service.
const base = process.env.DS_PUBLIC_PREVIEW ?? "http://127.0.0.1:4186";
const output = path.dirname(new URL(import.meta.url).pathname);
const results = [];
const errors = [];
const screenshots = path.join(output, "consent-loading-captures");
await fs.mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const record = (name, evidence) => { results.push({ name, result: "passed", ...evidence }); console.log(`PASS ${name}`); };
const acknowledged = { schemaVersion: 1, noticeVersion: "2026-10-02-essential-only", choice: "acknowledged", expiresAt: Date.now() + 180 * 86400000 };

async function fresh({ width = 1440, height = 900, choice = acknowledged, reducedMotion = "no-preference", javaScriptEnabled = true, blockedStorage = false, saveData = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion, javaScriptEnabled });
  if (javaScriptEnabled) await context.addInitScript(({ choice, blockedStorage, saveData }) => {
    if (choice) localStorage.setItem("ds.cookie-choice.v1", JSON.stringify(choice));
    if (blockedStorage) {
      Storage.prototype.getItem = function() { throw new DOMException("Disabled storage", "SecurityError"); };
      Storage.prototype.setItem = function() { throw new DOMException("Disabled storage", "SecurityError"); };
    }
    if (saveData) {
      const connection = new EventTarget();
      connection.saveData = true;
      Object.defineProperty(navigator, "connection", { configurable: true, value: connection });
    }
  }, { choice, blockedStorage, saveData });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push({ url: page.url(), message: error.message }));
  await page.route("**/api/**", route => route.abort());
  // Production prefetch can make a page ready before the delayed click request.
  // Prevent viewport prefetch in this isolated fixture to test a genuinely cold
  // transition; leave the router and its real pending/readiness states intact.
  await page.route('**/*.rsc*', route => route.abort());
  await page.goto(base + "/", { waitUntil: "networkidle", timeout: 90000 });
  if (javaScriptEnabled) await page.waitForFunction(() => !!document.querySelector(".ps-navigation-enhanced"), { timeout: 10000 }).catch(() => {});
  return { context, page };
}

async function hold(page, pathname) {
  let request;
  let release;
  let reached;
  const gate = new Promise(resolve => { release = resolve; });
  const arrived = new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error(`No genuine RSC request reached ${pathname}`)), 15000);
    reached = () => { clearTimeout(deadline); resolve(); };
  });
  // vinext dev uses .rsc; a production Worker also serves dynamic RSC on
  // the destination URL. Hold both real request forms, including prefetch.
  const pattern = url => url.origin === new URL(base).origin && (url.pathname === pathname || url.pathname === pathname + '.rsc');
  await page.route(pattern, async route => {
    request = { url: route.request().url(), headers: route.request().headers() };
    reached();
    await gate;
    await route.continue().catch(() => {});
  });
  return { arrived, release: () => release(), request: () => request, pattern };
}

const pending = async page => page.locator("#public-site").getAttribute("data-public-pending");
const token = async page => page.locator("#public-site").getAttribute("data-public-pending-token");
const visibleLoader = page => page.locator(".ps-navigation-loading:not([hidden])");
const contact = page => page.locator('.ps-desktop-nav a[href="/contact"]');
const coverage = page => page.locator('.ps-desktop-nav a[href="/coverage"]');

try {
  {
    const { context, page } = await fresh();
    const gate = await hold(page, "/contact");
    await contact(page).click();
    await gate.arrived;
    await page.waitForFunction(() => document.getElementById("public-site")?.dataset.publicPending === "true");
    assert.equal(await page.locator('#public-site').getAttribute('data-page'), 'home', 'the current ready page is still readable while the address can update optimistically');
    await page.waitForTimeout(100);
    assert.equal(await visibleLoader(page).count(), 0, "short genuine pending does not flash a loader");
    await visibleLoader(page).waitFor({ state: "visible" });
    assert.match(await visibleLoader(page).getAttribute("class"), /--compact/);
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("href"));
    assert.equal(focused, "/contact", "decorative pending does not steal focus");
    await page.screenshot({ path: path.join(screenshots, "pending-compact-start.png") });
    await page.waitForFunction(() => document.querySelector(".ps-navigation-loading")?.getAttribute("data-stage") === "settled");
    await page.screenshot({ path: path.join(screenshots, "pending-compact-desktop.png") });
    assert.equal(await page.locator("[data-loader-parcel]").getAttribute("transform"), "translate(280 276)");
    assert.equal(await pending(page), "true", "quiet hold never fabricates readiness");
    gate.release();
    await page.waitForURL("**/contact");
    await page.waitForFunction(() => !document.getElementById("public-site")?.hasAttribute("data-public-pending"));
    assert.equal(await visibleLoader(page).count(), 0);
    record("real delayed navigation, threshold, one-shot hold and commit release", { request: gate.request(), focused, settledPosition: [280, 276] });
    await context.close();
  }
  {
    const { context, page } = await fresh();
    const gate = await hold(page, "/coverage");
    await coverage(page).click();
    await gate.arrived;
    await page.waitForTimeout(80);
    assert.equal(await visibleLoader(page).count(), 0);
    gate.release();
    await page.waitForURL("**/coverage");
    assert.equal(await visibleLoader(page).count(), 0);
    record("fast public navigation skips presentation", { heldForMs: 80 });
    await context.close();
  }
  {
    const { context, page } = await fresh();
    const gate = await hold(page, "/contact");
    // Only this browser fixture marks the old main unavailable; its server children
    // stay intact. The actual Link/RSC pending state is not replaced or fabricated.
    await page.locator("#public-main").evaluate(main => { main.hidden = true; });
    await contact(page).click();
    await gate.arrived;
    await visibleLoader(page).waitFor({ state: "visible" });
    assert.match(await visibleLoader(page).getAttribute("class"), /--full/);
    await page.screenshot({ path: path.join(screenshots, "pending-full-unavailable-main-desktop.png") });
    await page.waitForFunction(() => !!document.querySelector(".ps-navigation-loading--compact"), { timeout: 11000 });
    assert.equal(await pending(page), "true", "large presentation limit does not invent readiness or failure");
    await page.locator("#public-main").evaluate(main => { main.hidden = false; });
    gate.release();
    await page.waitForURL("**/contact");
    assert.equal(await visibleLoader(page).count(), 0);
    record("full artwork requires unavailable-main fixture and bounds to compact while real pending remains", { fixture: "only old main hidden in isolated browser; actual public RSC gated", largePresentationLimitMs: 8000 });
    await context.close();
  }
  {
    const { context, page } = await fresh();
    const gate = await hold(page, "/contact");
    await contact(page).click();
    await gate.arrived;
    await visibleLoader(page).waitFor({ state: "visible" });
    gate.release();
    await page.waitForURL("**/contact");
    assert.equal(await visibleLoader(page).count(), 0, "readiness does not wait for the 1.8-second artwork");
    record("readiness interrupts the sequence", {});
    await context.close();
  }
  {
    const { context, page } = await fresh();
    const first = await hold(page, "/contact");
    const second = await hold(page, "/coverage");
    await contact(page).click();
    await first.arrived;
    await visibleLoader(page).waitFor({ state: "visible" });
    const firstToken = await token(page);
    await coverage(page).click();
    await second.arrived;
    await page.waitForFunction(old => document.getElementById("public-site")?.dataset.publicPendingToken !== old, firstToken);
    const secondToken = await token(page);
    first.release();
    await page.waitForTimeout(200);
    assert.equal(await token(page), secondToken, "old completion cannot release the newest pending owner");
    assert.equal(await pending(page), "true");
    second.release();
    await page.waitForURL("**/coverage");
    assert.equal(await visibleLoader(page).count(), 0);
    record("rapid cross-link cancellation preserves latest token", { firstToken, secondToken });
    await context.close();
  }
  {
    const { context, page } = await fresh();
    const first = await hold(page, "/contact");
    await contact(page).click();
    await first.arrived;
    await visibleLoader(page).waitFor({ state: "visible" });
    await page.locator('.ps-brand[href="/"]').click();
    await page.waitForFunction(() => !document.getElementById("public-site")?.hasAttribute("data-public-pending"));
    assert.equal(await visibleLoader(page).count(), 0);
    first.release();
    await page.waitForTimeout(150);
    assert.equal(new URL(page.url()).pathname, "/");
    record("same-route cancellation releases ownership and stale work stays cancelled", {});
    await context.close();
  }
  {
    const { context, page } = await fresh();
    const gates = [];
    await page.route("**/contact.rsc*", async route => {
      let release;
      const held = new Promise(resolve => { release = resolve; });
      gates.push({ release });
      await held;
      await route.continue().catch(() => {});
    });
    await contact(page).click();
    await visibleLoader(page).waitFor({ state: "visible" });
    await contact(page).click();
    await page.waitForFunction(() => !document.getElementById("public-site")?.hasAttribute("data-public-pending"));
    assert.equal(await visibleLoader(page).count(), 0);
    assert.ok(gates.length === 2 || gates.length === 3, 'two click requests plus at most one production intent prefetch');
    for (const old of gates.slice(0, -1)) old.release();
    await page.waitForTimeout(150);
    assert.equal(await visibleLoader(page).count(), 0);
    gates.at(-1).release();
    await page.waitForURL("**/contact");
    record("overlapping same-Link requests preserve native navigation without ambiguous decoration", { rendererLimitation: "vinext0.0.50 per-Link pending Boolean is cleared by an older same-Link request; repeat click opts out until route commit", requests: gates.length });
    await context.close();
  }
  for (const preferences of [{ reducedMotion: "reduce" }, { saveData: true }]) {
    const { context, page } = await fresh(preferences);
    const gate = await hold(page, "/contact");
    await contact(page).click();
    await gate.arrived;
    await visibleLoader(page).waitFor({ state: "visible" });
    assert.equal(await page.locator(".ps-navigation-loading").getAttribute("data-stage"), "settled");
    assert.equal(await page.locator("[data-loader-parcel]").getAttribute("transform"), "translate(280 276)");
    gate.release();
    await page.waitForURL("**/contact");
    assert.equal(await visibleLoader(page).count(), 0);
    record(preferences.saveData ? "save-data keeps genuine pending with static artwork" : "reduced motion keeps genuine pending with static artwork", {});
    await context.close();
  }
  for (const width of [1440, 390]) {
    const { context, page } = await fresh({ width, height: width === 390 ? 844 : 900, choice: null });
    await page.locator(".ps-cookie-notice").waitFor({ state: "visible" });
    const sizes = await page.locator(".ps-cookie-choice").evaluateAll(buttons => buttons.slice(0, 2).map(button => ({ width: button.getBoundingClientRect().width, height: button.getBoundingClientRect().height })));
    assert.equal(sizes[0].width, sizes[1].width);
    assert.ok(sizes[0].height >= 48 && sizes[1].height >= 48);
    await page.waitForFunction(() => getComputedStyle(document.querySelector(".ps-cookie-notice")).opacity === "1");
    await page.screenshot({ path: path.join(screenshots, `cookie-notice-${width}.png`) });
    await page.locator('.ps-cookie-notice [data-cookie-settings]').click();
    await page.locator(".ps-cookie-settings").waitFor({ state: "visible" });
    assert.equal(await page.locator(".ps-cookie-notice").isVisible(), false);
    await page.locator(".ps-cookie-essential summary").click();
    assert.ok(await page.locator(".ps-cookie-essential").getAttribute("open") !== null);
    await page.waitForFunction(() => getComputedStyle(document.querySelector(".ps-cookie-settings")).opacity === "1");
    await page.screenshot({ path: path.join(screenshots, `cookie-settings-${width}.png`) });
    await page.keyboard.press("Escape");
    assert.equal(await page.locator(".ps-cookie-settings").getAttribute("open"), null);
    const returned = await page.evaluate(() => !!document.activeElement?.hasAttribute("data-cookie-settings"));
    assert.equal(returned, true);
    await page.locator(".ps-cookie-notice").waitFor({ state: "visible" });
    await page.locator(".ps-cookie-notice .ps-cookie-choice").nth(width === 390 ? 1 : 0).click();
    await page.locator(".ps-cookie-notice").waitFor({ state: "detached" });
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("ds.cookie-choice.v1")));
    assert.deepEqual(Object.keys(saved).sort(), ["choice", "expiresAt", "noticeVersion", "schemaVersion"]);
    assert.equal(saved.schemaVersion, 1);
    assert.equal(saved.noticeVersion, "2026-10-02-essential-only");
    assert.equal(saved.choice, width === 390 ? "optional-declined" : "acknowledged");
    assert.ok(saved.expiresAt > Date.now() + 179 * 86400000 && saved.expiresAt <= Date.now() + 180 * 86400000);
    await page.locator('.ps-footer [data-cookie-settings]').click();
    await page.locator(".ps-cookie-settings").waitFor({ state: "visible" });
    assert.match(await page.locator(".ps-cookie-current").innerText(), width === 390 ? /declined/ : /acknowledged/);
    await page.keyboard.press("Escape");
    await page.reload({ waitUntil: "networkidle" });
    assert.equal(await page.locator(".ps-cookie-notice").count(), 0);
    record(`essential choices, preferences, Escape, footer reopen and persisted return at ${width}px`, { sizes, savedChoice: saved.choice, fields: Object.keys(saved) });
    await context.close();
  }
  {
    const { context, page } = await fresh({ width: 390, height: 844, choice: null });
    await page.locator(".ps-cookie-notice").waitFor({ state: "visible" });
    await page.locator(".ps-mobile-menu>summary").click();
    await page.waitForFunction(() => document.getElementById("public-site")?.dataset.publicNavOpen === "true");
    assert.equal(await page.locator(".ps-cookie-notice").isVisible(), false);
    await page.keyboard.press("Escape");
    await page.locator(".ps-cookie-notice").waitFor({ state: "visible" });
    record("compact navigation immediately tucks and then restores unchosen notice", {});
    await context.close();
  }
  {
    const { context, page } = await fresh({ choice: null, blockedStorage: true });
    await page.locator(".ps-cookie-notice").waitFor({ state: "visible" });
    await page.locator(".ps-cookie-notice .ps-cookie-choice").nth(1).click();
    await page.locator(".ps-cookie-notice").waitFor({ state: "detached" });
    // Override the cold-prefetch fixture for the real destination request.
    // Aborting that request would force a full document reload, which correctly
    // resets an in-memory choice and does not exercise client navigation.
    const gate = await hold(page, "/contact");
    await page.evaluate(() => { window.__qaCookieDocument = "original"; });
    await contact(page).click();
    await gate.arrived;
    gate.release();
    await page.waitForFunction(() => document.getElementById("public-site")?.dataset.page === "contact");
    assert.equal(await page.evaluate(() => window.__qaCookieDocument), "original", "the native router retained the document");
    assert.equal(await page.locator(".ps-cookie-notice").count(), 0);
    record("disabled storage falls back to memory across public navigation", { retainedDocument: true });
    await context.close();
  }
  for (const invalid of [ { ...acknowledged, expiresAt: Date.now() - 1000 }, { ...acknowledged, noticeVersion: "old-notice" }, { schemaVersion: 500, choice: "invented" } ]) {
    const { context, page } = await fresh({ choice: invalid });
    await page.locator(".ps-cookie-notice").waitFor({ state: "visible" });
    record("invalid or expired choice is not accepted", { invalid });
    await context.close();
  }
  {
    const { context, page } = await fresh({ choice: null });
    await page.goto(base + "/contact", { waitUntil: "networkidle" });
    await page.locator(".ps-cookie-notice").waitFor({ state: "visible" });
    let formRequests = 0;
    page.on("request", request => { if (new URL(request.url()).pathname.startsWith("/api/")) formRequests++; });
    await page.locator('.ps-contact-form button[type="submit"]').click();
    await page.locator(".form-errors").waitFor({ state: "visible" });
    await page.waitForFunction(() => document.querySelector(".ps-cookie-notice")?.hasAttribute("hidden"));
    assert.equal(formRequests, 0, "native validation sends no business request");
    record("public form feedback takes priority over unchosen cookie notice without submission", { requests: formRequests });
    await context.close();
  }
  {
    const { context, page } = await fresh({ javaScriptEnabled: false });
    assert.equal(await page.locator(".ps-navigation-loading").count(), 0);
    await page.locator('.ps-footer [data-cookie-settings]').click();
    assert.ok(page.url().endsWith("/legal/cookies#cookie-settings"));
    await page.locator("#cookie-settings").waitFor({ state: "visible" });
    assert.match(await page.locator("#cookie-settings").innerText(), /no optional/i);
    record("no JavaScript preserves server content and Cookie settings policy fallback", {});
    await context.close();
  }
  assert.equal(errors.length, 0, JSON.stringify(errors));
  await fs.writeFile(path.join(output, "CONSENT-LOADING-VERIFICATION.json"), JSON.stringify({ base, checkedAtUTC: new Date().toISOString(), scope: "Real rendered vinext public Link/consent lifecycle; no business submissions or private data.", result: "passed", checks: results, pageErrors: errors, screenshots }, null, 2) + "\n");
  console.log(JSON.stringify({ result: "passed", checks: results.length, pageErrors: errors.length }));
} catch (error) {
  await fs.writeFile(path.join(output, "CONSENT-LOADING-VERIFICATION.json"), JSON.stringify({ base, checkedAtUTC: new Date().toISOString(), result: "failed", checks: results, error: String(error), pageErrors: errors }, null, 2) + "\n");
  throw error;
} finally {
  await browser.close();
}
