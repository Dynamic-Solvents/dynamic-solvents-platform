import assert from "node:assert/strict";
import test from "node:test";
import { canChangeStaffRole, parseStaffAction } from "../lib/supabase/staff-access";

test("staff access commands reject unsupported roles and malformed targets", () => {
  assert.deepEqual(parseStaffAction({ action: "role", membershipId: "11111111-1111-4111-8111-111111111111", role: "staff" }), {
    action: "role", membershipId: "11111111-1111-4111-8111-111111111111", role: "staff",
  });
  assert.equal(parseStaffAction({ action: "role", membershipId: "bad", role: "portal_admin" }), null);
  assert.equal(parseStaffAction({ action: "role", membershipId: "11111111-1111-4111-8111-111111111111", role: "administrator" }), null);
  assert.equal(parseStaffAction({ action: "revoke", membershipId: "11111111-1111-4111-8111-111111111111", role: "staff" }), null);
});

test("legacy roles cannot be changed through the staff access screen", () => {
  assert.equal(canChangeStaffRole("administrator"), false);
  assert.equal(canChangeStaffRole("portal_admin"), false);
  assert.equal(canChangeStaffRole("admin"), true);
});
