import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { chromium } from "@playwright/test";
import { build } from "vite";
import react from "@vitejs/plugin-react";
import { projectClientHandoverDocuments } from "../lib/operations/client-workflow";

const documents = [
  { id: "doc-clean", original_filename: "Carrier release.pdf", status: "verified", scan_status: "clean", verified_at: "2026-10-05T09:00:00Z", organization_id: "operator" },
  { id: "doc-rejected", original_filename: "Rejected invoice.pdf", status: "rejected", scan_status: "rejected", verified_at: null, organization_id: "operator" },
];
const job = { id: "job-import", job_number: "DS-2041", client_name: "Example Imports", customer_reference: "ORDER-104", service_type: "containerised", direction: "import", status: "dispatched", cargo_summary: "Two import containers with warehouse delivery", container_reference: "EXAMPLE123456", handling_requirements: [], primary_owner_membership_id: "member-demo", backup_owner_membership_id: "member-backup", version: 3,
  operations_movements: ["planned", "dispatched"].map((status, index) => ({ id: `movement-${index + 1}`, sequence_number: index + 1, status, version: 2, service_type: "containerised", direction: "import", handling_requirements: [], operations_stops: [ { id: `pickup-${index}`, sequence_number: 1, stop_type: "pickup", name: "Example terminal", address_text: "Example terminal road", progress_status: index ? "completed" : "pending", progress_report_id: index ? "report-reviewed" : null, exception_reason: null }, { id: `delivery-${index}`, sequence_number: 2, stop_type: "delivery", name: "Example warehouse", address_text: "Example warehouse road", progress_status: "pending", progress_report_id: null, exception_reason: null } ] })) };

test("selected movement drives readiness and progress; client handover names only eligible files and confirms audience", async () => {
  const output = await mkdtemp(join(tmpdir(), "ds-job-browser-"));
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined) });
  try {
    await build({ configFile: false, plugins: [react()], define: { "process.env.NODE_ENV": JSON.stringify("production") }, logLevel: "error", resolve: { alias: Object.fromEntries(["next/link", "next/image", "next/navigation"].map(name => [name, new URL("./fixtures/workspace-next.tsx", import.meta.url).pathname])) }, build: { outDir: output, emptyOutDir: true, lib: { entry: new URL("./fixtures/workspace-job.tsx", import.meta.url).pathname, name: "JobFixture", formats: ["iife"] } } });
    const files = await readdir(output);
    const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
    await page.route("https://workspace.test/**", async route => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("dynamic-solvents-logo.png")) return route.fulfill({ contentType: "image/png", body: await readFile(new URL("../public/dynamic-solvents-logo.png", import.meta.url)) });
      if (path === "/api/operations/jobs/job-import") return route.fulfill({ json: { job, members: [{ id: "member-demo", display_name: "Demo Operator", role: "administrator" }, { id: "member-backup", display_name: "Backup Operator", role: "operations_staff" }], readinessFacts: [{ id: "fact-other-movement", movement_id: "movement-2", code: "carrier_release", source_document_id: "doc-clean", source_fact_id: null, review_note: "Reviewed carrier release", evidence_current: true, verified_at: "2026-10-05T09:00:00Z" }], documents } });
      if (path === "/api/operations/client") return route.fulfill({ json: { clients: [{ id: "client-demo", display_name: "Example Imports" }], requests: [], jobs: [{ ...job, client_organization_id: "client-demo" }], documents: projectClientHandoverDocuments(documents.map(source_documents => ({ organization_id: "operator", job_id: job.id, source_documents })), "operator", [job.id]), members: [{ id: "client-member", client_organization_id: "client-demo", display_name: "Example Client", role: "client", access_status: "active" }], shares: [], invitations: [], totals: { clients: 1, requests: 0, jobs: 1, documents: 1, members: 1, shares: 0, invitations: 0 } } });
      if (path === "/api/operations/execution") return route.fulfill({ json: { access: [], reports: [], absences: [] } });
      if (path === "/api/operations/documents") return route.fulfill({ json: { documents } });
      if (path === "/api/operations/charges") return route.fulfill({ json: { charges: [] } });
      return route.fulfill({ contentType: "text/html", body: '<main id="root"></main>' });
    });
    await page.goto("https://workspace.test/operations/jobs/job-import?returnTo=%2Foperations%3Fstatus%3Ddispatched");
    await page.addStyleTag({ content: (await Promise.all(files.filter(file => file.endsWith(".css")).sort().map(file => readFile(join(output, file), "utf8")))).join("\n") });
    await page.addScriptTag({ path: join(output, files.find(file => file.endsWith(".js"))!) });
    await page.getByRole("heading", { name: "Review movement readiness", exact: true }).waitFor();
    assert.equal(await page.getByRole("link", { name: "Back to jobs" }).getAttribute("href"), "/operations?status=dispatched");
    assert.equal(await page.getByRole("button", { name: "Confirm readiness", exact: true }).isDisabled(), true);
    assert.equal(await page.getByRole("list", { name: "Required readiness evidence" }).getByText("Evidence needed", { exact: true }).count(), 4, "another movement's evidence must not satisfy the selected movement");
    const shareForm = page.locator("form").filter({ has: page.getByRole("heading", { name: "Share a verified file", exact: true }) });
    await shareForm.locator("select").selectOption("doc-clean");
    assert.equal(await shareForm.locator("option").filter({ hasText: "Rejected invoice.pdf" }).count(), 0);
    assert.equal(await shareForm.getByRole("button", { name: "Confirm document share" }).isDisabled(), true);
    await shareForm.getByRole("checkbox", { name: "I confirm this file and client audience." }).check();
    assert.equal(await shareForm.getByRole("button", { name: "Confirm document share" }).isEnabled(), true);
    await shareForm.getByLabel("Client file name").fill("Approved release for client.pdf");
    assert.equal(await shareForm.getByRole("button", { name: "Confirm document share" }).isDisabled(), true, "changing client file name invalidates prior audience confirmation");
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => window.scrollTo(0,0));
    await page.screenshot({ path: "/tmp/dynamic-solvents-job-redesign.png", fullPage: true });
    await page.getByRole("button", { name: /Movement 2/ }).click();
    await page.getByRole("heading", { name: "Review movement progress", exact: true }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Review completion", exact: true }).isVisible(), true);
    assert.equal(await page.getByText("Staff-reviewed proof linked", { exact: true }).isVisible(), true);
    assert.equal(await page.getByRole("button", { name: "Confirm readiness", exact: true }).count(), 0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0,0));
    await page.screenshot({ path: "/tmp/dynamic-solvents-job-mobile.png", fullPage: true });
    const overflow = await page.evaluate(() => [...document.querySelectorAll("body *")].filter(element => element.getBoundingClientRect().right > innerWidth + 1).map(element => ({ tag: element.tagName, type: element.getAttribute("type"), name: element.getAttribute("name"), class: element.className, right: element.getBoundingClientRect().right, text: element.textContent?.slice(0,60) })).slice(-18));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "job page must fit mobile viewport: " + JSON.stringify(overflow));
  } finally { await browser.close(); await rm(output, { recursive: true, force: true }); }
});
