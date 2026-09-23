import assert from "node:assert/strict";
import test from "node:test";
import { parseInviteFragment } from "../lib/supabase/invite-fragment";

test("parses a valid Supabase invitation session from the URL fragment", () => {
  assert.deepEqual(parseInviteFragment("#access_token=access&refresh_token=refresh&type=invite"), {
    kind: "session", flow: "invite", accessToken: "access", refreshToken: "refresh",
  });
});

test("parses a verified password recovery session", () => {
  assert.deepEqual(parseInviteFragment("#access_token=access&refresh_token=refresh&type=recovery"), {
    kind: "session", flow: "recovery", accessToken: "access", refreshToken: "refresh",
  });
});

test("classifies expired invitation links without retaining their fragment", () => {
  assert.deepEqual(parseInviteFragment("#error=access_denied&error_code=otp_expired&error_description=expired"), { kind: "error" });
});

test("rejects incomplete invitation sessions", () => {
  assert.deepEqual(parseInviteFragment("#access_token=access&type=invite"), { kind: "error" });
});

test("ignores unrelated URL fragments", () => {
  assert.deepEqual(parseInviteFragment("#section=services"), { kind: "none" });
});
