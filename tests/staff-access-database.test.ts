import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("staff grants, role changes, and revocation respect organisation and last-admin rules", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create type public.portal_role as enum('administrator','director_manager','operations_controller','coordinator','portal_admin','staff');
      create table public.organizations(id uuid primary key);
      create table public.organization_memberships(
        id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
        user_id uuid not null references auth.users(id), role public.portal_role not null,
        display_name text not null, is_active boolean not null default true, invited_by uuid,
        updated_at timestamptz default now(), unique(organization_id,user_id));
      create table public.staff_invitations(
        id uuid primary key default gen_random_uuid(), organization_id uuid not null,
        canonical_email text not null, requested_role public.portal_role not null,
        invited_user_id uuid not null, invited_by_membership_id uuid not null,
        status text not null default 'pending', unique(organization_id,canonical_email));
      create table public.audit_events(
        id bigint generated always as identity, organization_id uuid, actor_user_id uuid,
        actor_membership_id uuid, event_type text, entity_type text, entity_id uuid,
        request_id uuid, before_state jsonb, after_state jsonb);`);
    const migration = await readFile(new URL("../supabase/migrations/20260923030000_staff_access_management.sql", import.meta.url), "utf8");
    await db.exec(migration);
    const org = crypto.randomUUID(), otherOrg = crypto.randomUUID();
    const adminUser = crypto.randomUUID(), staffUser = crypto.randomUUID(), outsiderUser = crypto.randomUUID(), managerUser = crypto.randomUUID();
    const adminMembership = crypto.randomUUID(), outsiderMembership = crypto.randomUUID(), managerMembership = crypto.randomUUID();
    await db.query("insert into auth.users values($1),($2),($3),($4)", [adminUser, staffUser, outsiderUser, managerUser]);
    await db.query("insert into organizations values($1),($2)", [org, otherOrg]);
    await db.query(`insert into organization_memberships(id,organization_id,user_id,role,display_name)
      values($1,$2,$3,'portal_admin','Admin'),($4,$5,$6,'staff','Outsider'),($7,$2,$8,'director_manager','Manager')`,
      [adminMembership, org, adminUser, outsiderMembership, otherOrg, outsiderUser, managerMembership, managerUser]);
    await db.exec("set role authenticated");
    await assert.rejects(db.query("select grant_staff_membership($1,$2,$3,'operations_controller',true,$4)",
      [adminMembership, staffUser, "staff@example.com", crypto.randomUUID()]), /permission denied/);
    await db.exec("reset role");
    await assert.rejects(db.query("select grant_staff_membership($1,$2,$3,'administrator',true,$4)",
      [managerMembership, staffUser, "staff@example.com", crypto.randomUUID()]), /Administrator access required/);
    await assert.rejects(db.query("select manage_staff_membership($1,$2,'revoke',null,$3)",
      [managerMembership, adminMembership, crypto.randomUUID()]), /Administrator access required/);
    await db.query("select grant_staff_membership($1,$2,$3,'operations_controller',false,$4)",
      [adminMembership, staffUser, "staff@example.com", crypto.randomUUID()]);
    const pending = (await db.query<{ id: string; is_active: boolean }>(
      "select id,is_active from organization_memberships where user_id=$1", [staffUser])).rows[0];
    assert.equal(pending.is_active, false);
    await assert.rejects(db.query("select manage_staff_membership($1,$2,'revoke',null,$3)",
      [adminMembership, outsiderMembership, crypto.randomUUID()]), /unavailable/);
    await db.query("select accept_staff_invitation($1,$2)", [staffUser, "staff@example.com"]);
    assert.equal((await db.query<{ is_active: boolean }>("select is_active from organization_memberships where id=$1", [pending.id])).rows[0].is_active, true);
    assert.equal((await db.query<{ status: string }>("select status from staff_invitations where invited_user_id=$1", [staffUser])).rows[0].status, "accepted");
    await assert.rejects(db.query("select grant_staff_membership($1,$2,$3,'operations_controller',true,$4)",
      [adminMembership, staffUser, "staff@example.com", crypto.randomUUID()]), /already active/);
    await db.query("update staff_invitations set status='revoked' where invited_user_id=$1", [staffUser]);
    await db.query("update organization_memberships set is_active=false where id=$1", [pending.id]);
    assert.equal((await db.query<{ accepted: number }>("select accept_staff_invitation($1,$2) accepted", [staffUser, "staff@example.com"])).rows[0].accepted, 0);
    await db.query("update staff_invitations set status='accepted' where invited_user_id=$1", [staffUser]);
    await db.query("update organization_memberships set is_active=true where id=$1", [pending.id]);
    await assert.rejects(db.query("select manage_staff_membership($1,$2,'revoke',null,$3)",
      [adminMembership, adminMembership, crypto.randomUUID()]), /last administrator/);
    await db.query("select manage_staff_membership($1,$2,'role','administrator',$3)",
      [adminMembership, pending.id, crypto.randomUUID()]);
    await db.query("select manage_staff_membership($1,$2,'revoke',null,$3)",
      [adminMembership, adminMembership, crypto.randomUUID()]);
    assert.equal((await db.query<{ is_active: boolean }>("select is_active from organization_memberships where id=$1", [adminMembership])).rows[0].is_active, false);
    await assert.rejects(db.query("select grant_staff_membership($1,$2,$3,'operations_controller',true,$4)",
      [adminMembership, crypto.randomUUID(), "new@example.com", crypto.randomUUID()]), /Administrator access required/);
    assert.equal((await db.query<{ count: number }>("select count(*)::int count from audit_events where event_type like 'staff_%'")).rows[0].count, 4);
  } finally { await db.close(); }
});
