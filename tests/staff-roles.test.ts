import assert from "node:assert/strict";
import test from "node:test";
import { CLIENT_ROLES, STAFF_ROLES, isClientRole, ROLE_DISPLAY_NAMES } from "../lib/domain/roles";
import { canInviteStaff } from "../lib/supabase/admin-access";
import { parseInvitation } from "../lib/supabase/auth-input";
import { canChangeStaffRole, parseStaffAction } from "../lib/supabase/staff-access";

const id = "11111111-1111-4111-8111-111111111111";

test("staff command input accepts canonical roles only", () => {
  for (const role of STAFF_ROLES) {
    assert.ok(canChangeStaffRole(role));
    assert.deepEqual(parseStaffAction({ action: "role", membershipId: id, role }), { action: "role", membershipId: id, role });
    assert.ok(ROLE_DISPLAY_NAMES[role]);
  }
  for (const role of [...CLIENT_ROLES, "finance_read_only", "portal_admin", "administrator", "viewer", null]) {
    assert.equal(parseStaffAction({ action: "role", membershipId: id, role }), null);
  }
  assert.equal(parseStaffAction({ action: "role", membershipId: "bad", role: "admin" }), null);
  assert.equal(parseStaffAction({ action: "revoke", membershipId: id, role: "admin" }), null);
  assert.deepEqual(parseStaffAction({ action: "revoke", membershipId: id }), { action: "revoke", membershipId: id });
});

test("invitations need an MFA-verified Admin and do not accept Driver accounts or client roles", () => {
  for (const role of STAFF_ROLES) {
    assert.equal(canInviteStaff(role, "aal2"), role === "admin");
    assert.equal(canInviteStaff(role, "aal1"), false);
    assert.equal(Boolean(parseInvitation({ email: "synthetic@example.invalid", role })), role !== "driver");
  }
  for (const role of CLIENT_ROLES) {
    assert.equal(isClientRole(role), true);
    assert.equal(parseInvitation({ email: "synthetic@example.invalid", role }), null);
  }
  assert.equal(isClientRole("viewer"), false);
});
