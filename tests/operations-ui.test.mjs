import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const operationsRoot = new URL("../app/operations/", import.meta.url);

test("operations workspace requires server-verified staff membership", async () => {
  const [page, portal] = await Promise.all([
    readFile(new URL("page.tsx", operationsRoot), "utf8"),
    readFile(new URL("OperationsPortal.tsx", operationsRoot), "utf8"),
  ]);

  assert.match(page, /requireStaffMembership/);
  assert.match(portal, /WorkspaceShell identity/);
  assert.match(portal, /No active jobs/);
  assert.doesNotMatch(portal, /Interface preview|fictional shipment/i);
});

test("operations workspace exposes the phase-one job workflow", async () => {
  const portal = await readFile(new URL("OperationsPortal.tsx", operationsRoot), "utf8");

  assert.match(portal, /New job/);
  assert.match(portal, /\/api\/operations\/jobs/);
  assert.match(portal, /Primary owner/);
  assert.match(portal, /Backup owner/);
  assert.match(portal, /Close with evidence/);
  assert.doesNotMatch(portal, /DEMO-|fictional shipment/i);
});

test("portal administrators receive the bounded staff invitation surface", async () => {
  const [portal, access] = await Promise.all([
    readFile(new URL("OperationsPortal.tsx", operationsRoot), "utf8"),
    readFile(new URL("StaffAccessPanel.tsx", operationsRoot), "utf8"),
  ]);
  assert.match(portal, /portal_admin/);
  assert.match(portal, /canManageStaff && <StaffAccessPanel/);
  assert.doesNotMatch(portal.match(/const canManageStaff = (.*);/)?.[1] ?? "", /director_manager/);
  assert.match(access, /Grant access/);
  assert.match(access, /\/api\/staff\/invitations/);
});

test("operations styles provide responsive and reduced-motion behavior", async () => {
  const css = await readFile(new URL("operations.module.css", operationsRoot), "utf8");

  assert.match(css, /@media \(max-width:/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
});
