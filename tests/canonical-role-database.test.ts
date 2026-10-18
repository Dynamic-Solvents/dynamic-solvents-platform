import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { canonicalRoleDatabase } from "./support/canonical-role-fixture";

test("canonical roles retain MFA, admin-only grants, last-admin protection, scoped policies and block unapproved outsourcing", async () => {
  const db = await canonicalRoleDatabase();
  try {
    const org = crypto.randomUUID(), otherOrg = crypto.randomUUID();
    await db.query("insert into organizations(id,name,slug) values($1,'Test operator','test-operator'),($2,'Other operator','other-operator')", [org, otherOrg]);
    const ids = Object.fromEntries(["administrator", "director", "coordinator", "driver"].map(role => [role, { user: crypto.randomUUID(), member: crypto.randomUUID() }]));
    for (const [role, identity] of Object.entries(ids)) {
      await db.query("insert into auth.users(id,email) values($1,$2)", [identity.user, `${role}@example.test`]);
      await db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,$4,'Test member')", [identity.member, org, identity.user, role]);
    }
    const admin = ids.administrator, director = ids.director, coordinator = ids.coordinator;
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [director.user]);
    await db.exec("set role authenticated; select set_config('request.jwt.claim.aal','aal1',false)");
    assert.equal((await db.query<{ ok: boolean }>("select private.has_org_role($1,array['director']::portal_role[]) ok", [org])).rows[0].ok, false);
    await db.exec("select set_config('request.jwt.claim.aal','aal2',false)");
    assert.equal((await db.query<{ ok: boolean }>("select private.has_org_role($1,array['director']::portal_role[]) ok", [org])).rows[0].ok, true);
    assert.equal((await db.query<{ ok: boolean }>("select private.has_org_role($1,array['director']::portal_role[]) ok", [otherOrg])).rows[0].ok, false);
    await assert.rejects(db.query("select grant_staff_membership($1,$2,'new@example.test','director',true,$3)", [admin.member, crypto.randomUUID(), crypto.randomUUID()]), /permission denied/);
    await db.exec("reset role");
    for (const actor of [director.member, coordinator.member]) {
      await assert.rejects(db.query("select grant_staff_membership($1,$2,'new@example.test','director',true,$3)", [actor, crypto.randomUUID(), crypto.randomUUID()]), /Administrator access required/);
      await assert.rejects(db.query("select grant_external_membership($1,$2,'new@example.test','driver','Driver Name',true,$3)", [actor, crypto.randomUUID(), crypto.randomUUID()]), /Manager access required/);
      await assert.rejects(db.query("select reserve_invitation_generation($1,'new@example.test','driver','Driver Name',$2)", [actor, crypto.randomUUID()]), /Invitation access required/);
    }
    await assert.rejects(db.query("select manage_staff_membership($1,$1,'revoke',null,$2)", [admin.member, crypto.randomUUID()]), /last administrator/);
    await assert.rejects(db.query("select grant_external_membership($1,$2,'new@example.test','subcontractor','Partner Name',true,$3)", [admin.member, crypto.randomUUID(), crypto.randomUUID()]), /Invalid external invitation/);
    for (const [role, identity] of Object.entries(ids)) {
      if (role === "driver") continue;
      await assert.rejects(db.query("select issue_movement_access($1,$2,$3,$4)", [identity.member, identity.user, { assigneeType: "subcontractor" }, "a".repeat(64)]), /Director approval workflow/);
    }
    // A canonical Director can now be granted; legacy identities cannot revive.
    const newUser = crypto.randomUUID();
    await db.query("insert into auth.users(id,email) values($1,'new@example.test')", [newUser]);
    await db.query("select grant_staff_membership($1,$2,'new@example.test','director',true,$3)", [admin.member, newUser, crypto.randomUUID()]);
    assert.equal((await db.query<{ role: string }>("select role from organization_memberships where user_id=$1", [newUser])).rows[0].role, "director");
    await assert.rejects(db.query("update organization_memberships set role='portal_admin' where id=$1", [coordinator.member]), /memberships_active_canonical_role/);
    const input = { clientName: "Test client", serviceType: "bulk", direction: "domestic", cargoSummary: "Cargo",
      handlingRequirements: [], primaryOwnerId: coordinator.member, backupOwnerId: admin.member,
      stops: [{ type: "pickup", name: "Depot", address: "Depot address" }, { type: "delivery", name: "Destination", address: "Destination address" }] };
    const submission = crypto.randomUUID();
    const submit = (payload = input) => db.query<{ result: { job: { id: string }; replayed: boolean } }>(
      "select submit_operations_job($1,$2,$3) result", [coordinator.member, submission, payload]);
    const first = (await submit()).rows[0].result, retry = (await submit()).rows[0].result;
    assert.equal(first.replayed, false); assert.equal(retry.replayed, true);
    assert.equal(first.job.id, retry.job.id);
    await assert.rejects(submit({ ...input, cargoSummary: "Different cargo" }), /Submission input conflict/);
    await db.query("select command_operations_job($1,$2,1,'accept')", [coordinator.member, first.job.id]);
    const movement = (await db.query<{ id: string }>("select id from operations_movements where job_id=$1", [first.job.id])).rows[0].id;
    const issued = await db.query<{ result: { id: string } }>("select issue_movement_access($1,$2,$3,$4) result", [coordinator.member, coordinator.user,
      { movementId: movement, expectedVersion: 2, assigneeType: "driver", assigneeName: "Test Driver", driverMembershipId: ids.driver.member,
        vehicleReference: "TEST-001", operationsContact: "Operations contact", expiresAt: new Date(Date.now() + 3600000).toISOString() }, "b".repeat(64)]);
    assert.ok(issued.rows[0].result.id);
    const client = crypto.randomUUID();
    await db.query("insert into client_organizations(id,operator_organization_id,display_name) values($1,$2,'Test client')", [client, org]);
    await assert.rejects(db.query("select reserve_client_invitation_generation($1,$2,$3,'client@example.test','client_admin')", [admin.member, crypto.randomUUID(), client]), /Only the Client access role/);
    const clientReservation = await db.query<{ result: { state: string } }>("select reserve_client_invitation_generation($1,$2,$3,'client@example.test','viewer') result", [admin.member, crypto.randomUUID(), client]);
    assert.equal(clientReservation.rows[0].result.state, "acquired");
    const policy = (await db.query<{ qual: string }>("select qual from pg_policies where tablename='enquiries' and policyname='enquiries_scoped_read'")).rows[0].qual;
    assert.match(policy, /is_current_enquiry_cover/);
    assert.doesNotMatch(policy, /enquiry_triage_config/);
  } finally { await db.close(); }
});


test("migration aborts unexpected active legacy access and leaves historical identities untouched", async () => {
  const db = await canonicalRoleDatabase({ applyCanonical: false });
  try {
    const org = crypto.randomUUID(), user = crypto.randomUUID();
    await db.query("insert into organizations(id,name,slug) values($1,'Test operator','legacy-test')", [org]);
    await db.query("insert into auth.users(id) values($1)", [user]);
    await db.query("insert into organization_memberships(organization_id,user_id,role,display_name) values($1,$2,'portal_admin','Historical admin')", [org, user]);
    const migration = await readFile(new URL("../supabase/migrations/20261017120100_canonical_workspace_access.sql", import.meta.url), "utf8");
    await assert.rejects(db.exec(migration), /Review legacy active memberships/);
    await db.query("update organization_memberships set is_active=false where user_id=$1", [user]);
    await db.exec(migration);
    const history = (await db.query<{ role: string; is_active: boolean }>("select role,is_active from organization_memberships where user_id=$1", [user])).rows[0];
    assert.deepEqual(history, { role: "portal_admin", is_active: false });
    await assert.rejects(db.query("update organization_memberships set is_active=true where user_id=$1", [user]), /memberships_active_canonical_role/);
  } finally { await db.close(); }
});
