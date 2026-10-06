import assert from "node:assert/strict";
import test from "node:test";
import { clientInvitationFixture } from "./support/client-invitation-fixture";

type Receipt = { id: string; invited: boolean; replayed: boolean; status: "active" | "pending"; deliveryStatus: "queued" };
type Reservation = { state: "acquired" | "busy" | "replayed"; lease?: string; result?: Receipt };
type Claim = { id: string; lease_token: string; token_hash: string | null; account_confirmed: boolean };

test("client invitation generation is reserved; finalization atomically queues one tracked entitlement and a safe replay", async () => {
  const f = await clientInvitationFixture(); const { db, actor, client, invitedUser } = f;
  try {
    const key = crypto.randomUUID(), secondKey = crypto.randomUUID();
    const reserve = async (id = key, role = "viewer") => (await db.query<{ value: Reservation }>(
      "select reserve_client_invitation_generation($1,$2,$3,'new@example.test',$4::client_membership_role) value", [actor, id, client, role])).rows[0].value;
    const reserved = await reserve(); assert.equal(reserved.state, "acquired");
    assert.equal((await reserve()).state, "busy"); assert.equal((await reserve(secondKey)).state, "busy");
    await assert.rejects(reserve(key, "client_admin"), { code: "PT409" });
    const finish = async (token: string | null = "hashed-test-token") => (await db.query<{ value: Receipt }>(
      "select finalize_client_invitation_generation($1,$2,$3,'new@example.test','viewer',$4,false,$5,'invite',$6) value",
      [actor, key, client, invitedUser, token, reserved.lease])).rows[0].value;
    await assert.rejects(finish(null), { code: "PT400" });
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from client_memberships where user_id=$1", [invitedUser])).rows[0].n, 0);
    const receipt = await finish(); assert.deepEqual({ ...receipt, id: undefined }, { id: undefined, invited: true, replayed: false, status: "pending", deliveryStatus: "queued" });
    assert.equal((await finish()).replayed, true); assert.equal((await reserve()).result?.id, receipt.id);
    const totals = (await db.query<{ invitations: number; members: number; deliveries: number; audits: number }>(`select
      (select count(*)::int from client_invitations) invitations,
      (select count(*)::int from client_memberships where user_id='${invitedUser}') members,
      (select count(*)::int from client_invitation_delivery) deliveries,
      (select count(*)::int from audit_events where event_type='client.invitation_queued') audits`)).rows[0];
    assert.deepEqual(totals, { invitations: 1, members: 1, deliveries: 1, audits: 1 });
    await db.query("update client_memberships set is_active=false,revoked_at=now() where user_id=$1", [invitedUser]);
    assert.equal((await reserve()).state, "replayed"); assert.equal((await finish()).replayed, true);
    assert.equal((await db.query<{ is_active: boolean }>("select is_active from client_memberships where user_id=$1", [invitedUser])).rows[0].is_active, false, "lost-response replay cannot reactivate revoked access");
    assert.equal((await db.query("select * from claim_client_invitation_delivery()" )).rows.length, 0, "revoked membership prevents delivery");
    assert.equal((await db.query<{ delivery_status: string; token_hash: string | null }>("select delivery_status,token_hash from client_invitation_delivery")).rows[0].token_hash, null);
  } finally { await db.close(); }
});

test("an abandoned client invitation lease can be replaced, while the old request can neither finalize nor regrant", async () => {
  const f = await clientInvitationFixture(); const { db, actor, client, invitedUser } = f;
  try {
    const stale = crypto.randomUUID(), replacement = crypto.randomUUID();
    const reserve = async (key: string) => (await db.query<{ value: Reservation }>("select reserve_client_invitation_generation($1,$2,$3,'new@example.test','viewer') value", [actor, key, client])).rows[0].value;
    const first = await reserve(stale);
    await db.query("update private.client_invitation_generation set lease_until=now()-interval '1 second' where submission_id=$1", [stale]);
    const current = await reserve(replacement); assert.equal(current.state, "acquired");
    await assert.rejects(reserve(stale), { code: "PT410" });
    await assert.rejects(db.query("select finalize_client_invitation_generation($1,$2,$3,'new@example.test','viewer',$4,false,'hash','invite',$5)", [actor, stale, client, invitedUser, first.lease]), { code: "40001" });
    await db.query("select finalize_client_invitation_generation($1,$2,$3,'new@example.test','viewer',$4,false,'hash','invite',$5)", [actor, replacement, client, invitedUser, current.lease]);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from client_invitations")).rows[0].n, 1);
  } finally { await db.close(); }
});

test("pending client access requires verified password setup, acceptance is repeatable, and revocation stays effective", async () => {
  const f = await clientInvitationFixture(); const { db, actor, client, invitedUser, clientUser } = f;
  try {
    const key = crypto.randomUUID();
    const reservation = (await db.query<{ value: Reservation }>("select reserve_client_invitation_generation($1,$2,$3,'new@example.test','viewer') value", [actor, key, client])).rows[0].value;
    await db.query("select finalize_client_invitation_generation($1,$2,$3,'new@example.test','viewer',$4,false,'hash','invite',$5)", [actor, key, client, invitedUser, reservation.lease]);
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [invitedUser]);
    assert.equal((await db.query<{ ready: boolean }>("select private.has_active_client_membership($1) ready", [client])).rows[0].ready, false);
    await assert.rejects(db.query("select accept_client_invitation()"), { code: "42501" });
    await db.exec("reset role"); await db.query("update auth.users set email_confirmed_at=now() where id=$1", [invitedUser]);
    await db.exec("set role authenticated"); await assert.rejects(db.query("select accept_client_invitation()"), { code: "42501" });
    await db.exec("reset role"); await db.query("update auth.users set encrypted_password='test-hash' where id=$1", [invitedUser]);
    await db.query("update auth.users set email='changed@example.test' where id=$1", [invitedUser]);
    await db.exec("set role authenticated");
    assert.equal((await db.query<{ ready: boolean }>("select private.has_active_client_membership($1) ready", [client])).rows[0].ready, false, "email changes cannot bypass pending setup");
    await db.exec("reset role"); await db.query("update auth.users set email='new@example.test' where id=$1", [invitedUser]);
    await db.exec("set role authenticated");
    assert.equal((await db.query<{ n: number }>("select accept_client_invitation() n")).rows[0].n, 1);
    assert.equal((await db.query<{ n: number }>("select accept_client_invitation() n")).rows[0].n, 1, "parallel workspace reads can reuse an acceptance");
    assert.equal((await db.query<{ ready: boolean }>("select private.has_active_client_membership($1) ready", [client])).rows[0].ready, true);
    await db.exec("reset role"); await db.query("update client_memberships set is_active=false,revoked_at=now() where user_id=$1", [invitedUser]);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from audit_events where event_type='client.invitation_accepted'")).rows[0].n, 1, "repeated acceptance produces one audit event");
    await db.exec("set role authenticated");
    assert.equal((await db.query<{ n: number }>("select accept_client_invitation() n")).rows[0].n, 0);
    assert.equal((await db.query<{ ready: boolean }>("select private.has_active_client_membership($1) ready", [client])).rows[0].ready, false);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [clientUser]);
    assert.equal((await db.query<{ ready: boolean }>("select private.has_active_client_membership($1) ready", [client])).rows[0].ready, true, "existing members without invitation tracking retain their scope");
  } finally { await db.close(); }
});

test("confirmed accounts queue a plain notice and delivery finish refuses expired, revoked or stale authority", async () => {
  const f = await clientInvitationFixture(); const { db, actor, client, confirmedUser } = f;
  try {
    const key = crypto.randomUUID();
    const reservation = (await db.query<{ value: Reservation }>("select reserve_client_invitation_generation($1,$2,$3,'confirmed@example.test','client_admin') value", [actor, key, client])).rows[0].value;
    const receipt = (await db.query<{ value: Receipt }>("select finalize_client_invitation_generation($1,$2,$3,'confirmed@example.test','client_admin',$4,true,null,null,$5) value", [actor, key, client, confirmedUser, reservation.lease])).rows[0].value;
    assert.equal(receipt.status, "active");
    let claim = (await db.query<Claim>("select * from claim_client_invitation_delivery()")).rows[0];
    assert.equal(claim.account_confirmed, true); assert.equal(claim.token_hash, null);
    assert.equal((await db.query<{ valid: boolean }>("select validate_client_invitation_delivery($1,$2) valid", [claim.id, claim.lease_token])).rows[0].valid, true);
    await assert.rejects(db.query("select finish_client_invitation_delivery($1,$2,true,'provider')", [claim.id, crypto.randomUUID()]), { code: "40001" });
    await db.query("select finish_client_invitation_delivery($1,$2,false,null)", [claim.id, claim.lease_token]);
    assert.equal((await db.query("select * from claim_client_invitation_delivery()")).rows.length, 0, "failed delivery observes retry backoff");
    await db.exec("update client_invitation_delivery set available_at=now()-interval '1 second'");
    claim = (await db.query<Claim>("select * from claim_client_invitation_delivery()")).rows[0];
    await db.query("update client_memberships set is_active=false,revoked_at=now() where user_id=$1", [confirmedUser]);
    assert.equal((await db.query<{ valid: boolean }>("select validate_client_invitation_delivery($1,$2) valid", [claim.id, claim.lease_token])).rows[0].valid, false);
    assert.equal((await db.query<{ recorded: boolean }>("select finish_client_invitation_delivery($1,$2,true,'provider') recorded", [claim.id, claim.lease_token])).rows[0].recorded, false);
    assert.equal((await db.query<{ delivery_status: string }>("select delivery_status from client_invitation_delivery")).rows[0].delivery_status, "expired");
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from client_invitation_delivery where accepted_at is not null")).rows[0].n, 0);
    await db.query("update client_memberships set is_active=true,revoked_at=null where user_id=$1", [confirmedUser]);
    const newKey = crypto.randomUUID();
    const again = (await db.query<{ value: Reservation }>("select reserve_client_invitation_generation($1,$2,$3,'confirmed@example.test','client_admin') value", [actor, newKey, client])).rows[0].value;
    await db.query("select finalize_client_invitation_generation($1,$2,$3,'confirmed@example.test','client_admin',$4,true,null,null,$5)", [actor, newKey, client, confirmedUser, again.lease]);
    claim = (await db.query<Claim>("select * from claim_client_invitation_delivery()")).rows[0];
    await db.query("update client_invitation_delivery set expires_at=now()-interval '1 second' where id=$1", [claim.id]);
    assert.equal((await db.query<{ recorded: boolean }>("select finish_client_invitation_delivery($1,$2,true,'provider') recorded", [claim.id, claim.lease_token])).rows[0].recorded, false);
    await db.exec("set role authenticated");
    await assert.rejects(db.query("select * from client_invitation_delivery"), /permission denied/i);
    await assert.rejects(db.query("select * from claim_client_invitation_delivery()"), /permission denied/i);
  } finally { await db.close(); }
});
