// Browser check for the essential-only cookie notice the approved cookie policy describes.
// Usage: BASE_URL=http://localhost:4174 node tests/cookie-notice-browser.mjs
import { chromium } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:4174";
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE } : {});
let failures = 0;
const check = (ok, label) => { console.log(`${ok ? "ok  " : "FAIL"} ${label}`); if (!ok) failures++; };
const KEY = "ds.cookie-choice.v1";
const DAY = 24 * 60 * 60 * 1000;

for (const [name, viewport] of [["desktop", { width: 1440, height: 900 }], ["phone", { width: 390, height: 844 }]]) {
  for (const choice of ["Accept", "Decline"]) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    await page.goto(base + "/about", { waitUntil: "networkidle" });
    check(await page.locator(".cookie-notice").count() === 0, `${name}: notice waits while the page settles`);
    await page.locator(".cookie-notice").waitFor({ timeout: 8000 });
    const box = await page.locator(".cookie-notice").boundingBox();
    check(box && box.y + box.height <= viewport.height && box.x + box.width <= viewport.width, `${name}: notice sits fully on screen`);
    await page.getByRole("button", { name: choice }).first().click();
    check(await page.locator(".cookie-notice").count() === 0, `${name}: ${choice} closes the notice`);
    const record = await page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? "null"), KEY);
    const days = record ? (record.expiresAt - Date.now()) / DAY : 0;
    check(record?.choice === (choice === "Accept" ? "acknowledged" : "optional-declined") && days > 179.9 && days <= 180,
      `${name}: ${choice} stored for 180 days (${days.toFixed(2)} days)`);
    check(await page.evaluate(() => document.activeElement?.matches("footer [data-cookie-settings]")), `${name}: focus moves to the footer Cookie settings control`);
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(6000);
    check(await page.locator(".cookie-notice").count() === 0, `${name}: notice stays away after reload`);
    const cookies = await context.cookies();
    check(cookies.length === 0, `${name}: no cookies set by browsing (${cookies.map(c => c.name).join(",") || "none"})`);
    await context.close();
  }
}

// Footer control opens the dialog; Escape closes it and returns focus; the choice can be changed.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.goto(base + "/services", { waitUntil: "networkidle" });
  const footerLink = page.locator("footer [data-cookie-settings]");
  await footerLink.focus();
  await page.keyboard.press("Enter");
  check(await page.locator("dialog.cookie-settings[open]").count() === 1, "footer Cookie settings opens the dialog by keyboard");
  check(page.url().endsWith("/services"), "opening settings stays on the page");
  await page.keyboard.press("Escape");
  check(await page.locator("dialog.cookie-settings[open]").count() === 0, "Escape closes the dialog");
  check(await page.evaluate(() => document.activeElement?.matches("footer [data-cookie-settings]")), "focus returns to the footer control");
  await footerLink.click();
  await page.locator("dialog.cookie-settings").getByRole("button", { name: "Decline" }).click();
  await footerLink.click();
  check(await page.locator(".cookie-current").innerText() === "Your current choice: optional cookies declined.", "dialog shows the current choice");
  await context.close();
}

// Expired or wrong-version records do not suppress the notice.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(key => localStorage.setItem(key, JSON.stringify({ schemaVersion: 1, noticeVersion: "2026-10-02-essential-only", choice: "acknowledged", expiresAt: Date.now() - 1000 })), KEY);
  const page = await context.newPage();
  await page.goto(base + "/", { waitUntil: "networkidle" });
  await page.locator(".cookie-notice").waitFor({ timeout: 8000 }).then(() => check(true, "an expired choice shows the notice again"), () => check(false, "an expired choice shows the notice again"));
  await context.close();
}

// Without JavaScript, the footer link leads to the Cookie settings section of the policy.
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(base + "/contact");
  await page.locator("footer [data-cookie-settings]").click();
  await page.waitForLoadState();
  check(page.url().endsWith("/legal/cookies#cookie-settings") && await page.locator("#cookie-settings h2").innerText() === "Cookie settings", "no-JS: footer link opens the policy's Cookie settings");
  await context.close();
}

await browser.close();
if (failures) { console.error(`${failures} cookie check(s) failed`); process.exit(1); }
