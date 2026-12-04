import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

// Never take a database URL from the environment. This test is specifically
// for the isolated Supabase CLI database on the default local port.
const local = "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

const scenario = String.raw`
begin;
do $$
begin
  if (select array_agg(column_name::text order by ordinal_position)
      from information_schema.columns
      where table_schema='public' and table_name='client_document_shares')
      is distinct from array['job_id','document_id','shared_by','created_at','revoked_at'] then
    raise exception 'Unexpected canonical share schema';
  end if;
  if has_table_privilege('authenticated','public.client_document_shares','SELECT')
     or has_table_privilege('authenticated','public.client_document_shares','INSERT')
     or has_table_privilege('anon','public.client_document_share_projection','SELECT') then
    raise exception 'Share tables must not be exposed directly; projection must reject anon';
  end if;
end $$;

create temp table wp0a_fixture (
 org uuid default gen_random_uuid(),
 staff_user uuid default gen_random_uuid(), backup_user uuid default gen_random_uuid(),
 staff uuid default gen_random_uuid(), backup uuid default gen_random_uuid(),
 user_a uuid default gen_random_uuid(), user_b uuid default gen_random_uuid(),
 client_a uuid default gen_random_uuid(), client_b uuid default gen_random_uuid(),
 job_a uuid default gen_random_uuid(), job_b uuid default gen_random_uuid(),
 doc_a uuid default gen_random_uuid(), doc_b uuid default gen_random_uuid(),
 share_a uuid, share_b uuid, share_c uuid
);
insert into wp0a_fixture default values;
grant select, update on wp0a_fixture to authenticated;

insert into auth.users (id,email)
select staff_user,'wp0a-staff@example.invalid' from wp0a_fixture union all
select backup_user,'wp0a-backup@example.invalid' from wp0a_fixture union all
select user_a,'wp0a-client-a@example.invalid' from wp0a_fixture union all
select user_b,'wp0a-client-b@example.invalid' from wp0a_fixture;
insert into public.organizations (id,name,slug) select org,'WP0A synthetic','wp0a-synthetic' from wp0a_fixture;
insert into public.organization_memberships(id,organization_id,user_id,role,display_name)
select staff,org,staff_user,'staff'::public.portal_role,'Synthetic staff' from wp0a_fixture union all
select backup,org,backup_user,'staff'::public.portal_role,'Synthetic backup' from wp0a_fixture;
insert into public.client_organizations(id,operator_organization_id,display_name)
select client_a,org,'Synthetic client A' from wp0a_fixture union all
select client_b,org,'Synthetic client B' from wp0a_fixture;
insert into public.client_memberships(operator_organization_id,client_organization_id,user_id,role)
select org,client_a,user_a,'client_admin'::public.client_membership_role from wp0a_fixture union all
select org,client_b,user_b,'client_viewer'::public.client_membership_role from wp0a_fixture;
insert into public.operations_jobs(id,organization_id,job_number,client_name,service_type,direction,status,
  cargo_summary,primary_owner_membership_id,backup_owner_membership_id,client_organization_id)
select job_a,org,'WP0A-A','Synthetic A','bulk','domestic','accepted','Synthetic cargo',staff,backup,client_a from wp0a_fixture union all
select job_b,org,'WP0A-B','Synthetic B','bulk','domestic','accepted','Synthetic cargo',staff,backup,client_b from wp0a_fixture;
insert into public.source_documents(id,organization_id,source,status,scan_status,idempotency_key,storage_path,
  original_filename,mime_type,size_bytes,sha256_hex,verified_at,verified_by_membership_id,scanned_at)
select doc_a,org,'upload'::public.document_source,'verified'::public.document_status,
  'clean'::public.document_scan_status,'wp0a-a','wp0a/a','synthetic-a.pdf','application/pdf',1,repeat('a',64),now(),staff,now() from wp0a_fixture union all
select doc_b,org,'upload'::public.document_source,'verified'::public.document_status,
  'clean'::public.document_scan_status,'wp0a-b','wp0a/b','synthetic-b.pdf','application/pdf',1,repeat('b',64),now(),staff,now() from wp0a_fixture;
insert into public.operations_job_documents(organization_id,job_id,document_id,linked_by)
select org,job_a,doc_a,staff from wp0a_fixture union all select org,job_b,doc_b,staff from wp0a_fixture;

insert into public.operations_job_documents(organization_id,job_id,document_id,linked_by)
select org,job_b,doc_a,staff from wp0a_fixture;

set local role authenticated;
select set_config('request.jwt.claim.sub',staff_user::text,true) from wp0a_fixture;
update wp0a_fixture set
 share_a=public.command_client_publication(staff,'share',jsonb_build_object('jobId',job_a,'documentId',doc_a,'displayName','Synthetic A')),
 share_b=public.command_client_publication(staff,'share',jsonb_build_object('jobId',job_b,'documentId',doc_b,'displayName','Synthetic B'));

select set_config('request.jwt.claim.sub',user_a::text,true) from wp0a_fixture;
do $$
begin
  if (select array_agg(id) from public.client_document_share_projection) is distinct from
     (select array[share_a] from wp0a_fixture) then raise exception 'Client A share isolation failed'; end if;
  begin
    perform public.command_client_publication(staff,'revoke_share',jsonb_build_object('jobId',job_a,'shareId',share_a)) from wp0a_fixture;
    raise exception 'Client unexpectedly ran a staff command';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub',user_b::text,true) from wp0a_fixture;
do $$
begin
  if (select array_agg(id) from public.client_document_share_projection) is distinct from
     (select array[share_b] from wp0a_fixture) then raise exception 'Client B share isolation failed'; end if;
end $$;

select set_config('request.jwt.claim.sub',staff_user::text,true) from wp0a_fixture;
select public.command_client_publication(staff,'revoke_share',jsonb_build_object('jobId',job_a,'shareId',share_a)) from wp0a_fixture;
update wp0a_fixture set share_c=public.command_client_publication(staff,'share',
  jsonb_build_object('jobId',job_b,'documentId',doc_a,'displayName','Synthetic second share'));
select public.command_client_publication(staff,'link_job',jsonb_build_object('jobId',job_b,'clientId',client_a)) from wp0a_fixture;
select public.command_client_publication(staff,'link_job',jsonb_build_object('jobId',job_b,'clientId',client_a)) from wp0a_fixture;
select set_config('request.jwt.claim.sub',user_a::text,true) from wp0a_fixture;
do $$ begin
  if exists (select 1 from public.client_document_share_projection) then
    raise exception 'Revoked or transferred share exposed to client A';
  end if;
end $$;
select set_config('request.jwt.claim.sub',user_b::text,true) from wp0a_fixture;
do $$ begin
  if exists (select 1 from public.client_document_share_projection) then
    raise exception 'Transferred share still exposed to the old client';
  end if;
end $$;

reset role;
do $$ begin
  if (select count(*) from public.audit_events a cross join wp0a_fixture f
      where a.actor_user_id=f.staff_user and a.actor_membership_id=f.staff
        and a.entity_id in (f.share_a,f.share_b)
        and a.event_type='client.share') <> 2
     or (select count(*) from public.audit_events a cross join wp0a_fixture f
      where a.actor_user_id=f.staff_user and a.actor_membership_id=f.staff
        and a.entity_id=f.share_a and a.event_type='client.revoke_share') <> 1 then
    raise exception 'Missing share/revoke audit evidence';
  end if;
  if (select array_agg(a.entity_id order by a.entity_id)
      from public.audit_events a cross join wp0a_fixture f
      where a.event_type='client.revoke_share_on_relink' and a.actor_membership_id=f.staff
        and a.before_state->>'client_organization_id'=f.client_b::text
        and a.after_state->>'relinked_to_client_organization_id'=f.client_a::text
        and a.after_state->>'revoked_at' is not null)
     is distinct from (select array(select id from unnest(array[share_b,share_c]) id order by id) from wp0a_fixture)
  then raise exception 'Relink did not write exactly one audit row per revoked share'; end if;
end $$;
`;

const legacyFixtures = String.raw`
alter table wp0a_fixture add column legacy_shipment uuid not null default gen_random_uuid(),
  add column legacy_grant uuid not null default gen_random_uuid(),
  add column legacy_a uuid not null default gen_random_uuid(),
  add column legacy_b uuid not null default gen_random_uuid(),
  add column job_c uuid not null default gen_random_uuid(),
  add column job_d uuid not null default gen_random_uuid();
insert into public.shipments(id,organization_id,direction,reference_number)
select legacy_shipment,org,'import','WP0A-LEGACY' from wp0a_fixture;
insert into public.shipment_client_access(id,operator_organization_id,shipment_id,client_organization_id,granted_by_membership_id)
select legacy_grant,org,legacy_shipment,client_a,staff from wp0a_fixture;
insert into public.operations_jobs(id,organization_id,job_number,client_name,service_type,direction,status,
  cargo_summary,primary_owner_membership_id,backup_owner_membership_id,client_organization_id,shipment_id)
select job_c,org,'WP0A-C','Legacy C','bulk','import','accepted','Synthetic cargo',staff,backup,client_a,legacy_shipment from wp0a_fixture union all
select job_d,org,'WP0A-D','Legacy D','bulk','import','accepted','Synthetic cargo',staff,backup,client_a,legacy_shipment from wp0a_fixture;
insert into public.operations_job_documents(organization_id,job_id,document_id,linked_by)
select org,job_c,doc_a,staff from wp0a_fixture union all
select org,job_c,doc_b,staff from wp0a_fixture union all select org,job_d,doc_b,staff from wp0a_fixture;
insert into private.client_document_shares(id,operator_organization_id,shipment_client_access_id,client_organization_id,
  source_document_id,display_name,granted_by_membership_id,granted_at,revoked_at)
select legacy_a,org,legacy_grant,client_a,doc_a,'Revoked legacy A',staff,now()-interval '2 days',now()-interval '1 day'
  from wp0a_fixture union all
select legacy_b,org,legacy_grant,client_a,doc_b,'Ambiguous legacy B',staff,now()-interval '2 days',null
  from wp0a_fixture;
-- Force the backfill inside the rollback-only fixture transaction.
comment on table private.wp0a_job_share_archive is null;
`;

const legacyAssertions = String.raw`
do $$ begin
  if not exists (select 1 from public.client_document_shares s
    join private.client_document_share_metadata m using(job_id,document_id)
    join private.client_document_shares old on old.id=m.id cross join wp0a_fixture f
    where s.job_id=f.job_c and s.document_id=f.doc_a and m.id=f.legacy_a
      and s.shared_by=f.staff and s.created_at=old.granted_at and s.revoked_at=old.revoked_at) then
    raise exception 'Unambiguous revoked share was not migrated exactly';
  end if;
  if exists (select 1 from public.client_document_shares s cross join wp0a_fixture f
    where s.job_id in(f.job_c,f.job_d) and s.document_id=f.doc_b) then
    raise exception 'Ambiguous legacy share was published';
  end if;
  if not exists (select 1 from private.client_document_shares s cross join wp0a_fixture f where s.id=f.legacy_b) then
    raise exception 'Ambiguous legacy share was lost';
  end if;
end $$;
rollback;
`;

test("job document share command audits changes and only projects current own-client shares", () => {
  const migration = readFileSync(new URL(
    "../supabase/migrations/20261204135746_consolidate_client_document_shares.sql", import.meta.url), "utf8");
  const run = spawnSync("psql", ["-X", "-v", "ON_ERROR_STOP=1", local], {
    input: [scenario, legacyFixtures, migration, migration, legacyAssertions].join("\n"), encoding: "utf8", timeout: 30_000,
    env: { NODE_ENV: "test", PATH: process.env.PATH, PGCONNECT_TIMEOUT: "5" },
  });
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr);
});
