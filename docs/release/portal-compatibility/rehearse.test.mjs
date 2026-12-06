// Synthetic-only, in-memory PostgreSQL. No database URL/driver, active worker, send, or production mode.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
const here=new URL('./',import.meta.url),migrations=new URL('../../../supabase/migrations/',here);
const local=p=>readFile(new URL(p,here),'utf8');
const extended=process.env.DS_HISTORICAL_SQL_DIR;
const d034='20261204181900_d034_portal_roles.sql',shares='20261204135746_consolidate_client_document_shares.sql';
const sql=`select
  (select count(*)::int from public.invitation_generation where status='generating') generation_unsettled,
  (select count(*)::int from public.staff_invitation_delivery where delivery_status='processing') delivery_in_flight_or_ambiguous,
  (select count(*)::int from public.staff_invitation_delivery where delivery_status in ('queued','failed')
       and (lease_token is not null or lease_until is not null)) residual_delivery_lease,
  (select count(*)::int from public.staff_invitation_delivery d where delivery_status in ('queued','failed')
       and expires_at>current_timestamp and not exists (
         select from public.staff_invitations i where (i.organization_id,i.invited_user_id,i.canonical_email,i.requested_role)
          =(d.organization_id,d.invited_user_id,d.canonical_email,d.requested_role) and
          ((i.status='pending' and not d.account_confirmed and (i.expires_at is null or i.expires_at>current_timestamp))
           or (i.status='accepted' and d.account_confirmed)))) unmatched_live_delivery,
  (select count(*)::int from (select 1 from public.staff_invitation_delivery where
     delivery_status in ('queued','failed','processing') and expires_at>current_timestamp
     group by organization_id,canonical_email having count(*)>1) x) overlapping_deliveries,
  (select count(*)::int from public.staff_invitations i where status='pending' and (expires_at is null or expires_at>current_timestamp)
     and requested_role::text not in ('administrator','director','coordinator','driver')) manual_role_disposition`;
const expected=JSON.parse(await local('synthetic-reference.json'));
const queries={
 roles:`select e.enumlabel label from pg_enum e where e.enumtypid=to_regtype('public.portal_role') order by e.enumsortorder`,
 typedColumns:`select n.nspname schema,c.relname relation,a.attname column_name from pg_attribute a join pg_class c on c.oid=a.attrelid join pg_namespace n on n.oid=c.relnamespace where a.attnum>0 and not a.attisdropped and c.relkind in ('r','p') and a.atttypid in (to_regtype('public.portal_role'),to_regtype('public.portal_role[]')) order by 1,2,3`,
 access:`select n.nspname schema,c.relname relation,c.relrowsecurity rls,c.relforcerowsecurity force_rls,has_table_privilege('anon',c.oid,'SELECT') anon_read,has_table_privilege('authenticated',c.oid,'SELECT') auth_read from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname in ('enquiries','enquiry_history','organization_memberships','staff_invitations','invitation_generation','staff_invitation_delivery') order by 1,2`,
 policies:`select schemaname,tablename,policyname,cmd,permissive,roles::text,qual,with_check from pg_policies where schemaname='public' and tablename in ('enquiries','enquiry_history') order by tablename,policyname`,
 routines:`select n.nspname schema,p.proname routine,oidvectortypes(p.proargtypes) args,p.prorettype::regtype::text result,p.prosecdef definer,p.provolatile volatility,pg_get_userbyid(p.proowner) owner,p.proconfig settings,p.prosrc definition,has_function_privilege('anon',p.oid,'EXECUTE') anon_exec,has_function_privilege('authenticated',p.oid,'EXECUTE') auth_exec,has_function_privilege('service_role',p.oid,'EXECUTE') service_exec from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='private' and p.proname in ('has_org_role','is_current_enquiry_cover')) or (n.nspname='public' and p.proname in ('reserve_invitation_generation','finalize_staff_invitation_generation','finalize_external_invitation_generation','grant_and_queue_staff_invitation','grant_and_queue_external_invitation','accept_staff_invitation','claim_staff_invitation_delivery','grant_staff_membership','manage_staff_membership')) order by 1,2,3`,
};
async function inspect(db){
 return db.transaction(async tx=>{
  await tx.exec('set transaction isolation level repeatable read,read only; set local search_path=public,pg_catalog');
  const actual={};for(const [k,q] of Object.entries(queries))actual[k]=createHash('sha256').update(JSON.stringify((await tx.query(q)).rows)).digest('hex');
  const shape=Object.keys(expected).find(k=>Object.keys(queries).every(j=>expected[k][j]===actual[j]));
  if(!shape)return {status:'STOP_SCHEMA_DRIFT',actual};
  if(shape==='canonical-pre-wp2')return {status:'NO_EXTENDED_QUEUE_HERE',actual};
  assert.equal(shape,'extended-pre-wp2');
  const counters=(await tx.query(sql)).rows[0];
  return {status:Object.values(counters).some(n=>n!==0)?'STOP_RECONCILE':'READY_FOR_NEXT_LOCAL_TEST_ONLY',actual,counters};
 });
}
async function fresh(t){const db=new PGlite({extensions:{pgcrypto}});t.after(()=>db.close());await db.exec(await local('local-platform.sql'));return db;}
test('canonical pre-D034: original schema recognized, changed policy, dependency, privilege and RLS detected',async t=>{
 const db=await fresh(t);
 for(const f of (await readdir(migrations)).filter(f=>f.endsWith('.sql')&&f<d034&&!f.startsWith('20261004')).sort())await db.exec(await readFile(new URL(f,migrations),'utf8'));
 const before=await inspect(db);assert.equal(before.status,'NO_EXTENDED_QUEUE_HERE');
 for(const [k,ddl] of [
   ['policies','alter policy enquiries_staff_read on public.enquiries using (false)'],
   ['policies','drop policy enquiries_staff_read on public.enquiries'],
   ['typedColumns','create table public.synthetic_extra_role (role public.portal_role)'],
   ['access','alter table public.enquiries disable row level security'],
   // Changing the helper owner/search path needs no synthetic access attempt to detect configuration drift.
   ['routines',"alter function private.has_org_role(uuid,public.portal_role[]) set search_path to public"],
 ]){
   const prior=await inspect(db);await db.exec(ddl);const after=await inspect(db);
   assert.equal(after.status,'STOP_SCHEMA_DRIFT',k);assert.notEqual(prior.actual[k],after.actual[k],k);
 }
});
test('extended archived lineage: matched, processing, expired, cross-company, revoked and overlapping deliveries', {skip:extended?false:'Supply the hash-pinned local archived SQL to run this separate lane.'},async t=>{
 const db=await fresh(t),archive=JSON.parse(await local('historical-sql.json')),files=[];
 for(const [f,hash] of Object.entries(archive)){
   let s=await readFile(join(extended,f),'utf8');
   assert.equal(createHash('sha256').update(s).digest('hex'),hash,f);
   if(f==='20260924000300_enquiry_lifecycle.sql'){
     assert.equal(s.split('add column payload_fingerprint text').length,2);
     s=s.replace('add column payload_fingerprint text','add column if not exists payload_fingerprint text');
   }
   files.push(s);
 }
 for(const m of files)await db.exec(m);await db.exec(await readFile(new URL(shares,migrations),'utf8'));
 assert.equal((await inspect(db)).status,'READY_FOR_NEXT_LOCAL_TEST_ONLY');
 await db.exec(`create temp table fid as select gen_random_uuid() org,gen_random_uuid() org2,gen_random_uuid() admin_user,gen_random_uuid() admin_member,gen_random_uuid() invitee,gen_random_uuid() request;
 insert into public.organizations(id,name,slug) select org,'Synthetic Operator A','synthetic-release-a' from fid union all select org2,'Synthetic Operator B','synthetic-release-b' from fid;
 insert into auth.users(id,email) select admin_user,'operator@example.invalid' from fid union all select invitee,'invitee@example.invalid' from fid;
 insert into public.organization_memberships(id,organization_id,user_id,role,display_name) select admin_member,org,admin_user,'administrator','Synthetic A' from fid;
 insert into public.staff_invitations(organization_id,canonical_email,requested_role,invited_user_id,invited_by_membership_id,status,expires_at)
    select org,'invitee@example.invalid','coordinator',invitee,admin_member,'pending',now()+interval '1 day' from fid;
 insert into public.staff_invitation_delivery(organization_id,request_id,canonical_email,requested_role,invited_user_id,account_confirmed,token_hash,link_type)
    select org,request,'invitee@example.invalid','coordinator',invitee,false,'synthetic-noncredential','invite' from fid`);
 const baseline=await inspect(db);assert.equal(baseline.status,'READY_FOR_NEXT_LOCAL_TEST_ONLY');
 for(const [fixture,reason] of [
  [`update public.staff_invitation_delivery set delivery_status='processing',lease_token=gen_random_uuid(),lease_until=now()+interval '1 minute'`,'delivery_in_flight_or_ambiguous'],
  [`update public.staff_invitation_delivery set lease_until=now()-interval '1 minute'`,'delivery_in_flight_or_ambiguous'],
  [`update public.staff_invitation_delivery set delivery_status='failed'`,'residual_delivery_lease'],
  [`update public.staff_invitation_delivery set delivery_status='queued',lease_until=null,lease_token=null,organization_id=(select org2 from fid)`,'unmatched_live_delivery'],
  [`update public.staff_invitation_delivery set organization_id=(select org from fid);update public.staff_invitations set status='revoked'`,'unmatched_live_delivery'],
  [`update public.staff_invitations set status='pending';insert into public.staff_invitation_delivery(organization_id,request_id,canonical_email,requested_role,invited_user_id,account_confirmed,token_hash,link_type) select org,gen_random_uuid(),'invitee@example.invalid','coordinator',invitee,false,'synthetic-noncredential','invite' from fid`,'overlapping_deliveries'],
  [`insert into public.invitation_generation(organization_id,canonical_email,request_id,requested_role,status,lease_token,lease_until) select org,'second@example.invalid',gen_random_uuid(),'coordinator','generating',gen_random_uuid(),now()-interval '1 minute' from fid`,'generation_unsettled'],
 ]){
   await db.exec(fixture);const result=await inspect(db);assert.equal(result.status,'STOP_RECONCILE');assert.equal(result.counters[reason],1,reason);
   assert.deepEqual(result,await inspect(db),'read-only evidence is stable');assert.ok(!JSON.stringify(result).includes('@'));
 }
});
