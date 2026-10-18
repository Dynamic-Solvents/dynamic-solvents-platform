import assert from "node:assert/strict";
import test from "node:test";
import { canonicalRoleDatabase } from "./support/canonical-role-fixture";

const through = "20261017200000_outsourcing_proposals.sql";

test("outsourcing requires verified evidence, exact Director decisions, tenant scope and atomic idempotent history", async () => {
  const db = await canonicalRoleDatabase({ through });
  try {
    const org = crypto.randomUUID(), otherOrg = crypto.randomUUID();
    await db.query("insert into organizations(id,name,slug) values($1,'Operator','outsourcing-test'),($2,'Other','outsourcing-other')", [org, otherOrg]);
    const ids = Object.fromEntries(["administrator", "director", "coordinator", "driver", "outsider"].map(role => [role, { user: crypto.randomUUID(), member: crypto.randomUUID() }]));
    for (const [role, identity] of Object.entries(ids)) {
      await db.query("insert into auth.users(id,email) values($1,$2)", [identity.user, `${role}@example.test`]);
      await db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,$4,'Test member')", [identity.member, role === "outsider" ? otherOrg : org, identity.user, role === "outsider" ? "director" : role]);
    }
    const { administrator: admin, director, coordinator, driver, outsider } = ids;
    const submit = async (actor: string, input: object, key = crypto.randomUUID()) => (await db.query<{ result: { id: string; replayed: boolean } }>("select submit_outsourcing($1,$2,$3) result", [actor, key, input])).rows[0].result;
    // Browser API roles cannot invoke commands or inspect private cost records.
    await db.exec("set role authenticated");
    await assert.rejects(db.query("select * from operations_partners"), /permission denied/);
    await assert.rejects(submit(director.member, { action: "partner", name: "Not allowed" }), /permission denied/);
    await db.exec("reset role");
    await assert.rejects(submit(driver.member, { action: "partner", name: "Not allowed" }), /Staff access required/);
    const partnerInput = { action: "partner", name: "Test haulier", contactName: "Test contact", email: "contact@example.test" };
    const partnerKey = crypto.randomUUID();
    const partner = await submit(coordinator.member, partnerInput, partnerKey);
    assert.equal(partner.replayed, false);
    assert.deepEqual(await submit(coordinator.member, partnerInput, partnerKey), { ...partner, replayed: true });
    await assert.rejects(submit(coordinator.member, { ...partnerInput, name: "Changed name" }, partnerKey), /Submission input conflict/);
    const jobInput = { clientName: "Test client", serviceType: "bulk", direction: "domestic", cargoSummary: "Cargo", handlingRequirements: [],
      primaryOwnerId: coordinator.member, backupOwnerId: admin.member,
      stops: [{ type: "pickup", name: "Depot", address: "Depot address" }, { type: "delivery", name: "Destination", address: "Destination address" }] };
    const job = (await db.query<{ result: { id: string } }>("select create_operations_job($1,$2) result", [coordinator.member, jobInput])).rows[0].result;
    const movement = (await db.query<{ id: string }>("select id from operations_movements where job_id=$1", [job.id])).rows[0].id;
    const document = crypto.randomUUID();
    await db.query(`insert into source_documents(id,organization_id,source,idempotency_key,size_bytes,original_filename,mime_type,storage_bucket,storage_path,sha256_hex,status,scan_status)
      values($1,$2,'manual','test-quote',100,'quote.pdf','application/pdf','shipment-documents','test/quote.pdf',$3,'received','quarantined')`, [document, org, "a".repeat(64)]);
    const proposalInput = { action: "create", partnerId: partner.id, movementId: movement, sourceDocumentId: document,
      amountMinor: 480000, currency: "ZAR", requestedPickup: "2026-10-19T07:00:00.000Z", scope: "Transport eight pallets to destination", changeSummary: "Initial quoted appointment" };
    await assert.rejects(submit(coordinator.member, proposalInput), /Verified partner required/);
    await assert.rejects(submit(coordinator.member, { action: "verify_partner", id: partner.id }), /Administrator required/);
    await submit(admin.member, { action: "verify_partner", id: partner.id });
    await assert.rejects(submit(coordinator.member, proposalInput), /verified quotation linked/);
    await db.query("update source_documents set status='verified',scan_status='clean',verified_at=now(),verified_by_membership_id=$1,scanned_at=now() where id=$2", [admin.member, document]);
    await assert.rejects(submit(coordinator.member, proposalInput), /verified quotation linked/);
    await db.query("insert into operations_job_documents(organization_id,job_id,document_id,linked_by) values($1,$2,$3,$4)", [org, job.id, document, admin.member]);
    const createKey = crypto.randomUUID(), proposal = await submit(coordinator.member, proposalInput, createKey);
    assert.deepEqual(await submit(coordinator.member, proposalInput, createKey), { ...proposal, replayed: true });
    const decision = { action: "approve", id: proposal.id, revision: 1, note: "Quoted movement reviewed" };
    for (const actor of [admin.member, coordinator.member]) await assert.rejects(submit(actor, decision), /Director approval required/);
    await assert.rejects(submit(outsider.member, decision), /Proposal changed/);
    await assert.rejects(submit(director.member, { ...decision, revision: 2 }), /Proposal changed/);
    await assert.rejects(submit(director.member, { action: "approve", id: proposal.id, note: "Missing revision" }), /Proposal changed/);
    await assert.rejects(submit(coordinator.member, { ...proposalInput, action: "revise", id: proposal.id, revision: null }), /Proposal changed/);
    await db.query("update operations_partners set active=false where id=$1", [partner.id]);
    await assert.rejects(submit(director.member, decision), /verified/i);
    await db.query("update operations_partners set active=true where id=$1", [partner.id]);
    await db.query("delete from operations_job_documents where job_id=$1 and document_id=$2", [job.id, document]);
    await assert.rejects(submit(director.member, decision), /quotation|Movement unavailable/i);
    await db.query("insert into operations_job_documents(organization_id,job_id,document_id,linked_by) values($1,$2,$3,$4)", [org, job.id, document, admin.member]);
    await db.query("update operations_movements set status='cancelled' where id=$1", [movement]);
    await assert.rejects(submit(director.member, decision), /Movement unavailable/);
    await db.query("update operations_movements set status='planned' where id=$1", [movement]);
    await db.query("update source_documents set status='received',scan_status='rejected',verified_at=null,verified_by_membership_id=null where id=$1", [document]);
    await assert.rejects(submit(director.member, decision), /verified/i);
    await db.query("update source_documents set status='verified',scan_status='clean',verified_at=now(),verified_by_membership_id=(select id from organization_memberships where role='administrator' limit 1) where id=$1", [document]);
    const decisionKey = crypto.randomUUID();
    const approved = await submit(director.member, decision, decisionKey);
    assert.deepEqual(await submit(director.member, decision, decisionKey), { ...approved, replayed: true });
    await assert.rejects(submit(director.member, decision), /Proposal changed/);
    const reviseKey = crypto.randomUUID(), revisedInput = { ...proposalInput, action: "revise", id: proposal.id, revision: 1, amountMinor: 500000, changeSummary: "Pickup charge updated" };
    await submit(coordinator.member, revisedInput, reviseKey);
    await assert.rejects(submit(director.member, decision), /Proposal changed/);
    const revised = (await db.query<{ revision: number; status: string; decided_by: string | null }>("select revision,status,decided_by from operations_outsourcing where id=$1", [proposal.id])).rows[0];
    assert.deepEqual(revised, { revision: 2, status: "awaiting_review", decided_by: null });
    await assert.rejects(submit(director.member, { action: "request_changes", id: proposal.id, revision: 2, note: "" }), /reason is required/);
    await submit(director.member, { action: "request_changes", id: proposal.id, revision: 2, note: "Clarify pickup charges" });
    const history = (await db.query<{ revision: number; action: string }>("select revision,action from operations_outsourcing_history where proposal_id=$1 order by created_at,id", [proposal.id])).rows;
    assert.equal(history.length, 4);
    assert.deepEqual(history.map(row => `${row.revision}:${row.action}`).sort(), ["1:approve", "1:create", "2:request_changes", "2:revise"]);
    const count = (await db.query<{ n: number }>("select count(*)::int n from audit_events where event_type like 'outsourcing.%'")).rows[0].n;
    assert.equal(count, 6); // partner, verification, create, approve, revise, changes
    const originalApproval = (await db.query<{ snapshot: { amount_minor: number; revision: number; decided_by: string } }>(
      "select snapshot from operations_outsourcing_history where proposal_id=$1 and action='approve' and revision=1", [proposal.id])).rows[0].snapshot;
    assert.equal(originalApproval.amount_minor, 480000);
    assert.equal(originalApproval.revision, 1);
    assert.equal(originalApproval.decided_by, director.member);
    await assert.rejects(db.query("update operations_outsourcing_history set action='forged' where proposal_id=$1", [proposal.id]), /append.only|immutable|not allowed/i);
    await assert.rejects(db.query("delete from operations_outsourcing_history where proposal_id=$1", [proposal.id]), /append.only|immutable|not allowed/i);
    await submit(coordinator.member, { ...revisedInput, revision: 2, changeSummary: "Final pickup clarification" });
    const rollbackKey = crypto.randomUUID(), finalDecision = { ...decision, revision: 3 };
    await db.exec(`create function private.test_fail_outsourcing_audit() returns trigger language plpgsql as $$begin
      if new.event_type='outsourcing.approve' then raise exception 'Test audit unavailable'; end if; return new; end $$;
      create trigger test_fail_outsourcing_audit before insert on public.audit_events for each row execute function private.test_fail_outsourcing_audit();`);
    await assert.rejects(submit(director.member, finalDecision, rollbackKey), /Test audit unavailable/);
    assert.equal((await db.query<{ status: string }>("select status from operations_outsourcing where id=$1", [proposal.id])).rows[0].status, "awaiting_review");
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from operations_outsourcing_history where proposal_id=$1", [proposal.id])).rows[0].n, 5);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from private.submission_receipts where submission_id=$1", [rollbackKey])).rows[0].n, 0);
    await db.exec("drop trigger test_fail_outsourcing_audit on public.audit_events");
    await submit(director.member, finalDecision, rollbackKey);
    await assert.rejects(db.query("select issue_movement_access($1,$2,$3,$4)", [director.member, director.user, { assigneeType: "subcontractor", movementId: movement }, "b".repeat(64)]), /Director approval workflow/);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from movement_access where movement_id=$1", [movement])).rows[0].n, 0);
    assert.equal((await db.query<{ status: string }>("select status from operations_movements where id=$1", [movement])).rows[0].status, "planned");
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from notification_outbox")).rows[0].n, 0);
  } finally { await db.close(); }
});
