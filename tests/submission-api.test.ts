import assert from "node:assert/strict";
import test from "node:test";
import { parseCreateJobInput } from "../lib/operations/job-input";
import { handleSubmission, parseChargeSubmission, parseClientInvitationSubmission, parseClientPublicationSubmission, parseClientRequestSubmission, submissionKey } from "../lib/operations/submissions";
import { submissionFixture } from "./support/submission-fixture";

function request(key: string | null, body: unknown) {
  return new Request("https://workspace.example/api/submission", { method: "POST", headers: {
    "content-type": "application/json", ...(key ? { "Idempotency-Key": key } : {}),
  }, body: JSON.stringify(body) });
}

function responseBody(response: Response) {
  return response.json() as Promise<{ code?: string; replayed?: boolean }>;
}

test("the POST boundary rejects invalid keys, input and unbounded bodies before executing a command", async () => {
  let calls = 0;
  const options = { maxBytes: 4096, parse: parseClientRequestSubmission, resultKey: "request" as const,
    failureMessage: "Failed", execute: async () => { calls++; return { data: null, error: null }; } };
  for (const key of [null, "not-a-key", `${crypto.randomUUID()},${crypto.randomUUID()}`]) {
    const response = await handleSubmission(request(key, {}), options);
    assert.equal(response.status, 400); assert.equal((await responseBody(response)).code, "INVALID_SUBMISSION_KEY");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
  }
  const validKey = crypto.randomUUID();
  assert.equal(submissionKey(request(validKey.toUpperCase(), {})), validKey);
  assert.equal((await handleSubmission(request(validKey, { reference: "R", details: "short" }), options)).status, 400);
  assert.equal((await handleSubmission(request(validKey, { reference: "R", details: "x".repeat(5000) }), options)).status, 413);
  assert.equal(calls, 0);
});

test("submission parsers normalize currency, identifiers and instants without confusing a business request ID with the key", () => {
  const jobId = crypto.randomUUID(), documentId = crypto.randomUUID(), requestId = crypto.randomUUID();
  const charge = parseChargeSubmission({ jobId: jobId.toUpperCase(), sourceDocumentId: documentId, amountMinor: 1250, currency: " zar ", description: " Sourced charge " });
  assert.equal(charge.jobId, jobId); assert.equal(charge.currency, "ZAR"); assert.equal(charge.description, "Sourced charge");
  assert.equal(charge.movementId, null); assert.equal(charge.supersedesId, null);
  assert.throws(() => parseChargeSubmission({ ...charge, amountMinor: 1.5, sourceDocumentId: documentId }));
  const publication = parseClientPublicationSubmission({ command: "link_job", jobId, clientId: crypto.randomUUID(), requestId });
  assert.equal(publication.payload.requestId, requestId);
  const milestone = parseClientPublicationSubmission({ command: "milestone", jobId, label: " Confirmed ", confirmedEtaAt: "2026-10-07T10:00:00+02:00" });
  assert.equal(milestone.payload.confirmedEtaAt, "2026-10-07T08:00:00.000Z");
  assert.throws(() => parseClientPublicationSubmission({ command: "milestone", jobId, label: "Confirmed", confirmedEtaAt: "2026-10-07T08:00:00" }), /time zone/i);
  const invitation = parseClientInvitationSubmission({ clientId: jobId.toUpperCase(), email: " Person@Example.test ", role: "viewer" });
  assert.deepEqual(invitation, { clientId: jobId, email: "person@example.test", role: "viewer" });
  assert.throws(() => parseClientInvitationSubmission({ ...invitation, role: "administrator" }), /access role/i);
  assert.throws(() => parseClientInvitationSubmission({ ...invitation, email: "invalid-address" }), /email/i);
});

test("a lost HTTP response after commit is safely retried and changed input produces a distinct 409", async () => {
  const f = await submissionFixture(); const { db, actor, input } = f;
  try {
    const key = crypto.randomUUID(); let loseResponse = true;
    const options = { maxBytes: 32768, parse: parseCreateJobInput, resultKey: "job" as const, failureMessage: "Job conflict",
      execute: async (payload: unknown, id: string) => {
        try {
          const data = (await db.query<{ value: unknown }>("select submit_operations_job($1,$2,$3) value", [actor, id, payload])).rows[0].value;
          if (loseResponse) { loseResponse = false; throw new TypeError("Response lost after commit"); }
          return { data, error: null };
        } catch (error) { return { data: null, error }; }
      } };
    const lost = await handleSubmission(request(key, input), options);
    assert.equal(lost.status, 503); assert.equal((await responseBody(lost)).code, "SUBMISSION_UNCONFIRMED");
    const recovered = await handleSubmission(request(key, input), options);
    assert.equal(recovered.status, 200); assert.equal((await responseBody(recovered)).replayed, true);
    const changed = await handleSubmission(request(key, { ...input, cargoSummary: "Changed" }), options);
    assert.equal(changed.status, 409); assert.equal((await responseBody(changed)).code, "IDEMPOTENCY_CONFLICT");
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from operations_jobs")).rows[0].n, 1);
    const created = await handleSubmission(request(crypto.randomUUID(), input), options);
    assert.equal(created.status, 201); assert.equal((await responseBody(created)).replayed, false);
  } finally { await db.close(); }
});

test("a successful transport without a confirmed receipt is not acknowledged as a saved submission", async () => {
  const response = await handleSubmission(request(crypto.randomUUID(), { reference: "R", details: "Transport instruction" }), {
    maxBytes: 4096, parse: parseClientRequestSubmission, resultKey: "request", failureMessage: "Failed",
    execute: async () => ({ data: {}, error: null }),
  });
  assert.equal(response.status, 503); assert.equal((await responseBody(response)).code, "SUBMISSION_UNCONFIRMED");
});

test("current authority, replaced invitations and business conflicts produce distinct retry outcomes", async () => {
  const expected = [
    ["42501", 403, "ACCESS_REQUIRED"], ["PT410", 410, "INVITATION_SUPERSEDED"],
    ["P0002", 409, "COMMAND_CONFLICT"], ["PT400", 400, "INVALID_INPUT"],
  ] as const;
  for (const [databaseCode, status, responseCode] of expected) {
    const response = await handleSubmission(request(crypto.randomUUID(), { reference: "R", details: "Transport instruction" }), {
      maxBytes: 4096, parse: parseClientRequestSubmission, resultKey: "request", failureMessage: "Business conflict",
      execute: async () => ({ data: null, error: { code: databaseCode } }),
    });
    assert.equal(response.status, status); assert.equal((await responseBody(response)).code, responseCode);
  }
});
