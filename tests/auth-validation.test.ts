import assert from "node:assert/strict";
import test from "node:test";
import { canInviteStaff } from "../lib/supabase/admin-access";
import { parseAccountName, parseInvitation, parseNewPassword } from "../lib/supabase/auth-input";
import { safePostAuthRedirect } from "../lib/supabase/safe-redirect";

test("post-auth redirects are limited to canonical allowlisted same-origin paths", () => {
  const origin = "https://dynamicsolvents.co.za";
  assert.equal(safePostAuthRedirect("/operations?view=queue", origin), "/operations");
  assert.equal(safePostAuthRedirect("/login/reset", origin), "/login/reset");

  for (const value of [
    "https://attacker.example/operations",
    "//attacker.example/operations",
    "/\\attacker.example/operations",
    "/unknown",
    "/operations/../unknown",
  ]) {
    assert.equal(safePostAuthRedirect(value, origin), "/operations");
  }
});

test("staff invitation authorization requires an allowed administrator role and AAL2", () => {
  assert.equal(canInviteStaff("portal_admin", "aal2"), true);
  assert.equal(canInviteStaff("administrator", "aal2"), true);
  assert.equal(canInviteStaff("portal_admin", "aal1"), false);
  assert.equal(canInviteStaff("staff", "aal2"), false);
  assert.equal(canInviteStaff("driver", "aal2"), false);
});

test("invitation input is normalised and constrained to staff roles", () => {
  assert.deepEqual(parseInvitation({ email: " Admin@Example.COM ", role: "portal_admin" }), {
    email: "admin@example.com",
    role: "portal_admin",
  });
  assert.deepEqual(parseInvitation({ email: "staff@example.com", role: "staff" }), {
    email: "staff@example.com",
    role: "staff",
  });
});

test("invitation input rejects invalid email and roles", () => {
  assert.equal(parseInvitation({ email: "not-an-email", role: "staff" }), null);
  assert.equal(parseInvitation({ email: "admin@example.com", role: "administrator" }), null);
  assert.equal(parseInvitation({ email: "a@b.com", role: "staff", extra: true }), null);
});

test("account setup validates the name and matching password at the server boundary", () => {
  assert.equal(parseAccountName("  Gérard  Le  Wu  "), "Gérard Le Wu");
  assert.equal(parseAccountName("A"), null);
  assert.equal(parseAccountName("A\u0000 B"), null);
  assert.equal(parseNewPassword("correct horse battery", "correct horse battery"), "correct horse battery");
  assert.equal(parseNewPassword("correct horse battery", "wrong confirmation"), null);
  assert.equal(parseNewPassword("            ", "            "), null);
});
