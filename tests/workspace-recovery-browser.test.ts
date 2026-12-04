import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { chromium } from "@playwright/test";
import { build } from "vite";
import react from "@vitejs/plugin-react";

test("workspace mutation recovery preserves invitation intents and distinguishes load failures", async () => {
  const output = await mkdtemp(join(tmpdir(), "ds-recovery-browser-"));
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined) });
  try {
    await build({ configFile: false, plugins: [react()], define: { "process.env": JSON.stringify({ NODE_ENV: "production" }), "process.env.NODE_ENV": JSON.stringify("production") }, logLevel: "error",
      build: { outDir: output, emptyOutDir: true, lib: { entry: new URL("./fixtures/workspace-recovery.tsx", import.meta.url).pathname, name: "RecoveryFixture", formats: ["iife"] } } });
    const bundle = join(output, (await readdir(output)).find(file => file.endsWith(".js"))!);
    for (const view of ["staff", "external"]) {
      const page = await browser.newPage();
      page.on("pageerror", error => process.stderr.write(error.message + "\n"));
      page.setDefaultTimeout(5000);
      let listRequests = 0;
      const invitations: { requestId: string }[] = [];
      await page.route("https://workspace.test/**", async route => {
        const request = route.request();
        if (!request.url().includes("/api/")) return route.fulfill({ contentType: "text/html", body: '<main id="root"></main>' });
        if (request.method() === "POST") {
          invitations.push(request.postDataJSON());
          if (invitations.length === 1) return route.abort("failed");
          return route.fulfill({ json: { status: "pending", deliveryStatus: "queued" } });
        }
        listRequests++;
        return route.fulfill({ status: listRequests === 2 ? 503 : 200, json: view === "staff" ? { members: [] } : { members: [], grants: [] } });
      });
      await page.goto(`https://workspace.test/?view=${view}`); await page.addScriptTag({ path: bundle });
      const submit = page.getByRole("button", { name: view === "staff" ? "Grant access" : "Send invitation", exact: true });
      await submit.waitFor();
      await page.getByLabel("Email", { exact: true }).fill("person@example.test");
      if (view === "external") await page.getByLabel("Full name").fill("Test Driver");
      await submit.click(); await page.getByRole("alert").waitFor();
      await page.getByLabel("Email", { exact: true }).fill("different@example.test");
      await submit.click(); await page.getByText(/previous invitation may have been saved/).waitFor();
      assert.equal(invitations.length, 1);
      await page.getByLabel("Email", { exact: true }).fill("person@example.test");
      await submit.click(); await page.getByRole("alert").filter({ hasText: /loaded|refreshed/ }).waitFor();
      assert.equal(invitations.length, 2); assert.equal(invitations[0].requestId, invitations[1].requestId);
      assert.equal(await submit.isDisabled(), true);
      assert.ok(await page.getByRole("status").count());
      await page.getByRole("button", { name: view === "staff" ? "Refresh" : "Refresh accounts", exact: true }).click();
      await submit.waitFor();
      await page.waitForFunction(() => !document.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled);
      await page.close();
    }
    const page = await browser.newPage(); let loads = 0; let mutations = 0;
    page.setDefaultTimeout(5000);
    await page.route("https://workspace.test/**", route => {
      if (!route.request().url().includes("/api/")) return route.fulfill({ contentType: "text/html", body: '<main id="root"></main>' });
      if (route.request().method() === "POST") {
        mutations++; return mutations === 1 ? route.abort("failed") : route.fulfill({ json: { id: "saved" } });
      }
      loads++; return route.fulfill({ status: loads === 1 || loads === 4 ? 503 : 200, json: { vacancies: [], applications: [] } });
    });
    await page.goto("https://workspace.test/?view=careers"); await page.addScriptTag({ path: bundle });
    await page.getByRole("alert").waitFor();
    assert.equal(await page.getByText("No vacancies created yet.").count(), 0);
    assert.equal(await page.getByText("No applications yet.").count(), 0);
    await page.getByRole("button", { name: "Retry loading careers data" }).click();
    await page.getByText("No vacancies created yet.").waitFor();
    assert.equal(await page.getByRole("button", { name: "Save vacancy", exact: true }).isDisabled(), false);
    await page.getByLabel("Title", { exact: true }).fill("Experienced driver");
    await page.getByLabel("Location", { exact: true }).fill("Durban");
    await page.getByLabel("Employment type", { exact: true }).fill("Permanent");
    await page.getByLabel("Description", { exact: true }).fill("Drive safely and maintain reliable freight handovers.");
    await page.getByLabel("Requirements", { exact: true }).fill("Valid driving licence.");
    await page.getByRole("button", { name: "Save vacancy", exact: true }).click();
    await page.getByRole("alert").filter({ hasText: /Refresh the list/ }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Retry loading careers data" }).isEnabled(), true);
    await page.getByRole("button", { name: "Retry loading careers data" }).click();
    await page.getByRole("button", { name: "Save vacancy", exact: true }).click();
    await page.getByRole("alert").filter({ hasText: /Your change was saved/ }).waitFor();
    assert.equal(await page.getByLabel("Title", { exact: true }).inputValue(), "");
    assert.equal(await page.getByRole("button", { name: "Save vacancy", exact: true }).isDisabled(), true);
    await page.getByRole("button", { name: "Retry loading careers data" }).click();
    await page.waitForFunction(() => !document.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled);
    assert.equal(mutations, 2);
  } finally { await browser.close(); await rm(output, { recursive: true, force: true }); }
});
