import assert from "node:assert/strict";
import test from "node:test";
import { hasStaffAccess, parseNewEmail, parseTotpCode, safePublicReturnPath, safeSecurityReturnPath, safeWorkspaceReturnPath } from "../lib/account-security/policy";
import { safePostAuthRedirect } from "../lib/supabase/safe-redirect";

test("privileged staff need an aal2 session", () => {
  for (const role of ["administrator", "portal_admin", "director_manager"]) {
    assert.equal(hasStaffAccess(role, "aal1"), false);
    assert.equal(hasStaffAccess(role, null), false);
    assert.equal(hasStaffAccess(role, "aal2"), true);
  }
  assert.equal(hasStaffAccess("staff", "aal1"), true);
  assert.equal(hasStaffAccess("operations_controller", "aal1"), true);
});

test("email confirmation callback can return only to approved local paths", () => {
  const origin = "https://portal.example.com";
  assert.equal(safePostAuthRedirect("/account-security", origin), "/account-security");
  assert.equal(safePostAuthRedirect("/settings", origin), "/settings");
  assert.equal(safePostAuthRedirect("/login/reset", origin), "/login/reset");
  assert.equal(safePostAuthRedirect("/account-security?next=//evil.example", origin), "/account-security");
  for (const value of ["//evil.example", "/\\evil.example", "/%2f%2fevil.example", "https://evil.example/account-security"]) {
    assert.equal(safePostAuthRedirect(value, origin), "/operations");
  }
});

test("TOTP and email input are bounded", () => {
  assert.equal(parseTotpCode("123456"), "123456");
  assert.equal(parseTotpCode("12345"), null);
  assert.equal(parseTotpCode("1234567"), null);
  assert.equal(parseTotpCode("12345x"), null);
  assert.equal(parseNewEmail(" New@Example.com ", "old@example.com"), "new@example.com");
  assert.equal(parseNewEmail("OLD@example.com", "old@example.com"), null);
  assert.equal(parseNewEmail("a".repeat(255) + "@example.com", "old@example.com"), null);
});

test("return target rejects external and nested redirects", () => {
  assert.equal(safeSecurityReturnPath("/operations"), "/operations");
  assert.equal(safeSecurityReturnPath("/operations/jobs/a84bc821-79c9-4e31-8922-3fcb7b1c2e71"), "/operations/jobs/a84bc821-79c9-4e31-8922-3fcb7b1c2e71");
  assert.equal(safeSecurityReturnPath("//evil.example"), "/settings");
  assert.equal(safeSecurityReturnPath("/operations?next=https://evil.example"), "/settings");
  assert.equal(safeWorkspaceReturnPath("/operations/jobs/not-a-uuid"), "/operations");
  assert.equal(safeWorkspaceReturnPath("/\\evil.example"), "/operations");
});

test("security preserves scoped client jobs and settings origins without allowing redirect chains", () => {
  const job = "/client/jobs/a84bc821-79c9-4e31-8922-3fcb7b1c2e71";
  assert.equal(safeWorkspaceReturnPath(job), job);
  const settings = `/settings?section=security&next=${encodeURIComponent(job)}`;
  assert.equal(safeSecurityReturnPath(settings), settings);
  for (const value of ["/settings?next=//evil.example", "/settings?section=security&next=/settings?next=/client", "/settings?section=security&section=profile", "/settings?unknown=value", "/client/jobs/not-a-uuid"])
    assert.equal(safeWorkspaceReturnPath(value), "/operations");
});

test("sign-in back destination preserves a public page and query while rejecting unsafe or protected routes", () => {
  assert.equal(safePublicReturnPath("/services/road-freight?region=western-cape"), "/services/road-freight?region=western-cape");
  assert.equal(safePublicReturnPath("/"), "/");
  for (const value of [
    "https://attacker.example/",
    "//attacker.example/",
    "/\\attacker.example/",
    "/login?from=/contact",
    "/account-security",
    "/%6cogin/continue",
    "/operations/jobs/123",
    "/client",
  ]) assert.equal(safePublicReturnPath(value), "/", value);
});
