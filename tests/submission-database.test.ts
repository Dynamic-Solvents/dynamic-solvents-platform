import assert from "node:assert/strict";
import test from "node:test";
import { submissionFixture } from "./support/submission-fixture";

test("job receipts replay normalized input, roll back failed work, and retain authorization and user scope", async () => {
  const f = await submissionFixture(); const { db, actor, backup, input } = f;
  try {
    const key = crypto.randomUUID();
    const submit = async (id: string, payload: unknown = input, member = actor) =>
      (await db.query<{ value: { replayed: boolean; job: { id: string } } }>("select public.submit_operations_job($1,$2,$3) value", [member, id, payload])).rows[0].value;
    const first = await submit(key);
    const replay = await submit(key, { ...input, clientName: " Synthetic ", handlingRequirements: ["reefer", "bonded", "reefer"], customerReference: "" });
    assert.equal(first.replayed, false); assert.equal(replay.replayed, true); assert.equal(replay.job.id, first.job.id);
    await assert.rejects(submit(key, { ...input, cargoSummary: "Different cargo" }), { code: "PT409" });
    const totals = (await db.query<{ jobs: number; movements: number; stops: number; audits: number }>(`select
      (select count(*)::int from operations_jobs) jobs, (select count(*)::int from operations_movements) movements,
      (select count(*)::int from operations_stops) stops, (select count(*)::int from audit_events) audits`)).rows[0];
    assert.deepEqual(totals, { jobs: 1, movements: 1, stops: 2, audits: 1 });
    assert.notEqual((await submit(crypto.randomUUID())).job.id, first.job.id, "identical content may be a new intended job");
    assert.notEqual((await submit(key, input, backup)).job.id, first.job.id, "a different user cannot obtain another user's receipt");
    const failedKey = crypto.randomUUID();
    await assert.rejects(submit(failedKey, { ...input, stops: [input.stops[0]] }), /at least two stops/i);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from private.submission_receipts where submission_id=$1", [failedKey])).rows[0].n, 0);
    assert.equal((await submit(failedKey)).replayed, false, "a rolled-back submission can be corrected and retried");
    await db.query("update organization_memberships set is_active=false where id=$1", [actor]);
    await assert.rejects(submit(key), { code: "42501" });
    await db.exec("grant usage on schema private to authenticated; set role authenticated");
    await assert.rejects(db.query("select * from private.submission_receipts"), /permission denied/i);
    await assert.rejects(submit(key), /permission denied/i);
  } finally { await db.close(); }
});

test("charge replay creates one monetary record and keeps verified job-source gates for new submissions", async () => {
  const f = await submissionFixture(); const { db, actor, input, org } = f;
  try {
    const job = (await db.query<{ value: { id: string } }>("select create_operations_job($1,$2) value", [actor, input])).rows[0].value.id;
    const doc = crypto.randomUUID();
    await db.query("insert into source_documents(id,organization_id,source,status,scan_status) values($1,$2,'manual','verified','clean')", [doc, org]);
    await db.query("select link_operations_document($1,$2,$3)", [actor, job, doc]);
    const key = crypto.randomUUID();
    const submit = async (id = key, amount = 1250, currency = "ZAR", description = "Sourced charge") =>
      (await db.query<{ value: { id: string; replayed: boolean } }>("select submit_operations_charge($1,$2,$3,null,$4,$5,$6,$7) value", [actor, id, job, amount, currency, doc, description])).rows[0].value;
    const first = await submit(); const replay = await submit(key, 1250, " zar ", " Sourced charge ");
    assert.equal(replay.id, first.id); assert.equal(replay.replayed, true);
    await assert.rejects(submit(key, 1251), { code: "PT409" });
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from operations_internal_charges")).rows[0].n, 1);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from audit_events where event_type='operations_charge.recorded'")).rows[0].n, 1);
    await db.query("update source_documents set status='received' where id=$1", [doc]);
    assert.equal((await submit()).replayed, true, "replay must not re-run a historical monetary write");
    const rejectedKey = crypto.randomUUID();
    await assert.rejects(submit(rejectedKey), /verified source document/i);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from private.submission_receipts where submission_id=$1", [rejectedKey])).rows[0].n, 0);
    await db.query("update source_documents set status='verified' where id=$1", [doc]);
    assert.equal((await submit(rejectedKey)).replayed, false);
  } finally { await db.close(); }
});

test("client request acceptance and publication replay remain scoped, require AAL2, and never regrant a revoked share", async () => {
  const f = await submissionFixture(); const { db, org, otherOrg, client, clientUser, member, actor, user, input } = f;
  try {
    const key = crypto.randomUUID();
    const request = async (id = key, details = "Confirmed transport instruction", operator = org) =>
      (await db.query<{ value: { request: { id: string }; replayed: boolean } }>("select submit_client_request($1,$2,$3,$4,$5,$6) value", [clientUser, operator, client, id, "REF-1", details])).rows[0].value;
    const first = await request();
    assert.equal((await request(key, " Confirmed transport instruction ")).request.id, first.request.id);
    await assert.rejects(request(key, "Different transport instruction"), { code: "PT409" });
    await assert.rejects(request(key, "Confirmed transport instruction", otherOrg), { code: "42501" });
    await db.query("update client_memberships set is_active=false,revoked_at=now() where id=$1", [member]);
    await assert.rejects(request(), { code: "42501" });
    await db.query("update client_memberships set is_active=true,revoked_at=null where id=$1", [member]);
    const job = (await db.query<{ value: { id: string } }>("select create_operations_job($1,$2) value", [actor, input])).rows[0].value.id;
    await db.query("select command_operations_job($1,$2,1,'accept')", [actor, job]);
    const document = crypto.randomUUID();
    await db.query("insert into source_documents(id,organization_id,source,status,scan_status) values($1,$2,'manual','verified','clean')", [document, org]);
    await db.query("select link_operations_document($1,$2,$3)", [actor, job, document]);
    await db.exec("grant usage on schema auth to authenticated; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
    await db.exec("select set_config('request.jwt.claim.aal','aal1',false)");
    const publish = async (id: string, command: string, payload: unknown) =>
      (await db.query<{ value: { id: string; replayed: boolean } }>("select submit_client_publication($1,$2,$3,$4) value", [actor, id, command, payload])).rows[0].value;
    const linkKey = crypto.randomUUID(), link = { jobId: job, clientId: client, requestId: first.request.id };
    await assert.rejects(publish(linkKey, "link_job", link), /authenticator required/i);
    await db.exec("select set_config('request.jwt.claim.aal','aal2',false)");
    assert.equal((await publish(linkKey, "link_job", link)).replayed, false);
    assert.equal((await publish(linkKey, "link_job", link)).replayed, true, "accepted business requests must replay without a status conflict");
    await db.exec("select set_config('request.jwt.claim.aal','aal1',false)");
    await assert.rejects(publish(linkKey, "link_job", link), /authenticator required/i);
    await db.exec("select set_config('request.jwt.claim.aal','aal2',false)");
    const milestoneKey = crypto.randomUUID();
    const milestone = { jobId: job, label: "Confirmed arrival", confirmedEtaAt: "2026-10-07T08:00:00Z" };
    await publish(milestoneKey, "milestone", milestone);
    assert.equal((await publish(milestoneKey, "milestone", { ...milestone, label: " Confirmed arrival ", confirmedEtaAt: "2026-10-07T10:00:00+02:00" })).replayed, true);
    const shareKey = crypto.randomUUID(), revokeKey = crypto.randomUUID();
    const share = { jobId: job, documentId: document, displayName: "Approved proof.pdf" };
    const shared = await publish(shareKey, "share", share);
    const revoke = { jobId: job, shareId: shared.id };
    await publish(revokeKey, "revoke_share", revoke);
    assert.equal((await publish(shareKey, "share", share)).replayed, true);
    assert.equal((await publish(revokeKey, "revoke_share", revoke)).replayed, true);
    await assert.rejects(publish(shareKey, "share", { ...share, displayName: "Another name.pdf" }), { code: "PT409" });
    await db.exec("reset role");
    const revoked = (await db.query<{ revoked_at: string | null }>("select revoked_at from client_document_shares where id=$1", [shared.id])).rows[0].revoked_at;
    assert.ok(revoked, "a delayed replay must not restore document access");
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from client_requests")).rows[0].n, 1);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from client_job_updates")).rows[0].n, 1);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from audit_events where event_type='client.share'")).rows[0].n, 1);
    assert.equal((await db.query<{ status: string; job_id: string }>("select status,job_id from client_requests where id=$1", [first.request.id])).rows[0].job_id, job);
    await db.query("update source_documents set scan_status='quarantined' where id=$1", [document]);
    await db.exec("set role authenticated");
    await assert.rejects(publish(crypto.randomUUID(), "share", share), /verified clean document/i);
    assert.equal((await publish(shareKey, "share", share)).replayed, true);
  } finally { await db.close(); }
});
