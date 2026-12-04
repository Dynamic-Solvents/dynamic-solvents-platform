import assert from "node:assert/strict";
import test from "node:test";
import { SHIPMENT_STATUSES } from "../lib/domain/generated";
import { CLIENT_ROLES, D034_ROLE_DISPLAY_NAMES, LEGACY_PORTAL_ROLE_MAP, LEGACY_SHIPMENT_STATUS_MAP, ROLE_DISPLAY_NAMES, STAFF_ROLES } from "../lib/domain/roles";
import { privateBody, privateJson, rpcFailure } from "../lib/operations/driver-http";
import { parseAddMovement, parseMovementAction } from "../lib/operations/movement-input";
import { createShipment, transitionShipment } from "../lib/operations/shipment";
import { parseInvitation } from "../lib/supabase/auth-input";
import { parseStaffAction } from "../lib/supabase/staff-access";

const uuid = "10000000-0000-4000-8000-000000000001";
const at = "2026-01-01T12:00:00.000Z";

test("every persisted role is labelled and legacy aliases resolve to real values", () => {
  assert.deepEqual(Object.keys(ROLE_DISPLAY_NAMES).sort(), [...STAFF_ROLES, ...CLIENT_ROLES].sort());
  assert.ok(Object.values(ROLE_DISPLAY_NAMES).every((label) => label.trim().length > 0));
  assert.deepEqual(STAFF_ROLES.filter((role) => CLIENT_ROLES.some((clientRole) => String(clientRole) === role)), []);
  assert.deepEqual(Object.values(D034_ROLE_DISPLAY_NAMES), [
    "Admin", "Director", "Ops controller", "Staff", "Driver", "Client admin", "Client viewer",
  ]);
  assert.equal(ROLE_DISPLAY_NAMES.administrator, "Admin");
  assert.equal(ROLE_DISPLAY_NAMES.portal_admin, "Admin");
  assert.equal(ROLE_DISPLAY_NAMES.director_manager, "Director");
  assert.equal(ROLE_DISPLAY_NAMES.operations_controller, "Ops controller");
  assert.equal(ROLE_DISPLAY_NAMES.coordinator, "Staff");
  assert.equal(ROLE_DISPLAY_NAMES.driver, "Driver");
  assert.equal(ROLE_DISPLAY_NAMES.client_admin, "Client admin");
  assert.equal(ROLE_DISPLAY_NAMES.viewer, "Client viewer");
  assert.ok(Object.values(LEGACY_PORTAL_ROLE_MAP).every((value) => STAFF_ROLES.includes(value)));
  assert.ok(Object.values(LEGACY_SHIPMENT_STATUS_MAP).every((value) => SHIPMENT_STATUSES.includes(value)));
});

test("shipment transitions use persisted order and cannot restart a cancelled shipment", () => {
  for (const status of ["collected_gate_confirmed", "delivered_returned", "cancelled"] as const) {
    assert.ok(SHIPMENT_STATUSES.includes(status));
  }
  const created = createShipment({ id: uuid, reference: "synthetic", direction: "import", createdAt: at });
  const context = { actorId: uuid, occurredAt: at };
  const collected = transitionShipment({ ...created, status: "driver_dispatched" }, "collected_gate_confirmed", context);
  assert.equal(transitionShipment(collected.shipment, "delivered_returned", context).shipment.status, "delivered_returned");
  assert.throws(() => transitionShipment({ ...created, status: "cancelled" }, "received", context), /Cannot move/);
});

test("generated role types do not widen current invite or staff-change permissions", () => {
  assert.deepEqual(parseInvitation({ email: " Test@Example.invalid ", role: "staff" }), { email: "test@example.invalid", role: "staff" });
  assert.equal(parseInvitation({ email: "test@example.invalid", role: "client_admin" }), null);
  assert.equal(parseInvitation({ email: "test@example.invalid", role: "administrator" }), null);
  assert.deepEqual(parseStaffAction({ action: "role", membershipId: uuid, role: "portal_admin" }), {
    action: "role", membershipId: uuid, role: "portal_admin",
  });
  assert.equal(parseStaffAction({ action: "role", membershipId: uuid, role: "director_manager" }), null);
  assert.equal(parseStaffAction({ action: "role", membershipId: uuid, role: "staff", extra: true }), null);
});

test("movement input accepts valid forms and rejects invalid dispatch/readiness data", () => {
  const stops = [{ type: "pickup", name: " Depot ", address: "Road" }, { type: "delivery", name: "Site", address: "Street" }];
  const base = { jobId: uuid, expectedVersion: 1, stops, handlingRequirements: ["reefer", "reefer"] };
  assert.deepEqual(parseAddMovement(base), { ...base, stops: [{ ...stops[0], name: "Depot" }, stops[1]], handlingRequirements: ["reefer"], containerReference: null });
  assert.equal(parseAddMovement({ ...base, containerReference: " ABC " }).containerReference, "ABC");
  assert.throws(() => parseAddMovement({ ...base, stops: [] }), /Two to twelve stops/);
  assert.throws(() => parseAddMovement({ ...base, handlingRequirements: ["unsupported"] }), /Unsupported handling/);
  assert.throws(() => parseAddMovement({ ...base, expectedVersion: 0 }), /must be positive/);
  assert.throws(() => parseAddMovement({ ...base, jobId: "bad" }), /must be a UUID/);
  assert.throws(() => parseAddMovement({ ...base, stops: [{ ...stops[0], name: "" }, stops[1]] }), /is required/);
  assert.throws(() => parseAddMovement({ ...base, stops: [{ ...stops[0], type: "bad" }, stops[1]] }), /Unsupported stop/);
  assert.equal(parseMovementAction({ movementId: uuid, action: "readiness", code: "cargo_checked", note: "Reviewed" }).action, "readiness");
  assert.deepEqual(parseMovementAction({ movementId: uuid, action: "dispatch", expectedMovementVersion: 1, expectedJobVersion: 2 }), {
    action: "dispatch", movementId: uuid, expectedMovementVersion: 1, expectedJobVersion: 2,
  });
  assert.throws(() => parseMovementAction({ movementId: uuid, action: "unknown" }), /Unsupported movement action/);
  assert.throws(() => parseMovementAction({ movementId: uuid, action: "readiness", code: "unknown", note: "Reviewed" }), /Unsupported readiness/);
  assert.throws(() => parseMovementAction(null), /An object is required/);
});

test("driver HTTP helpers enforce origin, body limits and private responses", async () => {
  const origin = "https://driver.example.invalid";
  const req = (body: string, source = origin, type = "application/json") => new Request(origin + "/driver", {
    method: "POST", headers: { origin: source, "content-type": type }, body,
  });
  assert.deepEqual(await privateBody(req('{"ok":true}')), { ok: true });
  await assert.rejects(privateBody(req("{}", "https://other.example.invalid")), /Invalid request origin/);
  await assert.rejects(privateBody(req("{}", origin, "text/plain")), /JSON request required/);
  await assert.rejects(privateBody(req("{")), /Invalid request/);
  await assert.rejects(privateBody(req('{"data":"long"}'), 4), /exceeds the upload limit/);
  const response = privateJson({ ok: true });
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(rpcFailure({ code: "42501" }).status, 403);
  assert.equal(rpcFailure({ message: "Driver unavailable" }).status, 409);
  assert.equal(rpcFailure({ code: "23505" }).status, 409);
  assert.equal(rpcFailure(null).status, 503);
});
