import assert from "node:assert/strict";
import test from "node:test";
import { canChangeStaffRole, parseStaffAction } from "../lib/supabase/staff-access";
import { canInviteStaff } from "../lib/supabase/admin-access";
import { parseInvitation } from "../lib/supabase/auth-input";

test("staff access commands reject unsupported roles and malformed targets", () => {
  assert.deepEqual(parseStaffAction({ action: "role", membershipId: "11111111-1111-4111-8111-111111111111", role: "director" }), {
    action: "role", membershipId: "11111111-1111-4111-8111-111111111111", role: "director",
  });
  assert.equal(parseStaffAction({ action: "role", membershipId: "bad", role: "administrator" }), null);
  assert.equal(parseStaffAction({ action: "role", membershipId: "11111111-1111-4111-8111-111111111111", role: "staff" }), null);
  assert.equal(parseStaffAction({ action: "revoke", membershipId: "11111111-1111-4111-8111-111111111111", role: "staff" }), null);
});

test("modern staff roles are assignable while legacy roles need explicit migration", () => {
  for (const role of ["administrator", "director", "coordinator"])
    assert.equal(canChangeStaffRole(role), true);
  for (const role of ["portal_admin", "staff", "director_manager", "operations_controller", "client_contact", "driver"])
    assert.equal(canChangeStaffRole(role), false);
});

test("staff invitations require an administrator with verified MFA", () => {
  for (const role of ["administrator"]) {
    assert.equal(canInviteStaff(role, "aal2"), true);
    assert.equal(canInviteStaff(role, "aal1"), false);
  }
  for (const role of ["portal_admin", "director_manager", "operations_controller", "director", "coordinator", "staff"])
    assert.equal(canInviteStaff(role, "aal2"), false);
  const requestId = "11111111-1111-4111-8111-111111111111";
  assert.deepEqual(parseInvitation({ email: "  Staff@Example.com ", role: "coordinator", requestId }),
    { email: "staff@example.com", role: "coordinator", requestId });
  assert.equal(parseInvitation({ email: "staff@example.com", role: "portal_admin" }), null);
});
