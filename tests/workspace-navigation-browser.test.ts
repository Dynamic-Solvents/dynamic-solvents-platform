import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { chromium } from "@playwright/test";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const key = "dynamic-solvents-sidebar-hidden:fixture-user";
test("navigation previews without moving work, pins only on demand, and supports keyboard and mobile reduced motion", async () => {
  const output = await mkdtemp(join(tmpdir(), "ds-workspace-browser-"));
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined) });
  try {
    await build({ configFile: false, plugins: [react()], define: { "process.env.NODE_ENV": JSON.stringify("production") }, logLevel: "error",
      resolve: { alias: Object.fromEntries(["next/link", "next/image", "next/navigation"].map(name => [name, new URL("./fixtures/workspace-next.tsx", import.meta.url).pathname])) },
      build: { outDir: output, emptyOutDir: true, lib: { entry: new URL("./fixtures/workspace.tsx", import.meta.url).pathname, name: "WorkspaceFixture", formats: ["iife"] } } });
    const files = await readdir(output);
    const postAttempts: { key: string | undefined; body: string | null }[] = [];
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    await page.route("https://workspace.test/**", async route => {
      if (route.request().url().endsWith("/dynamic-solvents-logo.png")) return route.fulfill({ contentType: "image/png", body: await readFile(new URL("../public/dynamic-solvents-logo.png", import.meta.url)) });
      if (route.request().url().includes("/api/operations/jobs") && route.request().method() === "POST") {
        postAttempts.push({ key: route.request().headers()["idempotency-key"], body: route.request().postData() });
        if (postAttempts.length === 1 || postAttempts.length === 3) return route.abort("failed");
        return route.fulfill({ status: 200, json: { job: { id: "created-job" }, replayed: true } });
      }
      if (route.request().url().includes("/api/operations/jobs")) return route.fulfill({ json: { jobs: [
        { id: "job-import", job_number: "DS-2041", client_name: "Example Imports", service_type: "containerised", direction: "import", status: "planned", primary_owner_membership_id: "member-demo", backup_owner_membership_id: "", operations_movements: [{ id: "movement-import", sequence_number: 1, status: "planned", version: 1, operations_stops: [] }] },
        { id: "job-export", job_number: "DS-2042", client_name: "Example Exports", service_type: "reefer", direction: "export", status: "ready", primary_owner_membership_id: "member-demo", backup_owner_membership_id: "", operations_movements: [{ id: "movement-export", sequence_number: 1, status: "ready", version: 1, operations_stops: [] }] },
      ], members: [{ id: "member-demo", display_name: "Demo Operator", role: "administrator" }, { id: "member-backup", display_name: "Backup Operator", role: "operations_staff" }], total: 2, page: 1, pageSize: 25 } });
      return route.fulfill({ contentType: "text/html", body: '<main id="root"></main>' });
    });
    await page.goto("https://workspace.test/operations");
    await page.addStyleTag({ content: await readFile(join(output, files.find(file => file.endsWith(".css"))!), "utf8") });
    await page.addScriptTag({ path: join(output, files.find(file => file.endsWith(".js"))!) });
    await page.getByText("DS-2041", { exact: true }).waitFor();
    const sidebar = page.locator("[data-workspace] > aside");
    const main = page.locator("[data-workspace] > div").first();
    assert.equal(Math.round((await sidebar.boundingBox())!.width), 224);
    await page.getByRole("button", { name: "Hide navigation", exact: true }).click();
    await page.mouse.move(800, 200);
    await page.waitForFunction(() => Math.round(document.querySelector("[data-workspace] > aside")!.getBoundingClientRect().width) === 64);
    await page.waitForFunction(() => document.querySelector("[data-workspace] > div")!.getBoundingClientRect().x === 64);
    const collapsedMainX = (await main.boundingBox())!.x;
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), "true");
    await sidebar.hover();
    await page.waitForFunction(() => Math.round(document.querySelector("[data-workspace] > aside")!.getBoundingClientRect().width) === 224);
    assert.equal((await main.boundingBox())!.x, collapsedMainX, "hover preview must overlay without shifting queue");
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), "true", "hover must not persist");
    await sidebar.getByRole("link", { name: "Administration", exact: true }).click();
    await page.mouse.move(800, 200);
    await page.waitForFunction(() => Math.round(document.querySelector("[data-workspace] > aside")!.getBoundingClientRect().width) === 64);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), "true", "clicking links must not pin");
    await page.getByRole("button", { name: "Reveal navigation permanently", exact: true }).focus();
    await page.keyboard.press("Tab");
    await page.waitForFunction(() => Math.round(document.querySelector("[data-workspace] > aside")!.getBoundingClientRect().width) === 224);
    assert.equal((await main.boundingBox())!.x, collapsedMainX);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), "true", "keyboard reveal must not persist");
    await page.getByRole("heading", { name: "Work queue", exact: true }).evaluate(element => { element.setAttribute("tabindex", "-1"); (element as HTMLElement).focus(); });
    await page.waitForFunction(() => Math.round(document.querySelector("[data-workspace] > aside")!.getBoundingClientRect().width) === 64);
    await sidebar.hover();
    await page.getByRole("button", { name: "Reveal navigation permanently", exact: true }).click();
    await page.mouse.move(800, 200);
    await page.waitForFunction(() => Math.round(document.querySelector("[data-workspace] > aside")!.getBoundingClientRect().width) === 224);
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), "false");
    await page.waitForFunction(() => document.querySelector("[data-workspace] > div")!.getBoundingClientRect().x === 224);
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: "/tmp/dynamic-solvents-workspace-redesign.png", fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(await sidebar.isVisible(), false);
    await page.getByRole("button", { name: "Open navigation", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Navigation", exact: true });
    await dialog.waitFor();
    assert.equal(await dialog.evaluate(element => getComputedStyle(element).transitionDuration), "0s");
    assert.equal(await page.getByRole("button", { name: "Close navigation", exact: true }).evaluate(element => element === document.activeElement), true);
    await page.keyboard.press("Shift+Tab");
    assert.equal(await dialog.getByRole("button", { name: "Sign out", exact: true }).evaluate(element => element === document.activeElement), true);
    await page.keyboard.press("Tab");
    assert.equal(await page.getByRole("button", { name: "Close navigation", exact: true }).evaluate(element => element === document.activeElement), true);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Open navigation");
    assert.equal(await page.evaluate(key => localStorage.getItem(key), key), "false", "mobile drawer must not alter permanent desktop preference");
    assert.equal(await page.evaluate(() => document.body.style.overflow), "");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), true, "mobile page must not overflow horizontally");
    await page.screenshot({ path: "/tmp/dynamic-solvents-workspace-mobile.png", fullPage: true });
    await page.setViewportSize({ width: 1440, height: 960 });
    await page.getByRole("button", { name: "New shipment", exact: true }).click();
    await page.getByLabel("Client name", { exact: true }).fill("Lost response client");
    await page.getByLabel("Cargo summary", { exact: true }).fill("One container with reviewed cargo");
    await page.locator('select[name="primaryOwnerId"]').selectOption("member-demo");
    await page.locator('select[name="backupOwnerId"]').selectOption("member-backup");
    for (const [label, value] of [["Pickup name", "Example terminal"], ["Pickup address", "Example terminal road"], ["Delivery name", "Example warehouse"], ["Delivery address", "Example warehouse road"]]) await page.getByLabel(label, { exact: true }).fill(value);
    await page.getByRole("button", { name: "Create job", exact: true }).click();
    await page.getByRole("alert").filter({ hasText: "The connection failed" }).waitFor();
    assert.equal(postAttempts.length, 1);
    assert.match(postAttempts[0].key ?? "", /^[0-9a-f-]{36}$/i);
    await sidebar.getByRole("link", { name: "Administration", exact: true }).click();
    const leaveDialog = page.getByRole("dialog", { name: "Confirm the previous action first", exact: true });
    await leaveDialog.waitFor();
    await page.getByRole("button", { name: "Stay and confirm", exact: true }).click();
    await leaveDialog.waitFor({ state: "hidden" });
    assert.equal(await page.getByLabel("Client name", { exact: true }).inputValue(), "Lost response client");
    await page.getByRole("button", { name: "Create job", exact: true }).click();
    await page.waitForFunction(() => (window as unknown as { fixtureNavigation: string }).fixtureNavigation?.startsWith("/operations/jobs/created-job"));
    assert.equal(postAttempts.length, 2);
    assert.deepEqual(postAttempts[1], postAttempts[0], "lost response retry preserves the exact submission UUID and body");
    await sidebar.getByRole("link", { name: "Administration", exact: true }).click();
    assert.equal(await leaveDialog.isVisible(), false, "resolved submission does not block navigation");
    await page.getByRole("button", { name: "New shipment", exact: true }).click();
    await page.getByRole("button", { name: "Create job", exact: true }).click();
    await page.getByRole("alert").filter({ hasText: "The connection failed" }).waitFor();
    assert.equal(postAttempts.length, 3);
    assert.notEqual(postAttempts[2].key, postAttempts[0].key, "new successful intent receives its own key");
    await sidebar.getByRole("link", { name: "Administration", exact: true }).click();
    await leaveDialog.waitFor();
    await page.getByRole("button", { name: "Leave this page", exact: true }).click();
    await leaveDialog.waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => (window as unknown as { fixtureNavigation: string }).fixtureNavigation), "/operations/administration");
    await sidebar.getByRole("link", { name: "Settings", exact: true }).click();
    assert.equal(await leaveDialog.isVisible(), false, "explicit departure clears unresolved retry details");
  } finally { await browser.close(); await rm(output, { recursive: true, force: true }); }
});
