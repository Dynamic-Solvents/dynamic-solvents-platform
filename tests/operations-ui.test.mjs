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
  assert.match(portal, /Secure session/);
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

test("portal administrators receive staff grant and management controls", async () => {
  const [portal, panel] = await Promise.all([
    readFile(new URL("OperationsPortal.tsx", operationsRoot), "utf8"),
    readFile(new URL("people/PeopleScreen.tsx", operationsRoot), "utf8"),
  ]);
  assert.match(portal, /role === "admin"/);
  assert.match(portal, /operations\/people/);
  assert.match(panel, /\/api\/staff\/invitations/);
  assert.match(panel, /\/api\/staff\/access/);
  assert.match(panel, /Send invitation/);
  assert.match(panel, /Save role/);
  assert.match(panel, /Revoke/);
});

test("operations styles provide responsive and reduced-motion behavior", async () => {
  const css = await readFile(new URL("operations.module.css", operationsRoot), "utf8");

  assert.match(css, /@media \(max-width:/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /:focus-visible/);
});
