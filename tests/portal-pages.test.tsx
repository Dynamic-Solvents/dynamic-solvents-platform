import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
register("./support/css-loader.mjs", import.meta.url);
register("./support/next-static-loader.mjs", import.meta.url);
const { WorkQueue } = await import("../app/operations/OperationsPortal");
const { ShipmentsList } = await import("../app/operations/shipments/ShipmentsList");
const { WorkspaceShell } = await import("../app/workspace/WorkspaceShell");
const { AuthShell, SIGN_IN_SIDE } = await import("../app/login/AuthShell");
const { AuthPageShell } = await import("../app/login/AuthPageShell");
const { GET: logoutGet } = await import("../app/logout/route");
const { workspaceCapabilities } = await import("../lib/profile/capabilities");

const capabilities = workspaceCapabilities("staff", "coordinator", "aal2");
const identity = { kind: "staff", userId: "fixture-user", email: "demo@example.test", fullName: "Demo Operator", phone: "", role: "coordinator", organization: "Example Logistics", organizationId: "fixture-org", capabilities } as never;
const jobs = Array.from({ length: 12 }, (_, i) => ({
  id: `job-${i}`, job_number: `DS-${2040 + i}`, client_name: `Example Client ${i}`, customer_reference: i === 0 ? "PO-77" : null,
  service_type: "containerised", direction: "import", status: i % 2 ? "ready" : "planned", primary_owner_membership_id: "member-1",
  updated_at: "2026-12-01T08:00:00Z", operations_movements: [],
}));

test("Work queue shows the Action board and New shipment, and no shipment list", () => {
  const html = renderToStaticMarkup(<WorkQueue identity={{ role: "coordinator", capabilities }} />);
  assert.match(html, /<h1>Work queue<\/h1>/);
  assert.match(html, /Action board/);
  assert.match(html, /New shipment/);
  assert.doesNotMatch(html, /data-shipments-list|Shipment queue|<table/);
  assert.match(html, /href="\/operations\/shipments"/, "the Work queue still points to the full list");
});

test("Shipments lists every shipment with Open record links, quiet capped reveals and no Action board", () => {
  const html = renderToStaticMarkup(<ShipmentsList initialFilters={{ sort: "updated" }} initialResult={{ jobs, members: [{ id: "member-1", display_name: "Demo Operator" }], total: 12, page: 1, pageSize: 25 }} />);
  assert.match(html, /<h1>Shipments<\/h1>/);
  assert.doesNotMatch(html, /Action board/);
  assert.match(html, /data-shipments-list/);
  for (const job of jobs) assert.ok(html.includes(job.job_number), job.job_number);
  assert.equal(html.match(/aria-label="Open record DS-\d+">Open record/g)?.length, jobs.length);
  assert.ok(html.includes(`href="/operations/jobs/job-0?returnTo=${encodeURIComponent("/operations/shipments?sort=updated")}"`));
  assert.ok(html.includes("Ref PO-77"));
  for (const label of ["Search shipments", "Status", "Sort by", "Latest update"]) assert.ok(html.includes(label), label);
  const stagger = [...html.matchAll(/data-reveal="quiet" style="--reveal-i:(\d+)"/g)].map(match => Number(match[1]));
  assert.equal(stagger.length, jobs.length);
  assert.deepEqual(stagger.slice(0, 3), [0, 1, 2]);
  assert.equal(Math.max(...stagger), 8, "stagger is capped");
});

test("Shipments shows clear empty, filtered-empty and error states", () => {
  const empty = renderToStaticMarkup(<ShipmentsList initialFilters={{}} initialResult={{ jobs: [], members: [], total: 0 }} />);
  assert.match(empty, /No shipments recorded yet/);
  const filtered = renderToStaticMarkup(<ShipmentsList initialFilters={{ q: "nothing" }} initialResult={{ jobs: [], members: [], total: 0 }} />);
  assert.match(filtered, /No shipments match this search/);
  assert.match(filtered, /href="\/operations\/shipments">clear the filters/);
  const failed = renderToStaticMarkup(<ShipmentsList initialFilters={{}} initialResult={{ error: "Shipments are unavailable." }} />);
  assert.match(failed, /role="alert"/);
  assert.match(failed, /Retry loading shipments/);
  const loading = renderToStaticMarkup(<ShipmentsList initialFilters={{}} />);
  assert.match(loading, /Loading shipments/);
});

function assertLogosLinkHome(html: string, where: string) {
  const logos = html.match(/<img[^>]*src="\/dynamic-solvents-logo\.(?:png|webp)"/g) ?? [];
  const linked = html.match(/<a[^>]*href="\/"[^>]*>(?:(?!<\/a>)[\s\S])*?<img[^>]*src="\/dynamic-solvents-logo\.(?:png|webp)"/g) ?? [];
  assert.ok(logos.length > 0, `${where} renders a logo`);
  assert.equal(linked.length, logos.length, `every ${where} logo links to /`);
}

test("every Dynamic Solvents logo in the workspace and auth shells links to the home page", () => {
  const shell = renderToStaticMarkup(<WorkspaceShell identity={identity}><p>Child</p></WorkspaceShell>);
  assertLogosLinkHome(shell, "workspace sidebar and mobile header");
  assert.equal(shell.match(/aria-label="Dynamic Solvents home"/g)?.length, 2, "sidebar and mobile header");
  assertLogosLinkHome(renderToStaticMarkup(<AuthShell side={SIGN_IN_SIDE}><p>Sign in</p></AuthShell>), "sign-in, forgot, reset and invitation shell");
  assertLogosLinkHome(renderToStaticMarkup(<AuthPageShell title="Verify your sign-in" intro="Enter the code."><p>Code</p></AuthPageShell>), "account-security and MFA shell");
});

test("workspace sign-out is a confirm popover with a no-JavaScript fallback, never a link to /logout", () => {
  const shell = renderToStaticMarkup(<WorkspaceShell identity={identity}><p>Child</p></WorkspaceShell>);
  assert.doesNotMatch(shell, /href="\/logout"/);
  assert.match(shell, /<button type="button" class="signoutTrigger" aria-label="Sign out" aria-haspopup="dialog" aria-expanded="false">/);
  assert.match(shell, /<noscript><form action="\/api\/auth\/logout" method="post"><button type="submit"/);
});

test("old /logout bookmarks go to the home page without signing out", async () => {
  const response = logoutGet(new Request("https://portal.example.test/logout"));
  assert.equal(response.status, 303);
  assert.equal(response.headers.get("location"), "https://portal.example.test/");
});
