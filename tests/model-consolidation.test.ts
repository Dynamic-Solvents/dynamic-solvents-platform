import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

const folder = new URL("../supabase/migrations/", import.meta.url);
const filename = "20261204193400_freeze_shipments.sql";
const fixture = String.raw`
create temp table f(job_no text primary key,shipment uuid default gen_random_uuid(), job uuid default gen_random_uuid(),
  movement uuid default gen_random_uuid(), deadline uuid default gen_random_uuid());
insert into f(job_no) values ('legacy-ready'),('canonical-ready'),('missing-fact'),('ambiguous'),('client-conflict');
create temp table info(org uuid default gen_random_uuid(),admin uuid default gen_random_uuid(), admin_user uuid default gen_random_uuid(),
  backup uuid default gen_random_uuid(),backup_user uuid default gen_random_uuid(),policy uuid default gen_random_uuid(),
  doc uuid default gen_random_uuid(),c1 uuid default gen_random_uuid(),c2 uuid default gen_random_uuid(),client1 uuid default gen_random_uuid(),
  client2 uuid default gen_random_uuid(),foreign_org uuid default gen_random_uuid(), foreign_staff uuid default gen_random_uuid(),
  foreign_user uuid default gen_random_uuid(), prior_alert uuid default gen_random_uuid());
insert into info default values;
grant select on f,info to authenticated,service_role;
insert into auth.users(id,email)
select admin_user,'admin@example.invalid' from info union all
select backup_user,'backup@example.invalid' from info union all
select client1,'client1@example.invalid' from info union all
select client2,'client2@example.invalid' from info union all
select foreign_user,'outside@example.invalid' from info;
insert into public.organizations(id,name,slug) select org,'Synthetic WP3','synthetic-wp3' from info
union all select foreign_org,'Synthetic other operator','synthetic-other-operator' from info;
insert into public.organization_memberships(id,organization_id,user_id,display_name,role)
select admin,org,admin_user,'A. Jacobs','admin'::public.portal_role from info union all
select backup,org,backup_user,'L. Mokoena','staff'::public.portal_role from info union all
select foreign_staff,foreign_org,foreign_user,'Synthetic other operator','admin'::public.portal_role from info;
insert into public.escalation_policies(id,organization_id,name,channels,escalation_steps)
select policy,org,'Synthetic pickup',array['email','in_app']::public.notification_channel[],'[{"step":1}]'::jsonb from info;
insert into public.source_documents(id,organization_id,source,status,scan_status,idempotency_key,storage_path,
 original_filename,mime_type,size_bytes,sha256_hex,verified_at,verified_by_membership_id,scanned_at)
select doc,org,'upload','verified','clean','wp3a-doc','synthetic/wp3a','synthetic.pdf','application/pdf',1,repeat('a',64),now(),admin,now() from info;
insert into public.client_organizations(id,operator_organization_id,display_name)
select c1,org,'Harbourline Fresh' from info union all select c2,org,'Synthetic Cold Chain' from info;
insert into public.client_memberships(operator_organization_id,client_organization_id,user_id,role)
select org,c1,client1,'client_admin'::public.client_membership_role from info
union all select org,c2,client2,'client_viewer'::public.client_membership_role from info;
insert into public.shipments(id,organization_id,direction,status,reference_number,primary_owner_membership_id,
 backup_owner_membership_id,verified_source_document_id,escalation_policy_id)
select shipment,org,'import','awaiting_prerequisites',job_no,admin,backup,doc,policy from f cross join info;
insert into public.deadline_clocks(id,organization_id,shipment_id,kind,expires_at,timezone,source_document_id,verified_at,verified_by_membership_id)
select deadline,org,shipment,'last_free',now()+interval '1 day','Africa/Johannesburg',doc,now(),admin from f cross join info;
insert into public.operations_jobs(id,organization_id,shipment_id,job_number,client_name,service_type,direction,status,cargo_summary,
 primary_owner_membership_id,backup_owner_membership_id,client_organization_id)
select job,org,shipment,job_no,'Harbourline Fresh','bulk','import','planned','Synthetic cargo',admin,backup,
  case when job_no='client-conflict' then null else c1 end from f cross join info;
insert into public.operations_movements(id,organization_id,job_id,sequence_number)
select movement,org,job,1 from f cross join info;
insert into public.operations_movements(organization_id,job_id,sequence_number)
select org,job,2 from f cross join info where job_no='ambiguous';
insert into public.operations_readiness_facts(organization_id,movement_id,code,review_note,verified_by)
select org,movement,'cargo_checked','Synthetic reviewed cargo',admin from f cross join info where job_no in ('legacy-ready','canonical-ready','ambiguous');
insert into public.shipment_client_access(operator_organization_id,shipment_id,client_organization_id,granted_by_membership_id)
select org,shipment,c1,admin from f cross join info where job_no in ('canonical-ready','client-conflict')
union all select org,shipment,c2,admin from f cross join info where job_no='client-conflict';
insert into public.alerts(id,organization_id,shipment_id,severity,alert_type,title,acknowledgement_due_at)
select prior_alert,org,shipment,'critical','synthetic_prior_alert','Synthetic prior alert',now()-interval '1 minute'
from f cross join info where job_no='legacy-ready';
`;

const verify = String.raw`
do $$
begin
 if (select count(*) from public.deadline_clocks d join f on d.id=f.deadline and d.job_id=f.job)<>5
    or (select count(*) from public.operations_job_documents l join f on l.job_id=f.job)<>5 then
   raise exception 'Verified dates or internal evidence were not linked exactly once';
 end if;
 if (select count(*) from public.operations_readiness_facts)<>3 then
   raise exception 'Legacy evidence unexpectedly created readiness facts';
 end if;
 if (select count(*) from private.wp3a_client_grant_match)<>1
    or (select count(*) from private.wp3a_unmapped_shipments where reason='client_grant_match')<>2
    or not exists(select from private.wp3a_unmapped_shipments u join f on f.shipment=u.shipment_id
      where f.job_no='ambiguous' and u.reason='movement_match')
    or exists(select 1 from public.operations_jobs where job_number='client-conflict' and client_organization_id is not null) then
   raise exception 'Client scope conflict was not held for review';
 end if;
 if exists(select from public.client_document_shares) then raise exception 'Freeze published documents'; end if;
end $$;

set role authenticated;
select set_config('request.jwt.claim.sub',client2::text,false) from info;
do $$
begin
 if exists(select from public.client_document_share_projection)
    or exists(select from public.operations_jobs where job_number='client-conflict') then
   raise exception 'Client received internal or ambiguous data';
 end if;
 begin
   perform * from private.wp3a_unmapped_shipments;
   raise exception 'Migration exceptions visible to clients';
 exception when insufficient_privilege then null; end;
 begin
   delete from public.shipments;
   raise exception 'Authenticated could write a frozen table';
 exception when insufficient_privilege then null; end;
end $$;
reset role;

set role service_role;
do $$
declare ids record; ctx record; req uuid:=gen_random_uuid(); legacy_status text; canonical_status text;
begin
 select * into ctx from info;
 begin
   update public.shipments set version=123 where id=(select shipment from f where job_no='legacy-ready');
   raise exception 'Service role could write a frozen table';
 exception when insufficient_privilege then null; end;
 select * into ids from f where job_no='missing-fact';
 begin
   perform public.mark_shipment_ready(ids.shipment,1,ids.deadline,ctx.admin,gen_random_uuid());
   raise exception 'Wrapper accepted absent readiness fact';
 exception when check_violation then null; end;
 begin
   perform public.command_operations_movement(ctx.admin,ids.movement,1,1,'mark_ready');
   raise exception 'Canonical command accepted absent readiness fact';
 exception when check_violation then null; end;
 select * into ids from f where job_no='ambiguous';
 begin
   perform public.mark_shipment_ready(ids.shipment,1,ids.deadline,ctx.admin,gen_random_uuid());
   raise exception 'Wrapper selected a leg on an ambiguous shipment';
 exception when check_violation then null; end;
 select * into ids from f where job_no='legacy-ready';
 begin
   perform public.mark_shipment_ready(ids.shipment,1,ids.deadline,ctx.foreign_staff,gen_random_uuid());
   raise exception 'Cross-operator readiness accepted';
 exception when no_data_found then null; end;
 begin
   perform public.mark_shipment_ready(ids.shipment,1,ids.deadline,ctx.backup,gen_random_uuid());
   raise exception 'Staff signed off readiness';
 exception when insufficient_privilege then null; end;
 begin
   perform public.mark_shipment_ready(ids.shipment,2,ids.deadline,ctx.admin,gen_random_uuid());
   raise exception 'Stale legacy version accepted';
 exception when serialization_failure then null; end;
 perform public.mark_shipment_ready(ids.shipment,1,ids.deadline,ctx.admin,req);
 select status into legacy_status from public.operations_movements where id=ids.movement;
 select * into ids from f where job_no='canonical-ready';
 select public.command_operations_movement(ctx.admin,ids.movement,1,1,'mark_ready')->>'status' into canonical_status;
 if legacy_status<>'ready' or canonical_status is distinct from legacy_status then raise exception 'Readiness parity failed'; end if;

 -- Original escalation timing and acknowledgement continue on job-backed rows.
 if public.escalate_due_critical_alerts(20)<>1 then raise exception 'No preserved backup escalation'; end if;
 perform public.acknowledge_phase4_alert(ctx.backup,ctx.prior_alert);
end $$;
reset role;

do $$
begin
 if exists(select from public.shipments s join f on f.shipment=s.id
           where s.version<>1 or s.status<>'awaiting_prerequisites') then raise exception 'Legacy shipment mutated'; end if;
 if (select count(*) from public.audit_events where event_type='operations_movement.mark_ready')<>2
    or (select count(*) from public.audit_events where event_type='shipment.ready_for_action' and request_id is not null)<>1
    or (select count(*) from public.audit_events where event_type in ('alert.escalated','alert.acknowledged'))<>2 then
   raise exception 'Readiness/escalation audit lost or duplicated';
 end if;
 if not exists(select from public.operational_tasks t join f on f.job=t.job_id
   join public.deadline_clocks d on d.id=f.deadline where f.job_no='legacy-ready' and t.shipment_id is null and t.due_at=d.expires_at)
   or (select count(*) from public.notification_outbox where escalation_level=0)<>4
   or not exists(select from public.notification_outbox n cross join info
      where n.alert_id=info.prior_alert and n.recipient_membership_id=info.backup and n.escalation_level=1) then
   raise exception 'Pickup task or outbox changed unexpectedly';
 end if;
 if not exists(select from public.alerts a join f on a.job_id=f.job where job_no='legacy-ready'
   and acknowledgement_due_at=created_at+interval '15 minutes' and shipment_id is null) then
   raise exception 'Job-backed alert lost the 15-minute deadline';
 end if;
end $$;
`;

test("WP-3 freezes shipment writes, preserves readiness and audit, and guards legacy token removal", async () => {
  const db = new PGlite({ extensions: { pgcrypto } });
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema extensions; create schema auth; create table auth.users(id uuid primary key,email text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
      create schema storage; create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
      grant usage on schema auth to authenticated;
      alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
      alter default privileges in schema public grant usage on sequences to service_role;`);
    for (const path of (await readdir(folder)).sort()) {
      if (!path.endsWith(".sql") || path >= filename || path.startsWith("20261004")) continue;
      await db.exec(await readFile(new URL(path, folder), "utf8"));
    }
    await db.exec(fixture);
    const migration = await readFile(new URL(filename, folder), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(verify);
    assert.equal((await db.query("select 1 from public.movement_access")).rows.length, 0);
    const dropTokens = await readFile(
      new URL("20261204203500_drop_legacy_driver_tokens.sql", folder), "utf8",
    );
    const tokenState = () => db.query(`select
      to_regclass('public.driver_access_tokens') is not null as access_exists,
      to_regclass('public.driver_assignment_tokens') is not null as assignment_exists,
      to_regclass('public.movement_access') is not null as movement_exists`);
    const bothPresent = { access_exists: true, assignment_exists: true, movement_exists: true };
    const definitions = await db.query(`
      select p.proname as name
      from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace
      where p.prokind='f' and ns.nspname in ('public','private')
        and pg_get_functiondef(p.oid) ~* '(driver_access_tokens|driver_assignment_tokens)'
      union all
      select viewname from pg_views
      where definition ~* '(driver_access_tokens|driver_assignment_tokens)'
      union all
      select policyname from pg_policies
      where concat_ws(' ',qual,with_check) ~* '(driver_access_tokens|driver_assignment_tokens)'
    `);
    assert.deepEqual(definitions.rows, []);
    const counts = await db.query(`select
      (select count(*)::int from public.driver_access_tokens) as access_count,
      (select count(*)::int from public.driver_assignment_tokens) as assignment_count`);
    assert.deepEqual(counts.rows, [{ access_count: 0, assignment_count: 0 }]);

    await db.exec(`
      create temp table token_fixture(id uuid default gen_random_uuid(), driver uuid default gen_random_uuid(),
        contact uuid default gen_random_uuid(), assignment uuid default gen_random_uuid());
      insert into token_fixture default values;
      insert into auth.users(id,email) select id,'driver@example.invalid' from token_fixture;
      insert into public.organization_memberships(id,organization_id,user_id,display_name,role)
      select driver,org,id,'Synthetic Driver','driver' from token_fixture cross join info;
      insert into public.driver_contacts(id,operator_organization_id,display_name,phone_e164)
      select contact,org,'Synthetic Driver','+12025550100' from token_fixture cross join info;
      insert into public.operational_tasks(id,organization_id,shipment_id,job_id,task_type,title,assigned_membership_id,backup_membership_id)
      select x.id,org,shipment,job,'fixture','Synthetic task',driver,backup
        from token_fixture x cross join info cross join f where job_no='legacy-ready';
      insert into public.driver_assignments(id,operator_organization_id,shipment_id,task_id,driver_contact_id,expires_at)
      select assignment,org,shipment,x.id,contact,now()+interval '1 day'
        from token_fixture x cross join info cross join f where job_no='legacy-ready';
    `);
    await db.exec(`insert into public.driver_access_tokens(organization_id,task_id,driver_membership_id,token_hash,expires_at)
      select org,id,driver,decode(repeat('ab',32),'hex'),now()+interval '1 day' from token_fixture cross join info`);
    await assert.rejects(db.exec(dropTokens), /driver_access_tokens=1, driver_assignment_tokens=0/);
    await db.exec("rollback");
    assert.deepEqual((await tokenState()).rows, [bothPresent]);
    await db.exec(`
      delete from public.driver_access_tokens;
      insert into public.driver_assignment_tokens(operator_organization_id,driver_assignment_id,token_hash,expires_at)
      select org,assignment,repeat('ab',32),now()+interval '1 day' from token_fixture cross join info;
    `);
    await assert.rejects(db.exec(dropTokens), /driver_access_tokens=0, driver_assignment_tokens=1/);
    await db.exec("rollback");
    assert.deepEqual((await tokenState()).rows, [bothPresent]);
    await db.exec("delete from public.driver_assignment_tokens");
    await db.exec(dropTokens);
    assert.deepEqual((await tokenState()).rows, [
      { access_exists: false, assignment_exists: false, movement_exists: true },
    ]);
    assert.deepEqual((await db.query(`select
      to_regprocedure('private.validate_driver_token_assignment()') is null as old_trigger_removed,
      count(*)::int as live_commands from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and proname in ('issue_movement_access','redeem_movement_access')`)).rows, [
      { old_trigger_removed: true, live_commands: 2 },
    ]);
    const dropShipments = await readFile(new URL("20261205230000_drop_shipments.sql", folder), "utf8");
    const legacy = ["shipments", "work_orders", "equipment", "milestones", "shipment_client_access", "client_shipment_summaries", "driver_assignments"];
    const present = () => db.query<{ name: string; exists: boolean }>("select name, to_regclass('public.'||name) is not null as exists from unnest($1::text[]) name", [legacy]);
    await assert.rejects(db.exec(dropShipments), /WP-3C refused: shipments is not empty/);
    await db.exec("rollback");
    assert.ok((await present()).rows.every((row) => row.exists));
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from public.shipments")).rows[0].n, 5);

    // The local test operator archives synthetic legacy data after the refusal.
    // Production application code and the drop migration never delete rows.
    await db.exec(`
      delete from public.driver_assignments;
      delete from public.shipment_client_access;
      update public.operational_tasks set shipment_id=null;
      update public.alerts set shipment_id=null;
      update public.deadline_clocks set shipment_id=null;
      update public.operations_jobs set shipment_id=null;
      delete from public.shipments;
      set role authenticated;
      select set_config('request.jwt.claim.sub',admin_user::text,false),
        set_config('request.jwt.claims','{"aal":"aal2"}',false) from info;
      select public.command_client_publication(admin,'share',
        jsonb_build_object('jobId',job,'documentId',doc,'displayName','Synthetic clearance'))
      from f cross join info where job_no='canonical-ready';
      reset role;
    `);
    const publication = async (actor: string) => {
      await db.exec("set role authenticated");
      try {
        await db.exec(`select set_config('request.jwt.claim.sub',${actor}::text,false) from info`);
        return (await db.query("select * from public.client_document_share_projection order by job_id")).rows;
      } finally {
        await db.exec("reset role");
      }
    };
    const a = await publication("client1");
    assert.equal(a.length, 1);
    assert.deepEqual(await publication("client2"), []);
    await db.exec(dropShipments);
    assert.ok((await present()).rows.every((row) => !row.exists));
    assert.deepEqual(await publication("client1"), a);
    assert.deepEqual(await publication("client2"), []);
    const retired = String.raw`\m(shipments|work_orders|equipment|milestones|shipment_client_access|client_shipment_summaries|driver_assignments|mark_shipment_ready|wp3a_[a-z_]+)\M`;
    assert.deepEqual((await db.query(`
      select p.proname as name from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname in ('public','private') and p.prokind='f' and pg_get_functiondef(p.oid) ~* $1
      union all select viewname from pg_views where definition ~* $1
      union all select policyname from pg_policies where concat_ws(' ',qual,with_check) ~* $1
    `, [retired])).rows, []);
    await db.exec(`
      insert into public.operations_readiness_facts(organization_id,movement_id,code,review_note,verified_by)
      select org,movement,'cargo_checked','Synthetic approval after removal',admin from f cross join info where job_no='missing-fact';
      set role service_role;
      select public.command_operations_movement(admin,movement,1,1,'mark_ready')
      from f cross join info where job_no='missing-fact';
      reset role;
    `);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from public.audit_events where event_type='operations_movement.mark_ready'")).rows[0].n, 3);
  } finally {
    await db.close();
  }
});
