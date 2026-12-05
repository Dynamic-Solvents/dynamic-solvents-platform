import assert from "node:assert/strict";
import test from "node:test";
import { canInviteStaff } from "../lib/supabase/admin-access";
import { parseInvitation } from "../lib/supabase/auth-input";
import { safePostAuthRedirect, staffHomePath } from "../lib/supabase/safe-redirect";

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

test("the new staff workspace is reachable after sign-in and becomes home when switched on", () => {
  const origin = "https://dynamicsolvents.co.za";
  for (const path of ["/staff/today", "/staff/jobs", "/staff/dispatch", "/staff/director"])
    assert.equal(safePostAuthRedirect(path, origin), path);
  assert.equal(safePostAuthRedirect("/staff/unknown", origin), "/operations");
  assert.equal(staffHomePath({}), "/operations");
  assert.equal(staffHomePath({ STAFF_WORKSPACE_ENABLED: "1" }), "/staff/today");
});

test("staff invitation authorization requires an allowed administrator role and AAL2", () => {
  assert.equal(canInviteStaff("admin", "aal2"), true);
  assert.equal(canInviteStaff("director", "aal2"), false);
  assert.equal(canInviteStaff("admin", "aal1"), false);
  assert.equal(canInviteStaff("staff", "aal2"), false);
  assert.equal(canInviteStaff("driver", "aal2"), false);
});

test("invitation input is normalised and constrained to staff roles", () => {
  assert.deepEqual(parseInvitation({ email: " Admin@Example.COM ", role: "admin" }), {
    email: "admin@example.com",
    role: "admin",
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
