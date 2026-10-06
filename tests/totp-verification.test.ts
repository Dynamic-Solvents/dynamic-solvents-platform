import assert from "node:assert/strict";
import test from "node:test";
import { confirmTotp, type TotpProvider } from "../lib/account-security/verify";

function provider(overrides: Partial<TotpProvider> = {}) {
  const calls: { factorId: string; challengeId: string; code: string }[] = [];
  const api: TotpProvider = {
    async listFactors() { return { data: { all: [{ id: "first", factor_type: "totp", status: "verified" }, { id: "second", factor_type: "totp", status: "verified" }, { id: "new", factor_type: "totp", status: "unverified" }] }, error: null }; },
    async challenge() { return { data: { id: "challenge" }, error: null }; },
    async verify(input) { calls.push(input); return { error: null }; },
    async getAuthenticatorAssuranceLevel() { return { data: { currentLevel: "aal2" }, error: null }; },
    ...overrides,
  };
  return { api, calls };
}

test("either verified authenticator establishes AAL2 and preserves leading zeroes", async () => {
  for (const id of ["first", "second"]) {
    const { api, calls } = provider();
    assert.equal((await confirmTotp(api, id, "012345", false)).success, true);
    assert.deepEqual(calls, [{ factorId: id, challengeId: "challenge", code: "012345" }]);
  }
});

test("unknown and unverified factors cannot be used to sign in", async () => {
  const { api, calls } = provider();
  for (const id of ["other-account", "new"]) assert.equal((await confirmTotp(api, id, "012345", false)).success, undefined);
  assert.equal(calls.length, 0);
  assert.equal((await confirmTotp(api, "new", "012345", true)).success, true);
});

test("accepted code without confirmed AAL2 cannot navigate as authenticated", async () => {
  for (const currentLevel of ["aal1", null]) {
    const { api } = provider({ async getAuthenticatorAssuranceLevel() { return { data: { currentLevel }, error: null }; } });
    assert.equal((await confirmTotp(api, "first", "012345", false)).success, undefined);
  }
});

test("expired challenges, network and cookie persistence errors remain retryable", async () => {
  const { api } = provider({ async verify() { return { error: new Error("expired") }; } });
  assert.equal((await confirmTotp(api, "first", "012345", false)).success, undefined);
  api.verify = async () => { throw new Error("Cookie storage failed"); };
  assert.equal((await confirmTotp(api, "first", "012345", false)).success, undefined);
  api.verify = async () => ({ error: null });
  assert.equal((await confirmTotp(api, "first", "012345", false)).success, true);
});
