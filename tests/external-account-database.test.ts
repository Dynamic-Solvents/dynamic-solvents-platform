import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("external accounts see only linked active assignments and lose them on revocation", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema private;
      create type public.portal_role as enum('administrator','driver');
      create table public.organizations(id uuid primary key);
      create table public.organization_memberships(id uuid primary key default gen_random_uuid(),organization_id uuid,user_id uuid,
        role public.portal_role,is_active boolean,display_name text,invited_by uuid,updated_at timestamptz default now(),
        unique(organization_id,id),unique(organization_id,user_id));
      create table public.staff_invitations(id uuid primary key default gen_random_uuid(),organization_id uuid,
        canonical_email text,requested_role public.portal_role,invited_user_id uuid,invited_by_membership_id uuid,
        status text,expires_at timestamptz,updated_at timestamptz default now(),unique(organization_id,canonical_email),
        constraint staff_invitations_requested_role_check check(requested_role::text in ('administrator','driver')));
      create table public.operations_jobs(id uuid primary key,organization_id uuid,status text,job_number text);
      create table public.operations_movements(id uuid primary key,organization_id uuid,job_id uuid,status text);
      create table public.operations_stops(id uuid primary key,movement_id uuid,sequence_number integer,stop_type text,name text,address_text text);
      create table public.movement_access(id uuid primary key,organization_id uuid,movement_id uuid,
        assignee_type text,assignee_name text,vehicle_reference text,instructions text,operations_contact text,
        token_hash text,session_hash text,driver_membership_id uuid,expires_at timestamptz,revoked_at timestamptz,
        redeemed_at timestamptz,created_at timestamptz default now());
      create table public.driver_absences(driver_membership_id uuid,revoked_at timestamptz,starts_at timestamptz,ends_at timestamptz);
      create table public.driver_reports(id uuid,access_id uuid,kind text,review_status text,scan_status text,
        proof_path text,observed_at timestamptz,received_at timestamptz);
      create table public.audit_events(organization_id uuid,actor_user_id uuid,actor_membership_id uuid,
        event_type text,entity_type text,entity_id uuid,request_id uuid,after_state jsonb);`);
    for (const file of ["20260924000450_subcontractor_role.sql","20260924000500_external_accounts.sql"])
      await db.exec(await readFile(new URL(`../supabase/migrations/${file}`,import.meta.url),"utf8"));
    const org=crypto.randomUUID(), otherOrg=crypto.randomUUID(), actor=crypto.randomUUID(), actorUser=crypto.randomUUID();
    const user=crypto.randomUUID(), otherUser=crypto.randomUUID(), access=crypto.randomUUID(), movement=crypto.randomUUID(), job=crypto.randomUUID();
    await db.query("insert into organizations values($1),($2)",[org,otherOrg]);
    await db.query("insert into organization_memberships(id,organization_id,user_id,role,is_active,display_name) values($1,$2,$3,'administrator',true,'Admin')",
      [actor,org,actorUser]);
    await db.query("select grant_external_membership($1,$2,'person@example.test','subcontractor','A Person',true,$3)",
      [actor,user,crypto.randomUUID()]);
    const member=(await db.query<{id:string}>("select id from organization_memberships where user_id=$1",[user])).rows[0].id;
    await db.query("insert into operations_jobs values($1,$2,'planned','DS-TEST')",[job,org]);
    await db.query("insert into operations_movements values($1,$2,$3,'planned')",[movement,org,job]);
    await db.query(`insert into movement_access(id,organization_id,movement_id,assignee_type,assignee_name,vehicle_reference,instructions,operations_contact,token_hash,expires_at)
      values($1,$2,$3,'subcontractor','A Person','TRUCK','Route','Operations',$4,now()+interval '1 day')`,
      [access,org,movement,"a".repeat(64)]);
    await assert.rejects(db.query("select read_external_task($1,$2)",[user,access]),/Assignment unavailable/i);
    await db.query("select assign_external_membership($1,$2,$3,$4)",[actor,access,member,crypto.randomUUID()]);
    assert.equal((await db.query<{task:{reference:string}}>("select read_external_task($1,$2) task",[user,access])).rows[0].task.reference,"DS-TEST");
    await assert.rejects(db.query("select read_external_task($1,$2)",[otherUser,access]),/Assignment unavailable/i);
    assert.equal((await db.query<{items:unknown[]}>("select list_external_assignments($1) items",[otherUser])).rows[0].items.length,0);
    await db.query("select revoke_external_membership($1,$2,$3)",[actor,member,crypto.randomUUID()]);
    await assert.rejects(db.query("select read_external_task($1,$2)",[user,access]),/Assignment unavailable/i);
  } finally { await db.close(); }
});
