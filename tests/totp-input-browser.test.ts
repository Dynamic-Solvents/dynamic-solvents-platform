import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { chromium } from "@playwright/test";
import { build } from "vite";
import react from "@vitejs/plugin-react";

test("six MFA slots auto-submit once, clear errors and allow another factor with a pasted code", async () => {
  const output = await mkdtemp(join(tmpdir(), "ds-otp-browser-"));
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined) });
  try {
    await build({ configFile: false, plugins: [react()], define: { "process.env.NODE_ENV": JSON.stringify("production") }, logLevel: "error",
      build: { outDir: output, emptyOutDir: true, lib: { entry: new URL("./fixtures/totp-form.tsx", import.meta.url).pathname, name: "OtpFixture", formats: ["iife"] } } });
    const files = await readdir(output);
    const page = await browser.newPage();
    await page.setContent('<main id="root"></main>');
    await page.addStyleTag({ content: (await Promise.all(files.filter(file => file.endsWith(".css")).sort().map(file => readFile(join(output, file), "utf8")))).join("\n") });
    await page.addScriptTag({ path: join(output, files.find(file => file.endsWith(".js"))!) });
    const input = page.getByLabel("Six digit code", { exact: true });
    await input.fill("01234");
    await input.press("Backspace");
    assert.equal((await input.inputValue()).length, 4);
    assert.equal((await input.inputValue()).startsWith("0"), true);
    assert.deepEqual(await page.evaluate(() => (window as unknown as { otpAttempts: unknown }).otpAttempts), []);
    await input.fill("012345"); // Native input change also exercises autofill's single value update.
    await page.getByRole("alert").waitFor();
    assert.equal(await input.inputValue(), "");
    assert.equal(await input.evaluate(element => element === document.activeElement), true);
    assert.deepEqual(await page.evaluate(() => (window as unknown as { otpAttempts: unknown }).otpAttempts), [{ factorId: "first", code: "012345" }]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    const slotsBox = await page.locator('[aria-hidden="true"]').boundingBox();
    assert.ok(slotsBox && slotsBox.x + slotsBox.width <= 390);
    assert.equal(await page.locator('[aria-hidden="true"] > span').first().evaluate(element => getComputedStyle(element).transitionDuration), "0s");
    const visibleSlots = await page.locator('[aria-hidden="true"] > span').count();
    assert.equal(visibleSlots, 6);
    await page.getByLabel("Authenticator", { exact: true }).selectOption("second");
    await input.evaluate(element => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", "012 346");
      element.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }));
    });
    await page.locator('body[data-verified="true"]').waitFor();
    assert.deepEqual(await page.evaluate(() => (window as unknown as { otpAttempts: unknown }).otpAttempts), [
      { factorId: "first", code: "012345" }, { factorId: "second", code: "012346" },
    ]);
  } finally { await browser.close(); await rm(output, { recursive: true, force: true }); }
});
