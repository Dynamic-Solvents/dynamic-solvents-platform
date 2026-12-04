import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const folder = new URL("../supabase/migrations/", import.meta.url);
const roleMigration = "20261204181900_d034_portal_roles.sql";
const actorFixtures = String.raw`
create temp table wp2_actor(role text primary key, uid uuid default gen_random_uuid(), mem uuid default gen_random_uuid());
create temp table wp2_org(slug text primary key, id uuid default gen_random_uuid());
insert into wp2_org values ('wp2-operator',default),('wp2-other',default),('wp2-client-a',default),('wp2-client-b',default);
insert into wp2_actor (role) values ('admin'),('director'),('ops_controller'),('staff'),('driver'),('client_admin'),('client_viewer'),('outsider');
grant select on wp2_actor,wp2_org to authenticated, service_role;
insert into auth.users(id,email) select uid,'wp2-'||role||'@example.invalid' from wp2_actor;
insert into public.organizations(id,name,slug)
select id,'Synthetic operator',slug from wp2_org where slug in ('wp2-operator','wp2-other');
insert into public.organization_memberships(id,organization_id,user_id,role,display_name)
select mem,o.id,uid,case when role='outsider' then 'admin' else role end::public.portal_role,role
  from wp2_actor a join wp2_org o on o.slug=case when a.role='outsider' then 'wp2-other' else 'wp2-operator' end
  where a.role not like 'client_%';
insert into public.client_organizations(id,operator_organization_id,display_name)
select id,(select id from wp2_org where slug='wp2-operator'),'Synthetic '||slug from wp2_org where slug like 'wp2-client-%';
insert into public.client_memberships(operator_organization_id,client_organization_id,user_id,role)
select (select id from wp2_org where slug='wp2-operator'),c.id,a.uid,a.role::public.client_membership_role
  from wp2_actor a join wp2_org c on c.slug=case when a.role='client_admin' then 'wp2-client-a' else 'wp2-client-b' end
  where a.role like 'client_%';
insert into public.enquiries(idempotency_key,payload_fingerprint,kind,name,email,subject,message)
values(gen_random_uuid(),repeat('a',64),'contact','Synthetic A','synthetic@example.invalid','WP2 test enquiry','Synthetic body');
insert into public.audit_events(organization_id,event_type,entity_type,entity_id)
select o.id,'staff_access_granted','organization_membership',a.mem
  from wp2_actor a cross join wp2_org o where o.slug='wp2-operator' and a.role='admin';
insert into public.operations_jobs(organization_id,job_number,client_name,service_type,direction,status,cargo_summary,
  primary_owner_membership_id,backup_owner_membership_id,client_organization_id)
select c.operator_organization_id,'WP2-'||c.display_name,c.display_name,'bulk','domestic','accepted','Synthetic cargo',
  (select mem from wp2_actor where role='ops_controller'),(select mem from wp2_actor where role='staff'),c.id
  from public.client_organizations c join wp2_org o on o.id=c.id;
`;

const permissions = String.raw`
set local role authenticated;
do $$
declare a record; visible_count integer; org uuid; own_client uuid; operator uuid; own_jobs boolean;
begin
  select id into operator from wp2_org where slug='wp2-operator';
  for a in select * from wp2_actor where role <> 'outsider' loop
    perform set_config('request.jwt.claim.sub',a.uid::text,true);
    if a.role not like 'client_%' then
      select count(*) into visible_count from public.organization_memberships where id=a.mem;
      if visible_count <> 1 then raise exception '% cannot read own membership',a.role; end if;
      select count(*) into visible_count from public.organizations where id=operator;
      if visible_count <> 1 then raise exception '% cannot read own organisation',a.role; end if;
      if exists(select 1 from public.organizations where id=(select id from wp2_org where slug='wp2-other')) then
        raise exception '% read a different operator organisation',a.role;
      end if;
      if exists(select 1 from public.organization_memberships where id=(select mem from wp2_actor where role='outsider')) then
        raise exception '% read another operator membership',a.role;
      end if;
    else
      select id into own_client from wp2_org where slug=(case when a.role='client_admin' then 'wp2-client-a' else 'wp2-client-b' end);
      select count(*) into visible_count from public.client_memberships where user_id in (select uid from wp2_actor);
      if visible_count <> 1 or not exists(select 1 from public.client_memberships where user_id=a.uid and client_organization_id=own_client) then
        raise exception '% client membership isolation failed',a.role;
      end if;
      if exists (select 1 from public.client_organizations c where c.id in (select id from wp2_org where slug like 'wp2-client-%') and c.id<>own_client)
         or not exists(select 1 from public.client_organizations where id=own_client) then
        raise exception '% client organisation isolation failed',a.role;
      end if;
      if exists(select 1 from public.organization_memberships where id in (select mem from wp2_actor)) then
        raise exception '% read internal memberships',a.role;
      end if;
    end if;
    own_jobs := a.role in ('admin','director','ops_controller','staff');
    if (select count(*) from public.operations_jobs where job_number like 'WP2-%') <> (case when own_jobs then 2 else 0 end)
      then raise exception '% internal jobs boundary failed',a.role; end if;
    if (select count(*) from public.enquiries where subject='WP2 test enquiry') <> (case when own_jobs then 1 else 0 end)
      then raise exception '% enquiry boundary failed',a.role; end if;
    select count(*) into visible_count from public.read_staff_last_actions(operator);
    if visible_count <> (case when a.role='admin' then 1 else 0 end) then
      raise exception '% access audit boundary failed',a.role;
    end if;
    begin
      perform 1 from public.staff_invitations;
      raise exception '% accessed private invitations',a.role;
    exception when insufficient_privilege then null; end;
    begin
      perform public.command_change_staff_role(a.mem,a.mem,'admin');
      raise exception '% ran direct authenticated role change',a.role;
    exception when insufficient_privilege then null; end;
  end loop;
end $$;
reset role;

set local role service_role;
do $$
declare a uuid; d uuid; o uuid; s uuid; dr uuid; x uuid; candidate uuid;
begin
 select mem into a from wp2_actor where role='admin';
 select mem into d from wp2_actor where role='director';
 select mem into o from wp2_actor where role='ops_controller';
 select mem into s from wp2_actor where role='staff';
 select mem into dr from wp2_actor where role='driver';
 select mem into x from wp2_actor where role='outsider';
 foreach candidate in array array[o,s,dr] loop
   begin
     perform public.command_change_staff_role(candidate,s,'driver');
     raise exception 'Non-manager changed a role';
   exception when insufficient_privilege then null; end;
 end loop;
 foreach candidate in array array[d,s] loop
   begin
     perform public.command_operations_movement(candidate,gen_random_uuid(),1,1,'mark_ready');
     raise exception 'Non-authorized role reached readiness sign-off';
   exception when insufficient_privilege then null; end;
 end loop;
 foreach candidate in array array[a,o] loop
   begin
     perform public.command_operations_movement(candidate,gen_random_uuid(),1,1,'mark_ready');
     raise exception 'Random movement found';
   exception when no_data_found then null; end;
 end loop;
 begin
   perform public.command_change_staff_role(d,s,'admin');
   raise exception 'Director assigned Admin';
 exception when insufficient_privilege then null; end;
 begin
   perform public.command_change_staff_role(d,a,'staff');
   raise exception 'Director modified an Admin';
 exception when insufficient_privilege then null; end;
 begin
   perform public.command_change_staff_role(x,s,'staff');
   raise exception 'Cross-operator modification';
 exception when insufficient_privilege then null; end;
 begin
   perform public.command_change_staff_role(a,a,'director');
   raise exception 'Last Admin demoted';
 exception when check_violation then null; end;
 begin
   perform public.command_revoke_staff_access(a,a);
   raise exception 'Last Admin revoked';
 exception when check_violation then null; end;
 perform public.command_change_staff_role(d,s,'ops_controller');
 perform public.command_change_staff_role(d,s,'ops_controller'); -- No-op is not a change.
 perform public.command_change_staff_role(a,dr,'admin');
 perform public.command_change_staff_role(a,a,'director');
end $$;
reset role;

do $$
begin
 if (select count(*) from public.audit_events a join wp2_actor f on a.entity_id=f.mem
     where a.event_type='staff_role_changed')<>3 then raise exception 'Expected exactly three role change events'; end if;
 if not exists (
   select 1 from public.audit_events a join wp2_actor target on target.mem=a.entity_id
     join wp2_actor actor on actor.mem=a.actor_membership_id
   where a.event_type='staff_role_changed' and target.role='staff' and actor.role='director'
     and a.before_state='{"role":"staff"}'::jsonb and a.after_state='{"role":"ops_controller"}'::jsonb
 ) then raise exception 'Missing before/after role audit values'; end if;
end $$;
`;

const scenario = ["begin;", actorFixtures, permissions, "rollback;"].join("\n");

test("WP-2 role mapping, fail-closed migration and role-based command/RLS checks", async () => {
  if (process.env.DYNAMIC_SOLVENTS_LOCAL_DB_TEST === "1") {
    const run = spawnSync("psql", ["-X", "-v", "ON_ERROR_STOP=1", "-h", "127.0.0.1", "-p", "54322", "-d", "postgres", "-U", "postgres"], {
      input: scenario, encoding: "utf8", timeout: 30_000,
      env: { PATH: process.env.PATH, PGPASSWORD: "postgres", PGSSLMODE: "disable", PGCONNECT_TIMEOUT: "5" },
    });
    assert.ifError(run.error);
    assert.equal(run.status, 0, run.stderr);
    return;
  }
  const db = new PGlite({ extensions: { pgcrypto } });
  try {
    // The disposable CLI reset runs in CI; PGlite runs the same SQL locally.
    // These minimal auth/storage definitions are test-only.
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema extensions; create schema auth; create table auth.users(id uuid primary key,email text);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
      create schema storage; create function storage.foldername(text) returns text[] language sql as $$
        select string_to_array($1, '/') $$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      grant usage on schema auth to authenticated;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant usage on sequences to service_role;
    `);
    for (const file of (await readdir(folder)).sort()) {
      // Skip only invitation scheduling infrastructure requiring Supabase's pg_net/cron.
      if (file.startsWith("20261004") || file >= roleMigration) continue;
      await db.exec(await readFile(new URL(file, folder), "utf8"));
    }
    const migration = await readFile(new URL(roleMigration, folder), "utf8");
    const fixture = String.raw`
      create temp table pre_wp2(old_role text, membership uuid default gen_random_uuid(), uid uuid default gen_random_uuid());
      insert into pre_wp2(old_role) values ('administrator'),('portal_admin'),('director_manager'),('operations_controller'),('coordinator'),('staff'),('driver'),('finance_read_only');
      insert into public.organizations(name,slug) values('Synthetic migration fixture','wp2-legacy');
      insert into auth.users(id,email) select uid,old_role||'@example.invalid' from pre_wp2;
      insert into public.organization_memberships(id,organization_id,user_id,role,display_name)
      select membership,(select id from public.organizations where slug='wp2-legacy'),uid,old_role::public.portal_role,old_role from pre_wp2;
      insert into public.staff_invitations(organization_id,canonical_email,requested_role,invited_user_id,invited_by_membership_id)
      select m.organization_id,old_role||'@example.invalid',m.role,uid,(select membership from pre_wp2 where old_role='portal_admin')
      from pre_wp2 join public.organization_memberships m on m.id=membership where old_role in ('portal_admin','staff');
    `;
    await db.exec(fixture);
    await assert.rejects(db.exec(migration), /resolve legacy finance access/);
    await db.exec("rollback;");
    assert.equal((await db.query("select role::text from public.organization_memberships where display_name='finance_read_only'")).rows.length, 1);
    await db.exec("delete from public.organization_memberships where display_name='finance_read_only';");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(await readFile(new URL("20261204181901_relink_share_audit.sql", folder), "utf8"));
    const { rows } = await db.query<{ old_role: string; role: string }>(
      "select old_role,role::text from pre_wp2 join public.organization_memberships on id=membership order by old_role");
    assert.deepEqual(rows.map(({ old_role, role }) => [old_role, role]), [
      ["administrator","admin"],["coordinator","staff"],["director_manager","director"],["driver","driver"],
      ["operations_controller","ops_controller"],["portal_admin","admin"],["staff","staff"],
    ]);
    const invites = await db.query<{ role: string }>("select requested_role::text role from staff_invitations order by canonical_email");
    assert.deepEqual(invites.rows.map(row => row.role), ["admin","staff"]);
    await db.exec(scenario);

    // Exercise the same share/relink assertions that the CLI reset runs.
    const shares = await readFile(new URL("./client-document-shares.test.ts", import.meta.url), "utf8");
    const body = shares.split("const scenario = String.raw`")[1].split("`;")[0];
    await db.exec(body + "\nrollback;");
  } finally { await db.close(); }
});
