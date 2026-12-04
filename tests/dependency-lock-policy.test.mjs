import assert from "node:assert/strict";
import test from "node:test";
import { verifyDependencyLock } from "../scripts/verify-dependency-lock.mjs";

const fixture = (overrides = {}) => ({
  lockfileVersion: 3,
  packages: {
    "": {},
    "node_modules/example": {
      resolved: "https://registry.npmjs.org/example/-/example-1.0.0.tgz",
      integrity: "sha512-ZmFrZQ==",
      ...overrides,
    },
  },
});

test("lock policy accepts a registry dependency with integrity metadata", () => {
  assert.doesNotThrow(() => verifyDependencyLock(fixture()));
});

test("lock policy rejects untrusted origins, credentials, links, and missing or invalid integrity", () => {
  for (const resolved of ["https://example.invalid/package", "http://registry.npmjs.org/example",
    "https://user:pass@registry.npmjs.org/example", "https://registry.npmjs.org/example?token=example",
    "git+https://github.com/example/repository"]) {
    assert.throws(() => verifyDependencyLock(fixture({ resolved })), /package origin/);
  }
  assert.throws(() => verifyDependencyLock(fixture({ link: true })), /registry package/);
  assert.throws(() => verifyDependencyLock(fixture({ integrity: undefined })), /integrity-checked/);
  assert.throws(() => verifyDependencyLock(fixture({ integrity: "not-integrity" })), /integrity metadata/);
});

test("bundled packages are allowed only inside a verified, explicit parent bundle", () => {
  const lock = fixture({ bundleDependencies: ["internal"] });
  lock.packages["node_modules/example/node_modules/internal"] = { inBundle: true };
  assert.doesNotThrow(() => verifyDependencyLock(lock));
  lock.packages["node_modules/example"].bundleDependencies = [];
  assert.throws(() => verifyDependencyLock(lock), /Unverified bundled dependency/);
});
