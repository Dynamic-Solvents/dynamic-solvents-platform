import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { chromium, type Page } from "@playwright/test";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const clientId = "11111111-1111-4111-8111-111111111111";
const jobId = "22222222-2222-4222-8222-222222222222";
const documentId = "33333333-3333-4333-8333-333333333333";
const otherClientId = "44444444-4444-4444-8444-444444444444";

// Diagnostics for the 390 px no-horizontal-scroll requirement (planning/PLAN.md §4): names the elements wider than the viewport.
async function horizontalOverflow(page: Page) {
  return JSON.stringify(await page.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, innerWidth,
    elements: [...document.querySelectorAll("body *")].filter(element => element.getBoundingClientRect().right > innerWidth + 0.5).map(element => ({
      tag: element.tagName, className: String((element as HTMLElement).className ?? ""), right: Math.round(element.getBoundingClientRect().right),
      width: Math.round(element.getBoundingClientRect().width), text: (element.textContent ?? "").trim().slice(0, 60) })).slice(-12) })));
}

test("client requests and handovers confirm durable receipts, retain frozen retries and respect client scope", async () => {
  const output = await mkdtemp(join(tmpdir(), "ds-client-workflow-browser-"));
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined) });
  try {
    await build({ configFile: false, plugins: [{ name: "isolated-settings-action", enforce: "pre", resolveId(source, importer) {
      if (source.endsWith("/app/settings/actions.ts") || source === "./actions" && importer?.endsWith("/app/settings/SettingsPanel.tsx")) return new URL("./fixtures/settings-actions.ts", import.meta.url).pathname;
    } }, react()], define: { "process.env.NODE_ENV": JSON.stringify("production") }, logLevel: "error",
      resolve: { alias: Object.fromEntries(["next/navigation", "next/link"].map(name => [name, new URL("./fixtures/workspace-next.tsx", import.meta.url).pathname])) },
      build: { outDir: output, emptyOutDir: true, lib: { entry: new URL("./fixtures/client-workflow.tsx", import.meta.url).pathname, name: "ClientWorkflowFixture", formats: ["iife"] } } });
    const files = await readdir(output);
    const script = join(output, files.find(file => file.endsWith(".js"))!);
    const css = await readFile(join(output, files.find(file => file.endsWith(".css"))!), "utf8");
    async function mount(page: Page, query = "") {
      await page.goto("https://workspace.test/" + query);
      await page.addStyleTag({ content: css });
      await page.addScriptTag({ path: script });
    }
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(5000);
    const requestAttempts: { key: string | undefined; body: string | null }[] = [];
    await page.route("https://workspace.test/**", route => {
      const request = route.request();
      if (request.method() !== "POST") return route.fulfill({ contentType: "text/html", body: '<main id="root"></main>' });
      requestAttempts.push({ key: request.headers()["idempotency-key"], body: request.postData() });
      if (requestAttempts.length === 1) return route.abort("failed");
      if (requestAttempts.length === 2) return route.fulfill({ json: {} });
      if (requestAttempts.length === 4) return route.fulfill({ status: 422, json: { error: "Transport details need more information." } });
      return route.fulfill({ json: { request: { id: documentId, reference: "PO-123", status: "submitted" }, replayed: requestAttempts.length === 3 } });
    });
    await mount(page);
    await page.getByLabel("Your reference").fill("  PO-123  ");
    await page.getByLabel("Transport details").fill("  Transport the reviewed cargo from pickup to delivery.  ");
    await page.getByRole("button", { name: "Submit for review" }).click();
    await page.getByRole("alert").filter({ hasText: "connection failed" }).waitFor();
    assert.equal(await page.getByLabel("Your reference").getAttribute("readonly"), "");
    const storageKey = "dynamic-solvents-client-request:fixture-client-user:" + clientId;
    assert.ok(await page.evaluate(key => sessionStorage.getItem(key), storageKey));
    assert.deepEqual(JSON.parse(requestAttempts[0].body!), { reference: "PO-123", details: "Transport the reviewed cargo from pickup to delivery." });
    await mount(page, "?client=" + otherClientId);
    assert.equal(await page.getByLabel("Your reference").inputValue(), "", "another client tenant must not hydrate the prior frozen request");
    await mount(page, "?client=" + clientId);
    await page.getByRole("alert").filter({ hasText: "earlier submission needs confirmation" }).waitFor();
    assert.equal(await page.getByLabel("Your reference").inputValue(), "PO-123");
    await page.getByRole("button", { name: "Retry this request" }).click();
    await page.getByRole("alert").filter({ hasText: "connection failed" }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Start another request" }).count(), 0, "ambiguous 2xx must not clear the frozen attempt");
    await page.getByRole("button", { name: "Retry this request" }).click();
    await page.getByText("Request submitted for operations review.").waitFor();
    assert.deepEqual(requestAttempts[1], requestAttempts[0]);
    assert.deepEqual(requestAttempts[2], requestAttempts[0]);
    assert.equal(await page.evaluate(key => sessionStorage.getItem(key), storageKey), null);
    await page.getByRole("button", { name: "Start another request" }).click();
    await page.getByLabel("Your reference").fill("PO-124");
    await page.getByLabel("Transport details").fill("Further reviewed transport details.");
    await page.getByRole("button", { name: "Submit for review" }).click();
    await page.getByRole("alert").filter({ hasText: "need more information" }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Submit for review" }).isDisabled(), true);
    assert.equal(await page.evaluate(key => sessionStorage.getItem(key), storageKey), null);
    await page.getByRole("button", { name: "Edit request" }).click();
    await page.getByLabel("Transport details").fill("Amended cargo, pickup and delivery requirements.");
    await page.getByRole("button", { name: "Submit for review" }).click();
    await page.getByText("Request submitted for operations review.").waitFor();
    assert.notEqual(requestAttempts[3].key, requestAttempts[2].key);
    assert.notEqual(requestAttempts[4].key, requestAttempts[3].key, "only explicit editing after known rejection creates a new key");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, await horizontalOverflow(page));
    await page.close();

    const handover = await browser.newPage({ viewport: { width: 390, height: 844 } });
    handover.setDefaultTimeout(5000);
    let loads = 0;
    const shares: { key: string | undefined; body: string | null }[] = [];
    await handover.route("https://workspace.test/**", route => {
      const request = route.request();
      if (!request.url().includes("/api/")) return route.fulfill({ contentType: "text/html", body: '<main id="root"></main>' });
      if (request.method() === "POST") {
        shares.push({ key: request.headers()["idempotency-key"], body: request.postData() });
        if (shares.length === 1) return route.abort("failed");
        if (shares.length === 2) return route.fulfill({ json: {} });
        return route.fulfill({ json: { id: documentId, replayed: true } });
      }
      loads++;
      if (loads === 2) return route.fulfill({ status: 503, json: { error: "Client data unavailable." } });
      return route.fulfill({ json: {
        clients: [{ id: clientId, display_name: "Reviewed Client" }], requests: [], jobs: [{ id: jobId, job_number: "DS-2041", client_name: "Reviewed Client", status: "planned", client_organization_id: clientId }],
        documents: [{ id: documentId, job_id: jobId, original_filename: "verified-release.pdf", verified_at: "2026-10-06T12:00:00Z" }],
        members: ["active", "pending_setup", "unavailable"].map((access_status, index) => ({ id: String(index), client_organization_id: clientId, display_name: "Member " + index, role: "viewer", access_status })),
        shares: [], invitations: [], totals: { clients: 1, requests: 0, jobs: 1, members: 3, shares: 0, invitations: 0, documents: 1 },
      } });
    });
    await mount(handover, "?view=handover");
    await handover.getByText(/1 member with portal access shown/).waitFor();
    assert.ok(await handover.getByText(/1 awaiting account setup/).count());
    await handover.getByLabel("Job-linked document").selectOption(documentId);
    await handover.getByLabel("I confirm this file and client audience.").check();
    await handover.getByLabel("Client file name").fill("Approved client release.pdf");
    assert.equal(await handover.getByRole("button", { name: "Confirm document share" }).isDisabled(), true, "changing the file label requires renewed audience confirmation");
    await handover.getByLabel("I confirm this file and client audience.").check();
    await handover.getByRole("button", { name: "Confirm document share" }).click();
    await handover.getByRole("alert").filter({ hasText: "connection failed" }).waitFor();
    assert.equal(await handover.getByLabel("Client file name").isDisabled(), true);
    await handover.getByRole("button", { name: "Retry the same action" }).click();
    await handover.getByRole("alert").filter({ hasText: "connection failed" }).waitFor();
    await handover.getByRole("button", { name: "Retry the same action" }).click();
    await handover.getByRole("status").filter({ hasText: "Document shared" }).waitFor();
    await handover.getByRole("alert").filter({ hasText: "Client data unavailable" }).waitFor();
    assert.equal(await handover.getByRole("button", { name: "Retry the same action" }).count(), 0, "refresh failure must not turn a confirmed save into an unknown attempt");
    assert.deepEqual(shares[1], shares[0]); assert.deepEqual(shares[2], shares[0]);
    await handover.getByRole("button", { name: "Retry loading", exact: true }).click();
    await handover.waitForFunction(() => [...document.querySelectorAll("label")].find(label => label.textContent?.startsWith("Client file name"))?.querySelector("input")?.disabled === false);
    assert.equal(await handover.getByLabel("Client file name").isEnabled(), true);
    assert.equal(await handover.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, await horizontalOverflow(handover));
    await handover.close();

    const settings = await browser.newPage({ viewport: { width: 390, height: 844 } });
    settings.setDefaultTimeout(5000);
    let saves = 0;
    await settings.route("https://workspace.test/**", route => {
      if (!route.request().url().includes("/fixture-profile")) return route.fulfill({ contentType: "text/html", body: '<main id="root"></main>' });
      saves++;
      return saves === 1 ? route.abort("failed") : route.fulfill({ json: { saved: true, message: "Profile saved." } });
    });
    await mount(settings, "?view=settings&next=" + encodeURIComponent("/operations/jobs/" + jobId));
    assert.equal(await settings.getByRole("link", { name: "Back to your workspace" }).getAttribute("href"), "/operations/jobs/" + jobId);
    await settings.getByLabel("Full name").fill("  Changed Name  ");
    const phone = settings.getByLabel(/Mobile phone/);
    await phone.fill("+27821234567");
    assert.equal(await phone.evaluate(element => (element as HTMLInputElement).checkValidity()), true, "native pattern must accept + and country code");
    await phone.fill("27821234567");
    assert.equal(await phone.evaluate(element => (element as HTMLInputElement).checkValidity()), false);
    await phone.fill("+27821234567");
    await settings.getByRole("link", { name: "Preferences", exact: true }).click();
    await settings.getByRole("dialog", { name: "Leave without saving?" }).waitFor();
    await settings.getByRole("button", { name: "Keep editing" }).click();
    await settings.getByRole("button", { name: "Save profile" }).click();
    await settings.getByRole("alert").filter({ hasText: "connection failed" }).waitFor();
    assert.equal(await settings.getByLabel("Full name").inputValue(), "  Changed Name  ");
    assert.equal(await phone.inputValue(), "+27821234567");
    assert.equal(await settings.getByRole("button", { name: "Save profile" }).isEnabled(), true);
    await settings.getByRole("button", { name: "Save profile" }).click();
    await settings.getByRole("status").filter({ hasText: "Profile saved." }).waitFor();
    assert.equal(await settings.getByLabel("Full name").inputValue(), "Changed Name");
    assert.equal(await settings.getByRole("button", { name: "Save profile" }).isDisabled(), true);
    const preferenceKey = "dynamic-solvents-sidebar-hidden:fixture-settings-user";
    await mount(settings, "?view=settings&section=preferences");
    assert.equal(await settings.evaluate(key => localStorage.getItem(key), preferenceKey), null);
    await settings.getByLabel("Collapsed — show icons").check();
    await settings.getByRole("status").filter({ hasText: "Navigation preference saved" }).waitFor();
    assert.equal(await settings.evaluate(key => localStorage.getItem(key), preferenceKey), "true");
    await mount(settings, "?view=settings&section=preferences");
    assert.equal(await settings.getByLabel("Collapsed — show icons").isChecked(), true);
    assert.equal(await settings.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, await horizontalOverflow(settings));
    await settings.close();
  } finally { await browser.close(); await rm(output, { recursive: true, force: true }); }
});
