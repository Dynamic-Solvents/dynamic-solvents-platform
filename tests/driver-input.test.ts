import assert from "node:assert/strict";
import test from "node:test";
import { driverLink, parseDriverReport, parseProof, parseAssignment, randomSecret, sha256 } from "../lib/operations/driver-input";
const id = "11111111-1111-4111-8111-111111111111";
const report = { id, grantId: id, kind: "problem", occurredAt: "2026-09-01T10:00:00+02:00", note: "Access road blocked" };
test("reports retain observed time and require scoped stops and explicit temperature units", () => {
  assert.equal(parseDriverReport(report).occurredAt, "2026-09-01T08:00:00.000Z");
  assert.throws(() => parseDriverReport({ ...report, kind: "arrived" }));
  assert.throws(() => parseDriverReport({ ...report, kind: "reefer_check", temperature: 0 }));
  assert.equal(parseDriverReport({ ...report, kind: "reefer_check", temperature: 0, unit: "C" }).temperature, 0);
  assert.throws(() => parseDriverReport({ ...report, note: "" }));
  assert.throws(() => parseDriverReport({ ...report, kind: "close" }));
});
test("proof validation checks bytes, type, and bounded content", () => {
  assert.throws(() => parseProof({ base64: btoa("<script>bad</script>"), mime: "image/jpeg" }));
  assert.throws(() => parseProof({ base64: btoa("%PDF-1.7"), mime: "image/jpeg" }));
  assert.throws(() => parseProof({ base64: btoa("%PDF-"+"x".repeat(2*1024*1024)), mime: "application/pdf" }));
  assert.equal(parseProof({ base64: btoa("%PDF-1.7"), mime: "application/pdf" })?.mime, "application/pdf");
});
test("assignment validity is bounded and internal drivers require an identity", () => {
  const a = { movementId: id, expectedVersion: 1, expiresAt: new Date(Date.now()+3600000).toISOString(), assigneeType: "subcontractor", assigneeName: "Synthetic Haulier", vehicleReference: "TEST-1", operationsContact: "Call operations" };
  assert.equal(parseAssignment(a).driverMembershipId, null);
  assert.throws(() => parseAssignment({ ...a, assigneeType: "driver" }));
  assert.throws(() => parseAssignment({ ...a, expiresAt: new Date(Date.now()+10*86400000).toISOString() }));
});
test("bearer secrets have 256-bit entropy and only their hashes are persisted", async () => {
  const a = randomSecret(), b = randomSecret();
  assert.match(a, /^[a-f0-9]{64}$/); assert.notEqual(a,b); assert.notEqual(await sha256(a),a);
  assert.equal(await sha256("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
});

test("driver links reach the legacy app until the WP-5 page is switched on", () => {
  const secret = "a".repeat(64), origin = "https://dynamicsolvents.co.za";
  assert.equal(driverLink(origin, secret, {}), `${origin}/driver/#${secret}`);
  assert.equal(driverLink(origin, secret, { DRIVER_WORKSPACE_ENABLED: "1" }), `${origin}/driver/${secret}`);
});
