import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("profile grants allow only active members to read self and use the self update command", async () => {
  const db = new PGlite();
  const alice = crypto.randomUUID(), bob = crypto.randomUUID(), carol = crypto.randomUUID();
  const org = crypto.randomUUID(), clientOrg = crypto.randomUUID();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('app.user_id', true), '')::uuid $$;
      create table public.organizations(id uuid primary key);
      create table public.organization_memberships(user_id uuid, organization_id uuid, display_name text,
        phone_e164 text, is_active boolean, created_at timestamptz default now(), updated_at timestamptz default now());
      create table public.client_organizations(id uuid, operator_organization_id uuid,
        is_active boolean, primary key(id, operator_organization_id));
      create table public.client_memberships(user_id uuid, client_organization_id uuid,
        operator_organization_id uuid, is_active boolean, revoked_at timestamptz, created_at timestamptz default now());
      create table public.audit_events(organization_id uuid, actor_user_id uuid, event_type text,
        entity_type text, entity_id uuid, metadata jsonb);
      grant usage on schema auth to authenticated;
      grant select on public.organization_memberships, public.client_memberships,
        public.client_organizations to authenticated;`);
    const migration = await readFile(new URL("../supabase/migrations/20260924000100_profile_settings.sql", import.meta.url), "utf8");
    await db.exec(migration);
    await db.query("insert into auth.users values ($1), ($2), ($3)", [alice, bob, carol]);
    await db.query("insert into organizations values ($1)", [org]);
    await db.query("insert into client_organizations values ($1,$2,true)", [clientOrg, org]);
    await db.query("insert into client_memberships(user_id,client_organization_id,operator_organization_id,is_active) values($1,$2,$3,true)", [carol, clientOrg, org]);
    await db.query("insert into organization_memberships(user_id,organization_id,display_name,is_active) values ($1,$3,'Alice',true), ($2,$3,'Bob',true)", [alice, bob, org]);
    await db.exec(`set role authenticated; select set_config('app.user_id', '${alice}', false);`);
    await db.query("select command_save_self_profile($1,$2)", ["Alice Updated", "+27821234567"]);
    const self = await db.query<{ full_name: string; phone_e164: string }>("select full_name,phone_e164 from user_profiles");
    assert.deepEqual(self.rows, [{ full_name: "Alice Updated", phone_e164: "+27821234567" }]);
    await assert.rejects(db.query("update user_profiles set full_name='Intruder' where user_id=$1", [bob]), /permission denied/);
    await assert.rejects(db.query("insert into user_profiles(user_id,full_name) values($1,'Intruder')", [bob]), /permission denied/);
    await db.exec(`select set_config('app.user_id', '${bob}', false);`);
    assert.equal((await db.query("select * from user_profiles")).rows.length, 0);
    await db.exec("reset role");
    await db.query("update organization_memberships set is_active=false where user_id=$1", [alice]);
    await db.exec(`set role authenticated; select set_config('app.user_id', '${alice}', false);`);
    assert.equal((await db.query("select * from user_profiles")).rows.length, 0);
    await assert.rejects(db.query("select command_save_self_profile('Revoked User',null)"), /Active membership required/);
    await db.exec(`select set_config('app.user_id', '${carol}', false);`);
    await db.query("select command_save_self_profile('Carol Client',null)");
    assert.deepEqual((await db.query<{ full_name: string }>("select full_name from user_profiles")).rows,
      [{ full_name: "Carol Client" }]);
    await db.exec("reset role");
    await db.query("update client_memberships set is_active=false, revoked_at=now() where user_id=$1", [carol]);
    await db.exec(`set role authenticated; select set_config('app.user_id', '${carol}', false);`);
    assert.equal((await db.query("select * from user_profiles")).rows.length, 0);
    await assert.rejects(db.query("select command_save_self_profile('Revoked Client',null)"), /Active membership required/);
  } finally { await db.close(); }
});
