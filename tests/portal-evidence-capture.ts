// Captures docs/design/tideline/evidence/portal/*.png from synthetic data. Run: node --import tsx tests/portal-evidence-capture.ts
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Page } from "@playwright/test";
import { build } from "vite";
import react from "@vitejs/plugin-react";

const out = new URL("../docs/design/tideline/evidence/portal/", import.meta.url).pathname;
const at = (hours: number) => new Date(Date.UTC(2026, 11, 4, 6 + hours)).toISOString();
const clients = ["Harbour Foods", "Karoo Minerals", "Atlantic Wines", "Cape Polymers", "Table Bay Textiles", "Swartland Grain", "Boland Fruit", "Overberg Paper", "Namaqua Salt", "Garden Route Timber", "Langeberg Canning", "West Coast Fisheries"];
const statuses = ["ready", "planned", "dispatched", "accepted", "partially_completed", "draft", "completed", "ready", "closed", "planned", "cancelled", "dispatched"];
const jobs = clients.map((client, i) => ({ id: `job-${i}`, job_number: `DS-${2061 - i}`, client_name: client, customer_reference: i % 3 === 0 ? `PO-${4410 + i}` : null,
  service_type: i % 4 === 1 ? "reefer" : i % 4 === 2 ? "bulk" : "containerised", direction: i % 2 ? "export" : "import", status: statuses[i],
  primary_owner_membership_id: i % 3 ? "m-1" : "m-2", updated_at: at(30 - i * 2), operations_movements: [{ status: statuses[i] === "ready" ? "ready" : "planned" }] }));
const members = [{ id: "m-1", display_name: "Demo Coordinator", role: "coordinator" }, { id: "m-2", display_name: "Backup Coordinator", role: "coordinator" }];
const board = [
  ["booking", "Booking request BR-118", "Harbour Foods · 2 × 40ft reefer, Cape Town → Johannesburg", "Confirm the booking and create a job", 3],
  ["readiness", "DS-2061 · movement 1", "Harbour Foods · import · CTCT", "Carrier release missing before dispatch", 3],
  ["evidence", "Delivery proof · DS-2059", "Atlantic Wines · driver report", "Review the signed delivery note", 2],
  ["source", "Terminal report 04 Dec", "TPT stack dates · 14 rows", "Match 3 unmatched containers", 2],
  ["outsourcing", "Proposal OP-31", "Karoo Minerals · bulk side-tipper", "Awaiting Director approval", 2],
  ["readiness", "DS-2057 · movement 2", "Table Bay Textiles · export", "VGM cut-off today 16:00", 2],
  ["evidence", "Pickup photo · DS-2055", "Boland Fruit · driver report", "Check the seal number", 1],
  ["booking", "Booking request BR-121", "Namaqua Salt · general road", "Ask for the delivery window", 1],
  ["readiness", "DS-2052 · movement 1", "Langeberg Canning · import", "Customs clearance pending", 1],
].map(([kind, title, subtitle, action, priority], i) => ({ key: `k-${i}`, kind, title, subtitle, action, priority, status: priority === 3 ? "blocked" : "pending", owner_id: null, backup_id: null,
  owner_name: i % 3 ? "Demo Coordinator" : null, backup_name: i % 2 ? "Backup Coordinator" : null, href: `/operations/jobs/job-${i}`, at: at(28 - i), due_at: i === 5 ? at(10) : null, needs_action: true, missing: kind === "readiness" ? ["carrier_release"] : [] }));

async function shoot(page: Page, name: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => document.querySelectorAll("[data-reveal]").forEach(element => element.classList.add("is-revealed")));
  await page.waitForTimeout(450);
  await page.screenshot({ path: join(out, name), fullPage: true });
}

const output = await mkdtemp(join(tmpdir(), "ds-portal-evidence-"));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined) });
try {
  await mkdir(out, { recursive: true });
  await build({ configFile: false, publicDir: false, plugins: [react()], define: { "process.env.NODE_ENV": JSON.stringify("production") }, logLevel: "error",
    resolve: { alias: Object.fromEntries(["next/link", "next/image", "next/navigation"].map(name => [name, new URL("./fixtures/portal-evidence-next.tsx", import.meta.url).pathname])) },
    build: { outDir: output, emptyOutDir: true, lib: { entry: new URL("./fixtures/portal-evidence.tsx", import.meta.url).pathname, name: "PortalEvidence", formats: ["iife"] } } });
  const files = await readdir(output);
  const css = await readFile(join(output, files.find(file => file.endsWith(".css"))!), "utf8");
  const script = join(output, files.find(file => file.endsWith(".js"))!);
  for (const [width, suffix] of [[1440, "1440"], [390, "390"]] as const) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 960 }, deviceScaleFactor: 2 });
    await page.route("https://portal.test/**", async route => {
      const url = route.request().url();
      if (url.endsWith("/dynamic-solvents-logo.png")) return route.fulfill({ contentType: "image/png", body: await readFile(new URL("../public/dynamic-solvents-logo.png", import.meta.url)) });
      if (url.includes("/api/operations/action-board")) return route.fulfill({ json: { items: board, next: null, timeZone: "Africa/Johannesburg" } });
      if (url.includes("/api/operations/jobs")) return route.fulfill({ json: { jobs, members, total: jobs.length, page: 1, pageSize: 25 } });
      return route.fulfill({ contentType: "text/html", body: '<!doctype html><html lang="en"><body><main id="root"></main></body></html>' });
    });
    for (const [path, name] of [["/operations", "work-queue"], ["/operations/shipments", "shipments"]]) {
      await page.goto(`https://portal.test${path}`);
      await page.addStyleTag({ content: css });
      await page.addScriptTag({ path: script });
      await page.getByRole("heading", { level: 1 }).waitFor();
      await page.getByText(path === "/operations" ? "Booking request BR-118" : "DS-2061", { exact: true }).first().waitFor();
      await shoot(page, `${name}-${suffix}.png`);
    }
    if (width === 390) await page.getByRole("button", { name: "Open navigation", exact: true }).click();
    const scope = width === 390 ? page.getByRole("dialog", { name: "Navigation", exact: true }) : page.locator("[data-workspace] > aside");
    await scope.getByRole("button", { name: "Sign out", exact: true }).click();
    await page.getByRole("dialog", { name: "Sign out?", exact: true }).waitFor();
    await page.waitForTimeout(300);
    await page.screenshot({ path: join(out, `sign-out-popover-${suffix}.png`) });
    await page.close();
  }
} finally { await browser.close(); await rm(output, { recursive: true, force: true }); }
