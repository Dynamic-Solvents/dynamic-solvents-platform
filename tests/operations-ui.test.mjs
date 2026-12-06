import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const operationsRoot = new URL("../app/operations/", import.meta.url);

test("operations workspace requires server-verified staff membership", async () => {
  const [page, portal, shipmentsPage, shipments] = await Promise.all([
    readFile(new URL("page.tsx", operationsRoot), "utf8"),
    readFile(new URL("OperationsPortal.tsx", operationsRoot), "utf8"),
    readFile(new URL("shipments/page.tsx", operationsRoot), "utf8"),
    readFile(new URL("shipments/ShipmentsList.tsx", operationsRoot), "utf8"),
  ]);

  assert.match(page, /requireStaffMembership/);
  assert.match(shipmentsPage, /requireStaffMembership\(\)/);
  assert.match(shipmentsPage, /getWorkspaceIdentity\("staff"\)/);
  assert.match(portal, /WorkspaceShell identity/);
  assert.match(shipmentsPage, /WorkspaceShell identity/);
  assert.match(shipments, /No shipments recorded yet/);
  assert.match(shipments, /No shipments match this search/);
  for (const source of [portal, shipments]) assert.doesNotMatch(source, /Interface preview|fictional shipment/i);
});

test("operations workspace exposes the phase-one job workflow", async () => {
  const portal = await readFile(new URL("OperationsPortal.tsx", operationsRoot), "utf8");

  assert.match(portal, /New shipment/);
  assert.match(portal, /\/api\/operations\/jobs/);
  assert.match(portal, /Primary owner/);
  assert.match(portal, /Backup owner/);
  assert.match(portal, /operations\/jobs/);
  assert.match(portal, /Primary owner/);
  const detail = await readFile(new URL("JobDetail.tsx", operationsRoot), "utf8");
  assert.match(detail, /Review before/);
  assert.match(detail, /expectedMovementVersion/);
  assert.match(detail, /evidenceReference: evidence/);
  assert.match(detail, /disabled=\{pending/);
  assert.doesNotMatch(portal, /DEMO-|fictional shipment/i);
});

test("job queue filtering, pagination and detail reads stay inside the active staff organization", async () => {
  const [list, detail, page, documents] = await Promise.all([
    readFile(new URL("../api/operations/jobs/route.ts", operationsRoot), "utf8"),
    readFile(new URL("../api/operations/jobs/[jobId]/route.ts", operationsRoot), "utf8"),
    readFile(new URL("jobs/[jobId]/page.tsx", operationsRoot), "utf8"),
    readFile(new URL("../api/operations/documents/route.ts", operationsRoot), "utf8"),
  ]);
  assert.match(list, /parseJobListQuery/);
  assert.match(list, /count: "exact"/);
  assert.match(list, /\.range\(offset, offset \+ filters\.pageSize - 1\)/);
  assert.match(list, /const organizationId = identity\.membership\.organization_id;/);
  assert.match(list, /from\("operations_jobs"\)[^;]*\.eq\("organization_id", organizationId\)/);
  assert.match(list, /from\("operations_source_refs"\)[^;]*\.eq\("organization_id", organizationId\)/);
  assert.match(detail, /\.eq\("organization_id", identity\.membership\.organization_id\)\.eq\("id", jobId\)/);
  assert.match(detail, /status: 404/);
  assert.match(detail, /operations_readiness_facts/);
  assert.match(page, /requireStaffMembership\(`\/operations\/jobs\/\$\{jobId\}`\)/);
  assert.match(documents, /read_staff_history/);
  assert.match(documents, /p_actor:actor.membership.id/);
  assert.match(documents, /historyQuery\(url,[\s\S]*jobId\)/);
  const history=await readFile(new URL("../../supabase/migrations/20261018115035_retained_staff_histories.sql",operationsRoot),"utf8");
  assert.match(history,/p_parent is not null and not exists\(select 1 from public.operations_jobs where id=p_parent and organization_id=a.organization_id\)/);
});

test("reviewed commands prevent duplicates and refresh stale versions", async () => {
  const detail = await readFile(new URL("JobDetail.tsx", operationsRoot), "utf8");
  assert.match(detail, /if \(!job \|\| !review \|\| pending\) return/);
  assert.match(detail, /response\.status === 409/);
  assert.match(detail, /setReview\(null\).*await load\(\)/s);
  assert.match(detail, /The record changed or a prerequisite needs attention/);
  assert.match(detail, /The connection failed\. Your review and evidence are still here/);
  assert.doesNotMatch(detail, /window\.prompt/);
});

test("portal administrators receive recovery and the consolidated staff invitation entry", async () => {
  const [tools, access] = await Promise.all([
    readFile(new URL("OperationsTools.tsx", operationsRoot), "utf8"),
    readFile(new URL("StaffAccessPanel.tsx", operationsRoot), "utf8"),
  ]);
  assert.match(tools, /capabilities\.canManageStaffAccounts && <StaffAccessPanel/);
  assert.doesNotMatch(tools, /director_manager/);
  assert.match(access, /href="\/operations\/people"/);
  assert.match(access, /SubmissionRecovery/);
  assert.match(access, /Idempotency-Key/);
});

test("operations styles provide responsive and reduced-motion behavior", async () => {
  const css = await readFile(new URL("operations.module.css", operationsRoot), "utf8");

  assert.match(css, /@media \(max-width:/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
});

test("workspace shell keeps identity in the sidebar and supports a keyboard-safe mobile drawer", async () => {
  const shell = await readFile(new URL("../workspace/WorkspaceShell.tsx", operationsRoot), "utf8");
  const css = await readFile(new URL("../workspace/workspace.module.css", operationsRoot), "utf8");
  assert.match(shell, /SidebarSimple/);
  assert.match(shell, /profileInitials/);
  assert.match(shell, /aria-modal="true"/);
  assert.match(shell, /event\.key === "Escape"/);
  assert.match(shell, /inert=\{drawerMounted\}/);
  assert.doesNotMatch(shell, /identity\.email/);
  assert.match(css, /grid-template-columns:\s*224px minmax\(0,\s*1fr\)/);
  assert.match(css, /\.collapsed \{ grid-template-columns: 64px/);
  assert.match(css, /\.signoutTrigger \{ width: 100%; min-height: 44px/);
  assert.match(shell, /<ConfirmPopover/);
  assert.doesNotMatch(shell, /href="\/logout"/);
  assert.match(css, /width:\s*min\(300px,86vw\)/);
  assert.match(css, /\.navigation \{[^}]*overflow-y: auto/);
  assert.match(css, /\.sidebar \{[^}]*overflow: hidden/);
  assert.match(css, /border-radius: 8px/);
  assert.doesNotMatch(shell, /WORKSPACE/);
});

test("client and driver destinations use role-specific workspace identities", async () => {
  const [clientLayout, assignments] = await Promise.all([
    readFile(new URL("../client/layout.tsx", operationsRoot), "utf8"),
    readFile(new URL("../assignments/page.tsx", operationsRoot), "utf8"),
  ]);
  assert.match(clientLayout, /getWorkspaceIdentity\("client"\)/);
  assert.match(clientLayout, /WorkspaceShell identity/);
  assert.match(assignments, /getWorkspaceIdentity\("driver"\)/);
  assert.match(assignments, /WorkspaceShell identity/);
  assert.doesNotMatch(assignments, /Signed in as/);
});

test("high-impact controls use the server-derived workspace capabilities", async () => {
  const [fleet, notifications, tools, clientOperations, capabilityPolicy] = await Promise.all([
    readFile(new URL("fleet/FleetPanel.tsx", operationsRoot), "utf8"),
    readFile(new URL("notifications/NotificationsPanel.tsx", operationsRoot), "utf8"),
    readFile(new URL("OperationsTools.tsx", operationsRoot), "utf8"),
    readFile(new URL("ClientOperationsPanel.tsx", operationsRoot), "utf8"),
    readFile(new URL("../../lib/profile/capabilities.ts", operationsRoot), "utf8"),
  ]);
  assert.match(fleet, /canManageFleet && <form/);
  assert.match(notifications, /canManageDutySchedule && <section/);
  assert.match(tools, /capabilities\.canManageStaffAccounts/);
  assert.match(tools, /capabilities\.canManageClientAccounts/);
  assert.match(tools, /pageSize: String\(PAGE_SIZE\)/);
  assert.doesNotMatch(tools, /fetchAllJobOptions|do \{[\s\S]*allJobs\.length < total/);
  assert.match(clientOperations, /canManageClientAccounts &&/);
  assert.match(capabilityPolicy, /assuranceLevel === "aal2"/);
  assert.match(capabilityPolicy, /canViewDirectorOverview: manager/);
  assert.match(capabilityPolicy, /canManageDutySchedule: verifiedAdmin/);
});

test("movement reports stay scoped to the selected job and source decisions have labelled reasons", async () => {
  const [detail, execution, sources, enquiries] = await Promise.all([
    readFile(new URL("JobDetail.tsx", operationsRoot), "utf8"),
    readFile(new URL("ExecutionPanel.tsx", operationsRoot), "utf8"),
    readFile(new URL("sources/SourcesPanel.tsx", operationsRoot), "utf8"),
    readFile(new URL("enquiries/EnquiryQueue.tsx", operationsRoot), "utf8"),
  ]);
  assert.match(detail, /ExecutionPanel jobs=\{executionJobs\}/);
  assert.match(execution, /data\.access\.filter\(item => movementIds\.has\(item\.movement_id\)\)/);
  assert.match(execution, /api\/operations\/execution\?movementId=/);
  assert.match(execution, /loadedMovementId===movementId\?data.reports/);
  const executionApi=await readFile(new URL("../api/operations/execution/route.ts",operationsRoot),"utf8");
  assert.match(executionApi,/historyQuery\(url,"execution_reports",movementId\)/);
  assert.doesNotMatch(sources, /window\.prompt/);
  assert.match(sources, /Review or correction reason/);
  assert.match(sources, /Reason for revocation/);
  assert.match(enquiries, /response\.status === 409/);
  assert.match(enquiries, /Your entries are still here; retry when ready/);
});
