// Synthetic-only, in-memory PostgreSQL. No database URL/driver, active worker, send, or production mode.
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
const here=new URL('./',import.meta.url),migrations=new URL('../../../supabase/migrations/',here);
const local=p=>readFile(new URL(p,here),'utf8');
const extended=process.env.DS_HISTORICAL_SQL_DIR;
if(process.env.DS_RELEASE_STRICT==='1'&&(!extended||!process.env.DS_HISTORICAL_APP_DIR)){
 throw new Error('Strict release rehearsal requires both offline historical SQL and archived app source directories. It never accepts a database URL.');
}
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
 aclFingerprint:`select n.nspname schema,c.relname relation,c.relrowsecurity rls,c.relforcerowsecurity force_rls,has_table_privilege('anon',c.oid,'SELECT') anon_read,has_table_privilege('authenticated',c.oid,'SELECT') auth_read from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname in ('enquiries','enquiry_history','organization_memberships','staff_invitations','invitation_generation','staff_invitation_delivery') order by 1,2`,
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
   ['aclFingerprint','alter table public.enquiries disable row level security'],
   // Changing the helper owner/search path needs no synthetic access attempt to detect configuration drift.
   ['routines',"alter function private.has_org_role(uuid,public.portal_role[]) set search_path to public"],
 ]){
   const prior=await inspect(db);await db.exec(ddl);const after=await inspect(db);
   assert.equal(after.status,'STOP_SCHEMA_DRIFT',k);assert.notEqual(prior.actual[k],after.actual[k],k);
 }
});
async function archived(t) {
 const db=await fresh(t),archive=JSON.parse(await local('historical-sql.json')),files=[];
 for(const {migrationFile:f,schemaSha256:hash} of archive){
   let s=await readFile(join(extended,f),'utf8');
   assert.equal(createHash('sha256').update(s).digest('hex'),hash,f);
   if(f==='20260924000300_enquiry_lifecycle.sql'){
     assert.equal(s.split('add column payload_fingerprint text').length,2);
     s=s.replace('add column payload_fingerprint text','add column if not exists payload_fingerprint text');
   }
   files.push(s);
 }
 for(const m of files)await db.exec(m);
 await db.exec(await readFile(new URL(shares,migrations),'utf8'));
 return db;
}
const archiveOption={skip:extended?false:'Supply the hash-pinned local archived SQL to run this separate lane.'};
test('extended archived lineage: matched, processing, expired, cross-company, revoked and overlapping deliveries', archiveOption,async t=>{
 const db=await archived(t);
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

test('phase A: existing-policy parity, original WP-2 atomic refusal, and issuer lifecycle preserved',archiveOption,async t=>{
 const db=await archived(t),uuid=randomUUID;
 const orgIds=[uuid(),uuid()];
 for(const [j,org] of orgIds.entries())await db.query(
   'insert into public.organizations(id,name,slug) values($1,$2,$3)',[org,'Synthetic logistics '+j,'synthetic-compat-'+j]);
 const specs={owner:['coordinator',0],backup:['coordinator',0],cover:['coordinator',0],away:['coordinator',0],
  administrator:['administrator',0],director:['director',0],driver:['driver',0],other:['coordinator',1]};
 const actors={};
 for(const [name,[role,j]] of Object.entries(specs)){
   const a=actors[name]={user:uuid(),member:uuid(),org:orgIds[j]};
   await db.query('insert into auth.users(id,email) values($1,$2)',[a.user,name+'@example.invalid']);
   await db.query('insert into public.organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,$4,$5)',[a.member,a.org,a.user,role,name]);
 }
 await db.query(`insert into public.enquiry_triage_config(organization_id,primary_membership_id,backup_membership_id,cover_membership_id,cover_from,cover_until)
   values($1,$2,$3,$4,now()-interval '1 day',now()+interval '1 day')`,[orgIds[0],actors.owner.member,actors.backup.member,actors.cover.member]);
 async function enquiry(title,org,assigned,auditActor){
   const id=uuid();
   await db.query(`insert into public.enquiries(id,idempotency_key,payload_fingerprint,kind,name,email,subject,message,organization_id,assigned_membership_id,followup_at)
   values($1,$2,repeat('b',64),'contact','Synthetic Customer','enquiry@example.invalid',$3,'synthetic release enquiry',$4,$5,case when $5::uuid is null then null else now()+interval '1 day' end)`,[id,uuid(),title,org,assigned]);
   await db.query(`insert into public.enquiry_history(organization_id,enquiry_id,actor_membership_id,action,note,before_state,after_state)
   values($1,$2,$3,'synthetic',$4,'{}','{}')`,[org,id,auditActor,title]);
   return id;
 }
 const assignedId=await enquiry('Assigned',orgIds[0],actors.owner.member,actors.administrator.member);
 await enquiry('Unassigned',orgIds[0],null,actors.administrator.member);
 await enquiry('Other operator',orgIds[1],actors.other.member,actors.other.member);
 const as=async(role,action)=>{await db.exec('set role '+role);try{return await action();}finally{if(!db.inFailedTransaction)await db.exec('reset role');}};
 async function see(user,aal) {
   return as('authenticated',async()=>{
     await db.query("select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false)",[user,JSON.stringify({aal})]);
     const rows=(await db.query('select subject from public.enquiries order by subject')).rows.map(x=>x.subject);
     const history=(await db.query('select note from public.enquiry_history order by note')).rows.map(x=>x.note);
     assert.deepEqual(history,rows,'history has the same scope');
     return rows;
   });
 }
 const matrix=[['owner','aal1',['Assigned']],['backup','aal2',[]],['cover','aal1',['Assigned','Unassigned']],
  ['away','aal1',[]],['driver','aal2',[]],['other','aal1',['Other operator']],
  ['director','aal1',[]],['director','aal2',['Assigned','Unassigned']],
  ['administrator','aal1',[]],['administrator','aal2',['Assigned','Unassigned']]];
 async function scope(name){for(const [actor,aal,want] of matrix)assert.deepEqual(await see(actors[actor].user,aal),want,name+': '+actor+' '+aal);}
 const reserve='select public.reserve_invitation_generation($1,$2,$3,$4,$5) reservation';
 const finalize='select public.finalize_staff_invitation_generation($1,$2,$3,$4,$5,$6,$7,$8,$9)';
 async function invite(name){
   const email=name+'@example.invalid',user=uuid(),request=uuid(),actor=actors.administrator.member;
   await db.query('insert into auth.users (id,email) values ($1,$2)',[user,email]);
   const lease=(await as('service_role',()=>db.query(reserve,[actor,email,'coordinator',null,request]))).rows[0].reservation;
   assert.equal(lease.state,'acquired');
   await as('service_role',()=>db.query(finalize,[actor,user,email,'coordinator',false,request,'synthetic-noncredential','invite',lease.lease]));
   const member=(await db.query('select id from public.organization_memberships where organization_id=$1 and user_id=$2',[orgIds[0],user])).rows[0].id;
   return {user,email,request,member};
 }
 const first=await invite('pending-first'),revoked=await invite('pending-revoked');
 const queue=async()=> (await db.query(`select
   (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by request_id),'')) from public.staff_invitation_delivery x) delivery,
   (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by request_id),'')) from public.invitation_generation x) generation,
   (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by id),'')) from public.staff_invitations x) invitations`)).rows[0];
 const oldDigest=await queue(),before=await inspect(db);
 assert.equal(before.status,'READY_FOR_NEXT_LOCAL_TEST_ONLY');
 const exact=await readFile(new URL(d034,migrations),'utf8');
 await assert.rejects(db.exec(exact),err=>err.code==='42704'&&err.message.includes('enquiries_staff_read'));
 await db.exec('rollback');assert.deepEqual(await queue(),oldDigest);assert.deepEqual(await inspect(db),before);
 await scope('original');
 assert.deepEqual(await see(first.user,'aal1'),[],'a provisional invite is not access');

 const plan=()=>db.query('select request_id,d034_role,lane from private.rehearsal_wp2_pending_invitation_plan order by request_id');
 const present=()=>db.query(`select to_regclass('private.rehearsal_wp2_pending_invitation_plan') is not null active,
   exists(select from pg_policies where tablename='enquiries' and policyname='rehearsal_wp2_enquiry_guard') guarded`);
 const phase=await local('phase-a-additive.sql');
 // Both cases must abort the whole proposed transaction; no new ACL, policy, or view is left.
 for(const [fixture,message] of [
   ["update public.staff_invitation_delivery set delivery_status='processing',lease_token=gen_random_uuid(),lease_until=now()-interval '1 minute'",/unfinished or ambiguous/],
   ["update public.invitation_generation set status='queued',requested_role='driver'",/one complete reviewed binding/],
 ]){
   await db.exec('begin');
   try{await db.exec(fixture);await assert.rejects(db.exec(phase),err=>err.code==='23514'&&message.test(err.message));}
   finally{await db.exec('rollback');}
   assert.deepEqual((await present()).rows,[{active:false,guarded:false}]);assert.deepEqual(await queue(),oldDigest);
 }

 await db.exec('begin');
 try {
   await db.exec(phase);assert.deepEqual((await present()).rows,[{active:true,guarded:true}]);
   assert.deepEqual(await queue(),oldDigest,'phase A neither queues nor changes any delivery');
   assert.deepEqual((await plan()).rows.map(x=>x.request_id).sort(),[first.request,revoked.request].sort());
   assert.ok((await plan()).rows.every(x=>x.d034_role==='staff'&&x.lane==='staff_onboarding'));
   const invitePlanRelation='private.rehearsal_wp2_pending_invitation_plan';
   const grants=(await db.query(`select has_table_privilege('anon',$1,'SELECT') anon_plan,
     has_table_privilege('authenticated',$1,'SELECT') app_plan,
     has_table_privilege('service_role',$1,'SELECT') worker_plan,
     has_function_privilege('service_role','public.accept_staff_invitation(uuid,text)','EXECUTE') existing_issuer,
     has_function_privilege('authenticated','public.accept_staff_invitation(uuid,text)','EXECUTE') unintended_issuer`,[invitePlanRelation])).rows[0];
   assert.deepEqual(grants,{anon_plan:false,app_plan:false,worker_plan:false,existing_issuer:true,unintended_issuer:false});
   await scope('guarded');
   await db.query("update public.enquiry_triage_config set cover_from=now()-interval '2 days',cover_until=now()-interval '1 day'");
   assert.deepEqual(await see(actors.cover.user,'aal1'),[],'cover expires under both policies');
   // Simulate the identity service marking a recipient verified. No login, worker or send is invoked.
   await db.query("update auth.users set email_confirmed_at=now() where id in ($1,$2)",[first.user,revoked.user]);
   const accept=entry=>as('service_role',()=>db.query('select public.accept_staff_invitation($1,$2) n',[entry.user,entry.email]));
   assert.equal((await accept(first)).rows[0].n,1);assert.equal((await accept(first)).rows[0].n,0);
   await as('service_role',()=>db.query("select public.manage_staff_membership($1,$2,'revoke',null,$3)",[actors.administrator.member,revoked.member,uuid()]));
   assert.equal((await accept(revoked)).rows[0].n,0);
   assert.deepEqual((await plan()).rows,[],'an accepted or revoked invitation leaves the live plan');
   const audits=(await db.query(`select event_type,count(*)::int n from public.audit_events where entity_id in ($1,$2)
      and event_type in ('staff_invitation_accepted','staff_access_revoked') group by event_type order by event_type`,[first.member,revoked.member])).rows;
   assert.deepEqual(audits,[{event_type:'staff_access_revoked',n:1},{event_type:'staff_invitation_accepted',n:1}]);
   assert.deepEqual(await see(first.user,'aal1'),[],'accepted coordinator is not omniscient');
   await db.query("update public.enquiries set assigned_membership_id=$1 where id=$2",[first.member,assignedId]);
   assert.deepEqual(await see(first.user,'aal1'),['Assigned']);
   assert.deepEqual(await see(revoked.user,'aal1'),[]);
 }finally{await db.exec('rollback');}
 assert.deepEqual((await present()).rows,[{active:false,guarded:false}]);assert.deepEqual(await queue(),oldDigest);
 assert.deepEqual(await inspect(db),before);await scope('after rollback');
});
const enumInventorySql = `select e.typname enum_name, concat_ws('.',n.nspname,pg_describe_object(d.classid,d.objid,d.objsubid)) qualified_description,
  pg_describe_object(d.classid,d.objid,d.objsubid) object_name, d.deptype::text dependency_type,
  case d.refobjid when e.oid then 'enum' else 'array' end via,
  case
    when d.classid='pg_proc'::regclass then jsonb_build_array(pg_get_functiondef(p.oid),p.proacl::text,pg_get_userbyid(p.proowner))
    when d.classid='pg_policy'::regclass then jsonb_build_array(po.polpermissive,po.polcmd,(select jsonb_agg(case when r=0 then 'PUBLIC' else pg_get_userbyid(r) end order by r) from unnest(po.polroles) r),
      pg_get_expr(po.polqual,po.polrelid),pg_get_expr(po.polwithcheck,po.polrelid))
    when d.classid='pg_class'::regclass and d.objsubid>0 then jsonb_build_array(format_type(at.atttypid,at.atttypmod),at.attnotnull,
      pg_get_expr(ad.adbin,ad.adrelid),(
        select jsonb_agg(pg_get_constraintdef(con.oid) order by con.conname) from pg_constraint con
        where con.conrelid=d.objid and at.attnum=any(con.conkey) and con.contype='c'
      ))
    when d.classid='pg_attrdef'::regclass then jsonb_build_array(pg_get_expr(ddf.adbin,ddf.adrelid))
    when d.classid='pg_type'::regclass then jsonb_build_array(format_type(d.objid,null),d.deptype::text)
    else jsonb_build_array(d.classid::regclass::text,d.deptype::text)
  end as shape
from pg_type e
join pg_namespace en on en.oid=e.typnamespace
join pg_depend d on d.refclassid='pg_type'::regclass and d.refobjid in(e.oid,e.typarray)
left join pg_proc p on d.classid='pg_proc'::regclass and p.oid=d.objid
left join pg_policy po on d.classid='pg_policy'::regclass and po.oid=d.objid
left join pg_attrdef ddf on d.classid='pg_attrdef'::regclass and ddf.oid=d.objid
left join pg_class pc on pc.oid=case when po.oid is not null then po.polrelid when ddf.oid is not null then ddf.adrelid when d.classid='pg_class'::regclass then d.objid end
left join pg_type ty on d.classid='pg_type'::regclass and ty.oid=d.objid
left join pg_namespace n on n.oid=coalesce(p.pronamespace,pc.relnamespace,ty.typnamespace)
left join pg_attribute at on pc.oid=at.attrelid and at.attnum=d.objsubid and d.classid='pg_class'::regclass
left join pg_attrdef ad on at.attrelid=ad.adrelid and at.attnum=ad.adnum
where en.nspname='public' and e.typname in ('portal_role','client_membership_role')
order by enum_name,qualified_description,via,dependency_type`;
async function enumInventory(db){
 const rows=(await db.query(enumInventorySql)).rows;
 return rows.map(({shape,...object})=>({...object, fingerprint:createHash('sha256').update(JSON.stringify(shape)).digest('hex')}));
}

async function reviewedEnumPlan(db) {
 const known=JSON.parse(await local('phase-b-enum-plan.json'));
 const expected=known.map(({disposition,contract,...entry})=>entry);
 assert.ok(known.every(x=>['convert','preserve','stop'].includes(x.disposition)&&x.contract.length>10));
 assert.deepEqual(await enumInventory(db),expected,'Unreviewed enum dependency or definition drift: stop');
 return known;
}
test('phase B inventory: both role enums, both arrays, and exact reviewed objects are pinned',archiveOption,async t=>{
 const db=await archived(t),known=await reviewedEnumPlan(db);
 assert.equal(known.filter(k=>k.enum_name==='portal_role').length,28);
 assert.equal(known.filter(k=>k.enum_name==='client_membership_role').length,9);
 assert.equal(known.find(k=>k.object_name==='function private.has_org_role(uuid,portal_role[])').via,'array');
 for(const ddl of [
   'create table public.synthetic_unreviewed_portal_role (role public.portal_role)',
   'create table public.synthetic_unreviewed_client_roles (role public.client_membership_role[])',
   'alter policy enquiries_scoped_read on public.enquiries using (false)',
 ]){
   await db.exec('begin');
   try{await db.exec(ddl);await assert.rejects(reviewedEnumPlan(db),/enum dependency or definition drift/);}
   finally{await db.exec('rollback');}
   await reviewedEnumPlan(db);
 }
});

test('phase B shadow conversion: role provenance, expiry and reactivation without issuer change',archiveOption,async t=>{
 const db=await archived(t),uuid=randomUUID;
 const orgs=[uuid(),uuid()];
 for(const [i,id] of orgs.entries())await db.query('insert into public.organizations(id,name,slug) values($1,$2,$2)',[id,'synthetic-shadow-'+i]);
 const specs={admin:['administrator',true,0],director:['director',true,0],assigned:['coordinator',true,0],
  cover:['coordinator',true,0],other:['coordinator',true,1],driver:['driver',true,0],
  generic:['staff',false,0],oldAdmin:['portal_admin',false,0],inactive:['coordinator',false,0],finance:['finance_read_only',false,0],
  partner:['subcontractor',false,0]};
 const ids={};
 for(const [name,[role,active,j]] of Object.entries(specs)){
   const a=ids[name]={member:uuid(),user:uuid(),org:orgs[j]};
   await db.query('insert into auth.users(id,email) values($1,$2)',[a.user,name+'@example.invalid']);
   await db.query('insert into public.organization_memberships(id,organization_id,user_id,role,is_active,display_name) values($1,$2,$3,$4,$5,$6)',[a.member,a.org,a.user,role,active,name]);
 }
 const targets=[['Assigned',0,ids.assigned.member],['Unassigned',0,null],['Other team',1,ids.other.member]];
 for(const [name,i,member] of targets){
   const id=uuid(),actor=i===0?ids.admin.member:ids.other.member;
   await db.query(`insert into public.enquiries(id,idempotency_key,payload_fingerprint,kind,name,email,subject,message,organization_id,assigned_membership_id,followup_at)
   values($1,$2,repeat('b',64),'contact','Synthetic Customer','example@example.invalid',$3,'synthetic enquiry',$4,$5,case when $5::uuid is null then null else now()+interval '1 day' end)`,[id,uuid(),name,orgs[i],member]);
   await db.query(`insert into public.enquiry_history(organization_id,enquiry_id,actor_membership_id,action,note,before_state,after_state)
     values($1,$2,$3,'synthetic',$4,'{}','{}')`,[orgs[i],id,actor,name]);
 }
 await db.query(`insert into public.enquiry_triage_config(organization_id,primary_membership_id,backup_membership_id,cover_membership_id,cover_from,cover_until)
   values($1,$2,$3,$3,now()-interval '1 day',now()+interval '1 day')`,[orgs[0],ids.assigned.member,ids.cover.member]);
 const inviteUid=uuid(),req=uuid(),addr='pending-shadow@example.invalid';
 await db.query('insert into auth.users(id,email) values($1,$2)',[inviteUid,addr]);
 await db.exec('set role service_role');
 try{
   const a=[ids.admin.member,addr,'coordinator',null,req];
   const r=(await db.query('select public.reserve_invitation_generation($1,$2,$3,$4,$5) reservation',a)).rows[0].reservation;
   assert.equal(r.state,'acquired');
   await db.query('select public.finalize_staff_invitation_generation($1,$2,$3,$4,$5,$6,$7,$8,$9)',
     [ids.admin.member,inviteUid,addr,'coordinator',false,req,'synthetic-noncredential','invite',r.lease]);
 }finally{await db.exec('reset role');}
 ids.pending={user:inviteUid,org:orgs[0],member:(await db.query('select id from public.organization_memberships where user_id=$1',[inviteUid])).rows[0].id};
 const queues=async()=> (await db.query(`select
   (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by request_id),'')) from public.staff_invitation_delivery x) delivery,
   (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by request_id),'')) from public.invitation_generation x) generation,
   (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by id),'')) from public.staff_invitations x) invitations,
   (select md5(string_agg(md5(to_jsonb(x)::text),'' order by id)) from public.organization_memberships x) membership`)).rows[0];
 const first=await queues(),catalogue=await inspect(db);await reviewedEnumPlan(db);
 async function originalFingerprints(){
   const found={};
   for(const [k,q] of Object.entries(queries))found[k]=createHash('sha256').update(JSON.stringify((await db.query(q)).rows)).digest('hex');
   assert.deepEqual(found,catalogue.actual);
 }
 const exactMatrix=[
  ['admin','aal1',[]],['admin','aal2',['Assigned','Unassigned']],['director','aal1',[]],['director','aal2',['Assigned','Unassigned']],
  ['assigned','aal1',['Assigned']],['cover','aal1',['Assigned','Unassigned']],['other','aal1',['Other team']],
  ...['driver','generic','oldAdmin','inactive','finance','partner','pending'].map(name=>[name,'aal2',[]])
 ];
 async function scope(name,aal,shadow){
   const [a,b]=shadow?['private.rehearsal_wp2_shadow_enquiry','private.rehearsal_wp2_shadow_history']:['public.enquiries','public.enquiry_history'];
   await db.exec('set role authenticated');
   try {
     await db.query("select set_config('request.jwt.claim.sub',$1,false), set_config('request.jwt.claims',$2,false)",[ids[name].user,JSON.stringify({aal})]);
     const r=(await db.query('select subject from '+a+' order by subject')).rows.map(x=>x.subject);
     const history=(await db.query('select note from '+b+' order by note')).rows.map(x=>x.note);
     assert.deepEqual(history,r);return r;
   } finally {await db.exec('reset role');}
 }
 for(const [name,aal,want] of exactMatrix)assert.deepEqual(await scope(name,aal,false),want,'legacy '+name);
 const phase=await local('phase-b-shadow.sql');
 await db.exec('begin');
 try{
  await db.exec(phase);
  assert.deepEqual(await queues(),first);await originalFingerprints();await reviewedEnumPlan(db);
  for(const [name,aal,want] of exactMatrix)assert.deepEqual(await scope(name,aal,true),want,'canonical '+name);
  const provenanceRelation='private.rehearsal_wp2_shadow_provenance';
  const hidden=(await db.query("select has_table_privilege('anon',$1,'SELECT') a",[provenanceRelation])).rows[0].a;
  assert.equal(hidden,false);
  assert.equal((await db.query(`select has_table_privilege('authenticated',$1,'SELECT') auth_read,
     has_table_privilege('service_role',$1,'UPDATE') worker_write`,[provenanceRelation])).rows
     .some(x=>x.auth_read||x.worker_write),false);
  const model='private.rehearsal_wp2_shadow_member';
  // Legacy labels that collapse into admin/staff never gain historical scope solely due to activation.
  for(const name of ['generic','oldAdmin','inactive','pending']){
     await db.query('update '+model+' set is_active=true where id=$1',[ids[name].member]);
     assert.deepEqual(await scope(name,'aal2',true),[],name+' has no explicit provenance');
  }
  assert.deepEqual((await db.query('select role_label from '+model+' where id=$1',[ids.finance.member])).rows,[{role_label:null}]);
  assert.deepEqual((await db.query('select role_label from '+model+' where id=$1',[ids.partner.member])).rows,[{role_label:null}]);

  await db.query("update "+model+" set role_label='driver' where id=$1",[ids.assigned.member]);
  await db.query("update "+model+" set role_label='staff' where id=$1",[ids.assigned.member]);
  assert.deepEqual(await scope('assigned','aal1',true),[],'role rollback is not a regrant');
  await db.query("update "+model+" set is_active=false where id=$1",[ids.admin.member]);
  await db.query("update "+model+" set is_active=true where id=$1",[ids.admin.member]);
  assert.deepEqual(await scope('admin','aal2',true),[],'reactivation is not a regrant');
  await db.query("update "+model+" set user_id=$1 where id=$2",[uuid(),ids.director.member]);
  await db.query("update "+model+" set user_id=$1 where id=$2",[ids.director.user,ids.director.member]);
  assert.deepEqual(await scope('director','aal2',true),[],'identity restoration is not a regrant');
  await db.query("update "+model+" set organization_id=$1 where id=$2",[orgs[0],ids.other.member]);
  await db.query("update "+model+" set organization_id=$1 where id=$2",[orgs[1],ids.other.member]);
  assert.deepEqual(await scope('other','aal1',true),[],'tenant restoration is not a regrant');
  await db.query("update public.enquiry_triage_config set cover_from=now()-interval '2 days',cover_until=now()-interval '1 day'");
  assert.deepEqual(await scope('cover','aal1',true),[],'cover expiry remains enforced');

  assert.deepEqual(await queues(),first,'shadow mutation did not change real memberships or any old queue');
  await originalFingerprints(); // Issuer definitions and ACLs stayed unchanged inside the transaction.
 }finally{await db.exec('rollback');}
 assert.deepEqual(await queues(),first);
 assert.deepEqual(await inspect(db),catalogue);
 for(const [name,aal,want] of exactMatrix)assert.deepEqual(await scope(name,aal,false),want,'rolled back '+name);
 assert.equal((await db.query("select to_regclass('private.rehearsal_wp2_shadow_member') is null as gone")).rows[0].gone,true);
});

test('phase C split handoff: settle both senders, keep client v1 replay, and preserve external authority',archiveOption,async t=>{
 const db=await archived(t),uuid=randomUUID;
 await reviewedEnumPlan(db);
 await db.exec('begin');
 const actor=uuid(),operator=uuid(),actorUser=uuid(),other=uuid(),client=uuid(),otherClient=uuid(),
   clientUser=uuid(),driverUser=uuid(),partnerUser=uuid(),clientReq=uuid(),driverReq=uuid();
 const clientEmail='pending-client@example.invalid',driverEmail='scoped-driver@example.invalid',partnerEmail='legacy-partner@example.invalid';
 const as=async(role,fn)=>{
   await db.exec("set local role "+role);
   const result=await fn(); // On refusal the enclosing savepoint restores the role and original SQL error.
   await db.exec('reset role');return result;
 };
 const service=(q,args=[])=>as('service_role',()=>db.query(q,args));
 async function rejects(fn,message){
   await db.exec('savepoint local_rejected');
   try{await assert.rejects(fn,message);}
   finally {await db.exec('rollback to savepoint local_rejected; release savepoint local_rejected');}
 }
 try {
  for(const [i,org] of [operator,other].entries())await db.query(
   'insert into public.organizations(id,name,slug) values($1,$2,$2)',[org,'split-operator-'+i]);
  for(const [id,email] of [[actorUser,'split-admin@example.invalid'],[clientUser,clientEmail],[driverUser,driverEmail],[partnerUser,partnerEmail]])
    await db.query('insert into auth.users(id,email) values($1,$2)',[id,email]);
  await db.query(`insert into public.organization_memberships(id,organization_id,user_id,role,display_name,is_active) values
    ($1,$2,$3,'administrator','Synthetic admin',true),($4,$2,$5,'subcontractor','Synthetic historic partner',false)`,
    [actor,operator,actorUser,uuid(),partnerUser]);
  await db.query(`insert into public.client_organizations(id,operator_organization_id,display_name) values($1,$2,'Synthetic one'),($3,$4,'Synthetic two')`,
   [client,operator,otherClient,other]);
  const guarded=await local('phase-c-split-client.sql');
  const reserve='select public.reserve_client_invitation_generation($1,$2,$3,$4,$5) result';
  const finalize='select public.finalize_client_invitation_generation($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) result';
  const staffReserve='select public.reserve_invitation_generation($1,$2,$3,$4,$5) result';
  const externalFinalize='select public.finalize_external_invitation_generation($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)';
  const clientOld=[actor,clientReq,client,clientEmail,'viewer'];
  const driverArgs=[actor,driverEmail,'driver','Synthetic scoped driver',driverReq];
  const opened=(await service(reserve,clientOld)).rows[0].result;
  const external=(await service(staffReserve,driverArgs)).rows[0].result;
  assert.equal(opened.state,'acquired');assert.equal(external.state,'acquired');
  const guard=()=>db.exec(guarded);
  const generator=/unresolved invitation generation/;
  const sender=/unresolved invitation delivery/;
  const label=async()=> (await db.query(`select enum_range(null::public.client_membership_role)::text c,enum_range(null::public.portal_role)::text p`)).rows[0];
  const beforeLabel=await label();
  await rejects(guard,generator);assert.deepEqual(await label(),beforeLabel);
  await rejects(async()=>{
    await db.exec("update private.client_invitation_generation set lease_until=now()-interval '5 minutes'; update public.invitation_generation set lease_until=now()-interval '5 minutes'");
    await guard();
  },generator);
  const legacyResult=(await service(finalize,[...clientOld,clientUser,false,'synthetic-client-noncredential','invite',opened.lease])).rows[0].result;
  assert.equal(legacyResult.status,'pending');
  await rejects(guard,generator); // The driver side still has one valid generation lease.
  await service(externalFinalize,[actor,driverUser,driverEmail,'driver','Synthetic scoped driver',false,driverReq,'synthetic-driver-noncredential','invite',external.lease]);
  await rejects(guard,sender); // Neither queued item was reconciled by an operator yet.
  const cx=(await service('select id,lease_token from public.claim_client_invitation_delivery(1)')).rows[0];
  const dx=(await service('select id,lease_token from public.claim_staff_invitation_delivery(1)')).rows[0];
  assert.ok(cx.id);assert.ok(dx.id);
  await rejects(guard,sender);
  await rejects(async()=>{
   await db.exec("update public.client_invitation_delivery set lease_until=now()-interval '5 minutes';update public.staff_invitation_delivery set lease_until=now()-interval '5 minutes'");
   await guard();
  },sender);
  // No transport or provider. The old finish commands record fixture-only receipt IDs after a simulated sink acceptance.
  assert.equal((await service("select public.finish_client_invitation_delivery($1,$2,true,'synthetic-client-sink') ok",[cx.id,cx.lease_token])).rows[0].ok,true);
  await rejects(guard,sender); // A shared onboarding sender is still processing.
  await service("select public.finish_staff_invitation_delivery($1,$2,true,'synthetic-driver-sink')",[dx.id,dx.lease_token]);
  const driverReceipt=(await db.query("select delivery_status,provider_id,token_hash is null cleared from public.staff_invitation_delivery where id=$1",[dx.id])).rows[0];
  assert.deepEqual(driverReceipt,{delivery_status:'accepted',provider_id:'synthetic-driver-sink',cleared:true});
  await rejects(async()=>{
    await db.query('update public.client_invitation_delivery set provider_id=null where id=$1',[cx.id]);
    await guard();
  },sender);
  await rejects(async()=>{
    await db.query("update private.submission_receipts set payload_fingerprint=repeat('f',64) where submission_id=$1",[clientReq]);
    await guard();
  },generator);
  const original=await label();
  const clientRecords=async()=> (await db.query(`select g.payload_fingerprint generation,r.payload_fingerprint receipt,
      g.lease_token is null settled,r.result,i.status::text,i.id invitation_id,d.id delivery_id,d.provider_id,
      d.delivery_status,d.token_hash is null credential_cleared
    from private.client_invitation_generation g join private.submission_receipts r using (organization_id,submission_id)
    join public.client_invitation_delivery d using (organization_id,submission_id)
    join public.client_invitations i on i.id=d.invitation_id where g.submission_id=$1`,[clientReq])).rows[0];
  const before=await clientRecords();
  assert.equal(before.generation,before.receipt);
  assert.equal(before.status,'pending');
  assert.equal(before.delivery_status,'accepted');
  assert.equal(before.credential_cleared,true);
  const extState=async()=> (await db.query(`select
      (select md5(string_agg(md5(to_jsonb(x)::text),'' order by request_id)) from public.invitation_generation x) generation,
      (select md5(string_agg(md5(to_jsonb(x)::text),'' order by request_id)) from public.staff_invitation_delivery x) delivery,
      (select md5(string_agg(md5(to_jsonb(x)::text),'' order by id)) from public.staff_invitations x) invitations,
      (select md5(string_agg(md5(to_jsonb(x)::text),'' order by id)) from public.organization_memberships x) memberships`)).rows[0];
  const oldExt=await extState();
  const aclSql=`select n.nspname,p.proname,p.proargtypes::text,p.proacl::text,p.prosecdef,p.proconfig
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in
     ('reserve_client_invitation_generation','finalize_client_invitation_generation','reserve_invitation_generation',
      'finalize_external_invitation_generation','grant_external_membership','grant_and_queue_external_invitation',
      'accept_external_invitation','accept_staff_invitation') order by p.proname`;
  const access=async()=> (await db.query(aclSql)).rows;
  const originalAcl=await access();
  const clientBodiesSql=`select p.proname,p.prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('reserve_client_invitation_generation','finalize_client_invitation_generation')
    order by p.proname`;
  const clientBodies=(await db.query(clientBodiesSql)).rows;
  const receiptLeaseColumns=['lease_token','lease_until'];
  const legacyLeaseAssignments=receiptLeaseColumns.map(column=>`${column}=excluded.${column}`).join(',');
  const pairedLeaseAssignment=`(${receiptLeaseColumns.join(',')})=(${receiptLeaseColumns.map(column=>'excluded.'+column).join(',')})`;
  const portalSignatures=(await enumInventory(db)).filter(e=>e.enum_name==='portal_role');
  await db.exec('savepoint split_transition');
  await guard();
  assert.deepEqual(await label(),{p:original.p,c:'{client_admin,client_viewer}'});
  assert.deepEqual(await access(),originalAcl);
  assert.deepEqual((await db.query(clientBodiesSql)).rows,clientBodies.map(r=>({...r,prosrc:r.prosrc
      .replace("'viewer'::public.client_membership_role","'client_viewer'::public.client_membership_role")
      .replace("'role',p_role","'role','viewer'::text")
      .replace('on conflict(organization_id,actor_user_id,submission_id) do update set '+legacyLeaseAssignments+';',
        'on conflict(organization_id,actor_user_id,submission_id) do update set\n      '+pairedLeaseAssignment+';')})), 'reviewed role and equivalent paired lease assignment only; no change to authorization logic');
  assert.deepEqual(await extState(),oldExt);
  assert.deepEqual((await enumInventory(db)).filter(e=>e.enum_name==='portal_role'),portalSignatures);
  assert.deepEqual(await clientRecords(),before);
  const renamed=[...clientOld.slice(0,4),'client_viewer'];
  const replay=(await service(reserve,renamed)).rows[0].result;
  assert.equal(replay.state,'replayed');assert.deepEqual(replay.result,{...legacyResult,replayed:true});
  assert.deepEqual((await service(finalize,[...renamed,clientUser,false,'synthetic-client-noncredential','invite',opened.lease])).rows[0].result,{...legacyResult,replayed:true});
  await rejects(()=>service(reserve,[...renamed.slice(0,4),'client_admin']),/Only the Client access role/);
  assert.deepEqual(await clientRecords(),before);
  assert.equal((await db.query("select count(*)::int n from public.audit_events where request_id=$1 and event_type='client.invitation_queued'",[clientReq])).rows[0].n,1);
  // Simulate Auth's setup completion before invoking the unchanged, authenticated customer acceptance.
  await db.query("update auth.users set email_confirmed_at=now(),encrypted_password='synthetic-placeholder' where id=$1",[clientUser]);
  async function clientWorkspace(){
    return as('authenticated',async()=>{
     await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims','{\"aal\":\"aal1\"}',true)",[clientUser]);
     const accept=await db.query('select public.accept_client_invitation() n');
     const member=await db.query('select client_organization_id,role::text from public.client_memberships');
     const orgs=await db.query('select id from public.client_organizations');
     assert.deepEqual(member.rows,[{client_organization_id:client,role:'client_viewer'}]);
     assert.deepEqual(orgs.rows,[{id:client}]);return accept.rows[0].n;
    });
  }
  assert.equal(await clientWorkspace(),1);assert.equal(await clientWorkspace(),1); // replay returns authorization, not a new event.
  assert.equal((await db.query("select count(*)::int n from public.audit_events where entity_id=$1 and event_type='client.invitation_accepted'",[before.invitation_id])).rows[0].n,1);
  // The driver uses only the unchanged external authority; a legacy partner stays historical.
  await db.query('update auth.users set email_confirmed_at=now() where id=$1',[driverUser]);
  assert.equal((await service('select public.accept_staff_invitation($1,$2) n',[driverUser,driverEmail])).rows[0].n,0);
  assert.equal((await service('select public.accept_external_invitation($1,$2) n',[driverUser,driverEmail])).rows[0].n,1);
  assert.equal((await service('select public.accept_external_invitation($1,$2) n',[driverUser,driverEmail])).rows[0].n,0);
  assert.equal((await service('select public.accept_staff_invitation($1,$2) n',[partnerUser,partnerEmail])).rows[0].n,0);
  assert.equal((await service('select public.accept_external_invitation($1,$2) n',[partnerUser,partnerEmail])).rows[0].n,0);
  const actorState=async user=> (await db.query('select role::text,is_active from public.organization_memberships where user_id=$1',[user])).rows;
  assert.deepEqual(await actorState(driverUser),[{role:'driver',is_active:true}]);
  assert.deepEqual(await actorState(partnerUser),[{role:'subcontractor',is_active:false}]);
  assert.deepEqual(await actorState(clientUser),[]);
  assert.equal((await db.query("select count(*)::int n from public.audit_events where actor_user_id=$1 and event_type='external_invitation_accepted'",[driverUser])).rows[0].n,1);
  const owner=uuid(),ownerUser=uuid();
  await db.query("insert into auth.users(id,email) values($1,'scoped-owner@example.invalid')",[ownerUser]);
  await db.query("insert into public.organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'coordinator','Synthetic assigned owner')",[owner,operator,ownerUser]);
  const create=await service('select public.submit_operations_job($1,$2,$3) result',[owner,uuid(),{
   clientName:'Synthetic customer',serviceType:'bulk',direction:'domestic',cargoSummary:'Scoped split-driver delivery',
   handlingRequirements:[],primaryOwnerId:owner,backupOwnerId:actor,
   stops:[{type:'pickup',name:'Synthetic depot',address:'Synthetic depot address'},{type:'delivery',name:'Synthetic consignee',address:'Synthetic consignee address'}]
  }]);
  const job=create.rows[0].result.job.id;
  await service("select public.command_operations_job($1,$2,1,'accept')",[owner,job]);
  const movement=(await db.query('select id from public.operations_movements where job_id=$1',[job])).rows[0].id;
  const driverRole=(await db.query('select id from public.organization_memberships where user_id=$1',[driverUser])).rows[0].id;
  const issue=(await service('select public.issue_movement_access($1,$2,$3,$4) result',[owner,ownerUser,{
   movementId:movement,expectedVersion:2,assigneeType:'driver',assigneeName:'Synthetic scoped driver',
   driverMembershipId:driverRole,vehicleReference:'SPLIT-01',operationsContact:'Synthetic control desk',expiresAt:new Date(Date.now()+3600000).toISOString()
  },'6'.repeat(64)])).rows[0].result;
  await service('select public.assign_external_membership($1,$2,$3,$4)',[actor,issue.id,driverRole,uuid()]);
  const delegated=(await service('select public.read_external_task($1,$2) task',[driverUser,issue.id])).rows[0].task;
  assert.equal(delegated.cargoSummary,'Scoped split-driver delivery');assert.equal(delegated.stops.length,2);
  assert.ok(!Object.hasOwn(delegated,'client_organization_id')&&!Object.hasOwn(delegated,'token_hash'));
  const remaining=(await db.query(`select count(*)::int n from public.staff_invitation_delivery where delivery_status IN ('queued','processing','failed')`)).rows[0].n;
  assert.equal(remaining,0);
  await db.exec('rollback to savepoint split_transition; release savepoint split_transition');
  assert.deepEqual(await label(),beforeLabel);
  assert.deepEqual(await clientRecords(),before);assert.deepEqual(await extState(),oldExt);
  assert.deepEqual(await access(),originalAcl);
  assert.equal((await service(reserve,clientOld)).rows[0].result.state,'replayed');
 }finally {await db.exec('rollback');}
});

test('phase D versioned staff adapter makes audited state changes without switching old authority',archiveOption,async t=>{
 const db=await archived(t),uuid=randomUUID,org=uuid(),other=uuid();
 const say=(sql,args=[])=>db.query(sql,args);
 const roles={admin:['administrator',org,true],director:['director',org,true],staff:['coordinator',org,true],
   cover:['coordinator',org,true],driver:['driver',org,true],partner:['subcontractor',org,false],
   dormant:['coordinator',org,false],outside:['coordinator',other,true]};
 const roster=Object.fromEntries(Object.keys(roles).map(n=>[n,{id:uuid(),user:uuid()}]));
 for(const [id,slug] of [[org,'phase-d-synthetic'],[other,'phase-d-other']])await say('insert into public.organizations(id,name,slug) values($1,$2,$2)',[id,slug]);
 for(const [name,[role,team,active]] of Object.entries(roles)){
  const one=roster[name];
  await say('insert into auth.users(id,email) values($1,$2)',[one.user,name+'-v2@example.invalid']);
  await say(`insert into public.organization_memberships(id,organization_id,user_id,role,is_active,display_name,updated_at)
    values($1,$2,$3,$4,$5,$6,'2025-01-01T00:00:00Z')`,[one.id,team,one.user,role,active,name]);
 }
 await say(`insert into public.enquiry_triage_config(organization_id,primary_membership_id,backup_membership_id,cover_membership_id,cover_from,cover_until)
   values($1,$2,$3,$3,now()-interval '1 day',now()+interval '1 day')`,[org,roster.staff.id,roster.cover.id]);
 const old=await inspect(db),known=await reviewedEnumPlan(db);
 const phase=await local('phase-d-staff-v2.sql');
 async function apply(){await reviewedEnumPlan(db);await db.exec(phase);}
 const baselineState=async()=> (await say(`select
   (select md5(string_agg(md5(to_jsonb(x)::text),'' order by id)) from public.organization_memberships x) membership,
   (select md5(string_agg(md5(to_jsonb(x)::text),'' order by id)) from public.staff_invitations x) invitations,
   (select md5(string_agg(md5(to_jsonb(x)::text),'' order by request_id)) from public.invitation_generation x) generation,
   (select md5(string_agg(md5(to_jsonb(x)::text),'' order by request_id)) from public.staff_invitation_delivery x) delivery`)).rows[0];
 const initial=await baselineState(),inspectIssuer=`select p.proname,p.proacl::text,p.prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname='public' and p.proname in('accept_external_invitation','accept_staff_invitation','grant_external_membership','issue_movement_access','read_external_task','manage_staff_membership') order by p.proname`;
 const issuer=(await say(inspectIssuer)).rows;
 const exists=async()=> (await say("select to_regclass('private.rehearsal_staff_v2_member') is not null ok")).rows[0].ok;
 const queuing=async next=>say(`insert into public.invitation_generation(organization_id,canonical_email,request_id,requested_role,status,lease_token,lease_until)
  values($1,'phase-d-generator@example.invalid',$2,'coordinator','generating',$3,now()+$4::interval)`,[org,uuid(),uuid(),next]);
 for(const [fixture,error] of [
   [()=>db.exec("create table public.synthetic_catalogue_drift(role public.portal_role)"),/enum dependency or definition drift/],
   [()=>queuing('2 minutes'),/invitation generator is unresolved/],
   [()=>queuing('-2 minutes'),/invitation generator is unresolved/],
   [()=>say(`insert into public.staff_invitation_delivery(organization_id,request_id,canonical_email,requested_role,invited_user_id,account_confirmed,
     token_hash,link_type,delivery_status,lease_token,lease_until) values($1,$2,'phase-d-sender@example.invalid','coordinator',$3,false,
     'synthetic-noncredential','invite','processing',$4,now()-interval '5 minutes')`,[org,uuid(),roster.dormant.user,uuid()]),/invitation sender is unresolved/],
   [()=>say(`insert into public.staff_invitations(organization_id,canonical_email,requested_role,invited_user_id,invited_by_membership_id,status,expires_at)
     values($1,'phase-d-pending@example.invalid','coordinator',$2,$3,'pending',now()+interval '1 day')`,[org,roster.dormant.user,roster.admin.id]),/legacy issuer still owns a pending invitation/],
 ]){
   await db.exec('begin');
   try {await fixture();await assert.rejects(apply,error);}
   finally {await db.exec('rollback');}
   assert.equal(await exists(),false);assert.deepEqual(await baselineState(),initial);assert.deepEqual(await reviewedEnumPlan(db),known);
 }

 await db.exec('begin');
 async function as(name,aal,fn){
   await db.exec('set local role authenticated');
   await say("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[roster[name].user,JSON.stringify({aal})]);
   const result=await fn(); // A refused command rolls this role change back at the enclosing savepoint.
   await db.exec('reset role');return result;
 }
 async function refused(fn,message){
  await db.exec('savepoint v2_refusal');
  try{await assert.rejects(fn,message);}
  finally{await db.exec('rollback to savepoint v2_refusal; release savepoint v2_refusal');}
 }
 try {
  await apply();
  const v2=async who=>(await say(`select role::text,is_active,provenance,version from private.rehearsal_staff_v2_member where id=$1`,[roster[who].id])).rows[0];
  assert.deepEqual(await v2('admin'),{role:'admin',is_active:true,provenance:'privileged',version:1});
  assert.deepEqual(await v2('director'),{role:'director',is_active:true,provenance:'privileged',version:1});
  assert.deepEqual(await v2('staff'),{role:'staff',is_active:true,provenance:'assigned_or_cover',version:1});
  for(const n of ['driver','partner','dormant'])assert.equal(await v2(n),undefined);
  const acl=(await say(`select has_table_privilege('authenticated','private.rehearsal_staff_v2_member','UPDATE') direct_app_write,
   has_table_privilege('service_role','private.rehearsal_staff_v2_receipt','SELECT') worker_private_receipts`)).rows[0];
  assert.deepEqual(acl,{direct_app_write:false,worker_private_receipts:false});
  const read=(name,aal,assigned,tenant=org)=>as(name,aal,async()=>
    (await say('select private.rehearsal_staff_v2_can_read_enquiry($1,$2) allowed',[tenant,assigned])).rows[0].allowed);
  const expected=[
   ['admin','aal2',null,org,true],['admin','aal1',null,org,false],['director','aal2',null,org,true],['director','aal1',null,org,false],
   ['staff','aal1',roster.staff.id,org,true],['staff','aal1',null,org,false],['cover','aal1',null,org,true],
   ['driver','aal2',null,org,false],['partner','aal2',null,org,false],['dormant','aal2',null,org,false],['outside','aal1',null,org,false]
  ];
  for(const [name,aal,assignment,team,wanted] of expected)assert.equal(await read(name,aal,assignment,team),wanted,name+' '+aal);
  const change=(who,aal,target,version,action,newRole,request=uuid(),tenant=org)=>as(who,aal,async()=>
    (await say('select private.rehearsal_staff_v2_change($1,$2,$3,$4,$5,$6) v',[tenant,roster[target].id,version,action,newRole,request])).rows[0].v);
  const nEvents=async r=>(await say("select count(*)::int n from public.audit_events where request_id=$1 and event_type='rehearsal.staff_v2.changed'",[r])).rows[0].n;
  const snapshot=await v2('staff');
  await refused(()=>change('admin','aal1','staff',1,'role','director'),/MFA is required/);
  await refused(()=>change('director','aal2','staff',1,'role','admin'),/Only admin/);
  await refused(()=>change('admin','aal2','admin',1,'revoke',null),/last administrator/);
  await refused(()=>change('admin','aal2','outside',1,'revoke',null),/membership unavailable/);
  await refused(()=>change('admin','aal2','driver',1,'role','director'),/membership unavailable/);
  assert.deepEqual(await v2('staff'),snapshot);

  // Fail the audit write after the model UPDATE. The statement and enclosing savepoint must undo both.
  await db.exec('savepoint inject_audit_failure');
  await db.exec(`create function private.rehearsal_staff_v2_simulate_audit_failure() returns trigger
      language plpgsql as $$ begin
       if new.event_type='rehearsal.staff_v2.changed' then raise exception 'Synthetic audit unavailable'; end if;
       return new; end $$;
     create trigger rehearsal_staff_v2_audit_failure before insert on public.audit_events
      for each row execute function private.rehearsal_staff_v2_simulate_audit_failure()`);
  const failed=uuid();
  await refused(()=>change('admin','aal2','staff',1,'role','director',failed),/Synthetic audit unavailable/);
  assert.deepEqual(await v2('staff'),snapshot);assert.equal(await nEvents(failed),0);
  const didRecord=(await say('select count(*)::int n from private.rehearsal_staff_v2_receipt where request_id=$1',[failed])).rows[0].n;
  assert.equal(didRecord,0);
  await db.exec('rollback to savepoint inject_audit_failure; release savepoint inject_audit_failure');

  const changed=uuid(),reverted=uuid(),removed=uuid();
  assert.equal(await change('admin','aal2','staff',1,'role','director',changed),2);
  assert.equal(await change('admin','aal2','staff',1,'role','director',changed),2);
  assert.equal(await nEvents(changed),1);
  assert.deepEqual(await v2('staff'),{role:'director',is_active:true,provenance:null,version:2});
  assert.equal(await read('staff','aal2',roster.staff.id),false,'promotion does not manufacture privileged scope');
  await refused(()=>change('staff','aal2','cover',1,'revoke',null),/manager required/);
  await refused(()=>change('admin','aal2','staff',2,'role','staff',changed),/different inputs/);
  await refused(()=>change('admin','aal2','staff',1,'role','staff'),/state changed/);
  assert.equal(await change('admin','aal2','staff',2,'role','staff',reverted),3);
  assert.equal(await read('staff','aal1',roster.staff.id),false,'setting original role does not restore prior provenance');
  assert.equal(await nEvents(reverted),1);
  assert.equal(await change('director','aal2','staff',3,'revoke',null,removed),4);
  assert.equal(await change('director','aal2','staff',3,'revoke',null,removed),4);
  assert.equal(await nEvents(removed),1);
  assert.deepEqual(await v2('staff'),{role:'staff',is_active:false,provenance:null,version:4});
  await db.exec("update public.enquiry_triage_config set cover_from=now()-interval '2 days',cover_until=now()-interval '1 day'");
  assert.equal(await read('cover','aal1',null),false);
  assert.deepEqual(await baselineState(),initial,'all legacy staff, external and queue rows remained authoritative and unchanged');
  assert.deepEqual((await say(inspectIssuer)).rows,issuer);
  assert.deepEqual(await reviewedEnumPlan(db),known);
  // A later audited legacy lifecycle change invalidates an unchanged v2 row; restoring the string is not a regrant.
  await db.exec('savepoint legacy_observation');
  await db.exec('set local role service_role');
  await say("select public.manage_staff_membership($1,$2,'role','director',$3)",[roster.admin.id,roster.cover.id,uuid()]);
  await say("select public.manage_staff_membership($1,$2,'role','coordinator',$3)",[roster.admin.id,roster.cover.id,uuid()]);
  await db.exec('reset role');
  assert.equal(await read('cover','aal1',roster.cover.id),false,'legacy state version changed although the role string returned');
  await db.exec('rollback to savepoint legacy_observation; release savepoint legacy_observation');
 }finally{await db.exec('rollback');}
 assert.equal(await exists(),false);
 assert.deepEqual(await inspect(db),old);assert.deepEqual(await baselineState(),initial);
 assert.deepEqual((await say(inspectIssuer)).rows,issuer);
 assert.equal((await say("select count(*)::int n from public.audit_events where event_type='rehearsal.staff_v2.changed'")).rows[0].n,0);
});

test('phase E: atomic staff write fence preserves old driver and shared dispatcher contracts',archiveOption,async t=>{
 const db=await archived(t),uuid=randomUUID,org=uuid(),admin=uuid(),adminUid=uuid(),target=uuid(),targetUid=uuid(),driverUid=uuid(),driverReq=uuid();
 const actor='split-fence-admin@example.invalid',driverMail='split-fence-driver@example.invalid';
 await db.query('insert into public.organizations(id,name,slug) values($1,$2,$2)',[org,'synthetic-fenced-operator']);
 for(const [id,email] of [[adminUid,actor],[targetUid,'split-fence-staff@example.invalid'],[driverUid,driverMail]])
   await db.query('insert into auth.users (id,email) values ($1,$2)',[id,email]);
 await db.query(`insert into public.organization_memberships(id,organization_id,user_id,role,display_name)
    values($1,$2,$3,'administrator','Synthetic admin'),($4,$2,$5,'coordinator','Synthetic staff')`,[admin,org,adminUid,target,targetUid]);
 const archiveApp=process.env.DS_HISTORICAL_APP_DIR;
 const p=JSON.parse(await local('phase-e-caller-contracts.json'));
 if(archiveApp)for(const [file,sha] of Object.entries(p.archivedApplicationFingerprints)){
   const bytes=await readFile(join(archiveApp,file));assert.equal(createHash('sha256').update(bytes).digest('hex'),sha,file);
 }
 const writers=(await db.query(`select n.nspname,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','private') and p.prokind='f'
    and p.prosrc ~* '(insert[[:space:]]+into|update|delete[[:space:]]+from)[[:space:]]+public[.](organization_memberships|invitation_generation|staff_invitation_delivery|staff_invitations)'
    order by 1,2`)).rows;
 assert.deepEqual(writers,p.archiveDirectWriterInventory);
 await reviewedEnumPlan(db);
 const snapshots=async()=> (await db.query(`select p.proname,p.prosrc,p.proacl::text,p.proargtypes::text,p.prosecdef,p.proconfig
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname=any($1::text[]) order by 1`,
    [[...p.archiveDirectWriterInventory.map(x=>x.proname),'submit_legacy_access','issue_movement_access','read_external_task']])).rows;
 const previous=await snapshots(); const legacyAccess=async()=>(await db.query(`select
   has_table_privilege('service_role','public.organization_memberships','UPDATE') direct,
   has_column_privilege('service_role','public.organization_memberships','role','UPDATE') role_update,
   has_column_privilege('service_role','public.organization_memberships','display_name','UPDATE') profile_update`)).rows[0];
 const previousGrants=await legacyAccess();
 const phase=await local('phase-d-staff-v2.sql'),fence=await local('phase-e-owner-fence.sql');
 const epoch=async()=>(await db.query("select to_regclass('private.rehearsal_staff_v2_owner_epoch') is not null ok")).rows[0].ok;
 async function install(){
   await reviewedEnumPlan(db);await db.exec(phase);
   await db.exec('revoke execute on function private.rehearsal_staff_v2_change(uuid,uuid,integer,text,private.rehearsal_staff_v2_role,uuid) from authenticated');
   await db.exec(fence);
 }
 async function as(role,fn){await db.exec('set local role '+role);const v=await fn();await db.exec('reset role');return v;}
 async function refuse(fn,error){await db.exec('savepoint fenced_denial');try{await assert.rejects(fn,error);}
  finally{await db.exec('rollback to savepoint fenced_denial; release savepoint fenced_denial');}}
 const service=(sql,args=[])=>as('service_role',()=>db.query(sql,args));

 await db.exec('begin');
 try{
  // Late installation failure: rollback after every write path changed and before any release.
  await install();assert.equal(await epoch(),true);
  await assert.rejects(db.exec("do $$begin raise exception 'synthetic verification failure at the owner switch';end$$"),/synthetic verification failure/);
 }finally{await db.exec('rollback');}
 assert.equal(await epoch(),false);assert.deepEqual(await snapshots(),previous);assert.deepEqual(await legacyAccess(),previousGrants);

 await db.exec('begin');
 try{
  await install();assert.equal(await epoch(),true);
  const owner=(await db.query('select active_owner,epoch,new_staff_issuance_paused from private.rehearsal_staff_v2_owner_epoch')).rows[0];
  assert.deepEqual(owner,{active_owner:'staff_v2',epoch:2,new_staff_issuance_paused:true});
  assert.deepEqual(await legacyAccess(),{direct:false,role_update:false,profile_update:true});
  const now=await snapshots();
  const fenced=new Set(['reserve_invitation_generation','manage_staff_membership','grant_staff_membership',
    'grant_and_queue_staff_invitation','finalize_staff_invitation_generation','accept_staff_invitation']);
  assert.deepEqual(now.filter(x=>!fenced.has(x.proname)),previous.filter(x=>!fenced.has(x.proname)));
  assert.deepEqual(now.map(({prosrc,...r})=>r),previous.map(({prosrc,...r})=>r),'same callable signature/ACL through legacy routed functions');
  const bodyBefore=previous.find(x=>x.proname==='reserve_invitation_generation').prosrc;
  const bodyAfter=now.find(x=>x.proname==='reserve_invitation_generation').prosrc;
  assert.equal(bodyAfter.replace(/  IF p_role IS DISTINCT FROM 'driver'::public\.portal_role THEN\n    RAISE EXCEPTION 'Legacy staff reservation is fenced' USING ERRCODE='42501';\n  END IF;\n/,''),bodyBefore);
  const reserve="select public.reserve_invitation_generation($1,$2,$3,$4,$5) r";
  const dispatch="select public.submit_legacy_access($1,$2,$3,$4) r";
  await refuse(()=>service(reserve,[admin,'blocked-staff@example.invalid','coordinator',null,uuid()]),/Legacy staff reservation is fenced/);
  await refuse(()=>service(dispatch,[admin,uuid(),'staff.role',{membershipId:target,role:'director'}]),/Legacy staff write is fenced/);
  await refuse(()=>service("select public.grant_staff_membership($1,$2,$3,'coordinator',false,$4)",[admin,targetUid,'split-fence-staff@example.invalid',uuid()]),/Legacy staff write is fenced/);
  await refuse(()=>service("update public.organization_memberships set role='director' where id=$1",[target]),/permission denied/);
  assert.equal((await db.query('select role::text from public.organization_memberships where id=$1',[target])).rows[0].role,'coordinator');
  assert.ok((await service(dispatch,[admin,uuid(),'client.create',{name:'Synthetic client branch'}])).rows[0].r.id);

  const v2=await as('authenticated',async()=>{
   await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[adminUid,JSON.stringify({aal:'aal2'})]);
   return db.query("select private.rehearsal_staff_v2_change($1,$2,1,'role','director',$3) n",[org,target,uuid()]);
  });
  assert.equal(v2.rows[0].n,2);
  assert.equal((await db.query('select count(*)::int n from public.audit_events where entity_id=$1 and event_type=$2',[target,'rehearsal.staff_v2.changed'])).rows[0].n,1);
  assert.equal((await db.query('select role::text from public.organization_memberships where id=$1',[target])).rows[0].role,'coordinator');
  await service("update public.organization_memberships set display_name='Synthetic name update' where id=$1",[target]);
  assert.equal((await db.query('select display_name from public.organization_memberships where id=$1',[target])).rows[0].display_name,'Synthetic name update');
  // An old benign profile save also changes the source timestamp. The epoch is not a live compatibility solution.
  await refuse(()=>as('authenticated',async()=>{
   await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[adminUid,JSON.stringify({aal:'aal2'})]);
   return db.query("select private.rehearsal_staff_v2_change($1,$2,2,'role','staff',$3)",[org,target,uuid()]);
  }),/Staff v2 membership unavailable/);

  const d=(await service(reserve,[admin,driverMail,'driver','Synthetic driver',driverReq])).rows[0].r;
  assert.equal(d.state,'acquired');
  await service("select public.finalize_external_invitation_generation($1,$2,$3,'driver','Synthetic driver',false,$4,'synthetic-driver-noncredential','invite',$5)",
    [admin,driverUid,driverMail,driverReq,d.lease]);
  const work=(await service('select id,lease_token from public.claim_staff_invitation_delivery(1)')).rows[0];
  assert.ok(work.id);
  await service("select public.finish_staff_invitation_delivery($1,$2,true,'synthetic-driver-sink')",[work.id,work.lease_token]);
  await db.query("update auth.users set email_confirmed_at=now(),encrypted_password='synthetic-placeholder' where id=$1",[driverUid]);
  assert.equal((await service('select public.accept_external_invitation($1,$2) n',[driverUid,driverMail])).rows[0].n,1);
  assert.equal((await service('select public.accept_staff_invitation($1,$2) n',[driverUid,driverMail])).rows[0].n,0);
  assert.equal(await as('authenticated',async()=>{
   await db.query("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[driverUid,JSON.stringify({aal:'aal1'})]);
   return (await db.query('select public.accept_client_invitation() n')).rows[0].n;
  }),0);
  const dRoles=(await db.query('select role::text,is_active from public.organization_memberships where user_id=$1',[driverUid])).rows;
  assert.deepEqual(dRoles,[{role:'driver',is_active:true}]);
  assert.equal((await db.query('select count(*)::int n from private.rehearsal_staff_v2_member where user_id=$1',[driverUid])).rows[0].n,0);
 }finally{await db.exec('rollback');}
 assert.equal(await epoch(),false);assert.deepEqual(await snapshots(),previous);assert.deepEqual(await legacyAccess(),previousGrants);
 assert.equal((await db.query('select count(*)::int n from public.staff_invitation_delivery')).rows[0].n,0);
 await reviewedEnumPlan(db);
});

test('phase F: profile changes do not spend authorization; lifecycle or ledger replacement never restores it',archiveOption,async t=>{
 const db=await archived(t),uuid=randomUUID,org=uuid(),other=uuid();
 await reviewedEnumPlan(db);
 const accounts={};const units={
  admin:['administrator',org],named:['coordinator',org],role:['coordinator',org],
  revoked:['coordinator',org],identity:['coordinator',org],moved:['coordinator',org],key:['coordinator',org],
  reissued:['coordinator',org],extra:['driver',org],foreign:['coordinator',other]
 };
 const q=(s,p=[])=>db.query(s,p);
 for(const [id,slug] of [[org,'phase-f-synthetic'],[other,'phase-f-alternate']])await q('insert into public.organizations(id,name,slug) values($1,$2,$2)',[id,slug]);
 for(const [n,[role,organization]] of Object.entries(units)){
  const a=accounts[n]={member:uuid(),user:uuid(),email:n+'-phase-f@example.invalid'};
  await q('insert into auth.users(id,email) values($1,$2)',[a.user,a.email]);
  await q(`insert into public.organization_memberships(id,organization_id,user_id,role,display_name,updated_at)
   values($1,$2,$3,$4,$5,'2025-01-01T00:00:00Z')`,[a.member,organization,a.user,role,n]);
 }
 const baseline=await inspect(db);
 const count=async()=>(await q('select count(*)::int n from public.audit_events')).rows[0].n;
 const preCount=await count();
 const preparation=await local('phase-d-staff-v2.sql'),fence=await local('phase-e-owner-fence.sql'),revisions=await local('phase-f-authz-revision.sql');
 const admin=accounts.admin.member;
 const cmd="select private.rehearsal_staff_v2_change($1,$2,$3,$4,$5,$6) n";
 const as=async (pgRole,fn)=>{
  await db.exec('set local role '+pgRole);const result=await fn();await db.exec('reset role');return result;
 };
 async function actor(name,fn,aal='aal2'){
  return as('authenticated',async()=>{
   await q("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[accounts[name].user,JSON.stringify({aal})]);
   return fn();
  });
 }
 const allowed=(name,member=accounts[name].member,tenant=org)=>actor(name,async()=>
   (await q('select private.rehearsal_staff_v2_can_read_enquiry($1,$2) ok',[tenant,member])).rows[0].ok);
 const revision=async name=>(await q(`select r.revision,r.present,e.epoch from private.rehearsal_staff_source_revision r
                                cross join private.rehearsal_staff_source_epoch e where membership_id=$1`,[accounts[name].member])).rows[0];
 const compare=(old,now,present=true)=>{
  assert.equal(now.epoch,old.epoch);assert.equal(now.present,present);assert.ok(Number(now.revision)>Number(old.revision));
 };
 const permSql=`select p.proname,p.proacl::text,p.prosecdef,p.proconfig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' or n.nspname='private' and p.proname in ('rehearsal_staff_v2_change','rehearsal_staff_v2_can_read_enquiry') order by 1,2`;
 const legacyBodiesSql=`select p.proname,p.prosrc,p.proacl::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public'
    and p.proname in ('reserve_invitation_generation','grant_staff_membership','accept_staff_invitation','accept_external_invitation','finalize_external_invitation_generation','command_save_self_profile') order by 1`;
 await db.exec('begin');
 try {
  await db.exec(preparation);
  const permissions=(await q(permSql)).rows,legacyBodies=(await q(legacyBodiesSql)).rows;
  await db.exec(revisions);
  assert.deepEqual((await q(permSql)).rows,permissions);assert.deepEqual((await q(legacyBodiesSql)).rows,legacyBodies);
  const addedAcl=(await q(`select has_table_privilege(r,'private.rehearsal_staff_source_revision','SELECT,UPDATE,DELETE') readable_or_writable,
      has_table_privilege(r,'private.rehearsal_staff_source_epoch','SELECT,UPDATE,DELETE') epoch_access,
      has_sequence_privilege(r,'private.rehearsal_staff_source_seq','USAGE,UPDATE') seq,
      has_function_privilege(r,'private.rehearsal_staff_note_authz_change()','EXECUTE') direct_trigger,
      has_function_privilege(r,'private.rehearsal_staff_source_is_current(uuid,uuid,bigint)','EXECUTE') direct_compare
    from unnest(array['anon','authenticated','service_role']) r`)).rows;
  assert.ok(addedAcl.every(x=>Object.values(x).every(n=>n===false)));
  assert.equal(await allowed('extra'),false);assert.equal(await allowed('foreign'),false);
  const yes=['named','role','revoked','identity','moved','key','reissued'];
  for(const n of yes)assert.equal(await allowed(n),true,n+' prior');
  // Legacy audited role and activation commands exercise the real source lifecycle hooks before fencing.
  const role=accounts.role.member,rev=accounts.revoked.member;
  const beforeRole=await revision('role'),beforeRev=await revision('revoked');
  await as('service_role',async()=>{
   await q("select public.manage_staff_membership($1,$2,'role','director',$3)",[admin,role,uuid()]);
   await q("select public.manage_staff_membership($1,$2,'role','coordinator',$3)",[admin,role,uuid()]);
   await q("select public.manage_staff_membership($1,$2,'revoke',null,$3)",[admin,rev,uuid()]);
  });
  compare(beforeRole,await revision('role'));compare(beforeRev,await revision('revoked'));
  assert.equal(await allowed('role'),false,'role restore is not reauthorization');
  assert.equal(await allowed('revoked'),false,'revocation spends authority');
  const revokedNow=await revision('revoked');
  // Operator-only synthetic mutations stand in for identity recovery/re-creation. They grant no role permissions.
  await q('update public.organization_memberships set is_active=true where id=$1',[rev]);
  compare(revokedNow,await revision('revoked'));assert.equal(await allowed('revoked'),false);
  const identity=accounts.identity,backup=uuid();
  await q("insert into auth.users(id,email) values($1,'synthetic-identity-swap@example.invalid')",[backup]);
  const idBefore=await revision('identity');
  await q('update public.organization_memberships set user_id=$2 where id=$1',[identity.member,backup]);
  assert.equal(await allowed('identity'),false);
  await q('update public.organization_memberships set user_id=$2 where id=$1',[identity.member,identity.user]);
  compare(idBefore,await revision('identity'));assert.equal(await allowed('identity'),false);
  const mBefore=await revision('moved'),moved=accounts.moved.member;
  await q('update public.organization_memberships set organization_id=$2 where id=$1',[moved,other]);
  assert.equal(await allowed('moved',moved,other),false);
  await q('update public.organization_memberships set organization_id=$2 where id=$1',[moved,org]);
  compare(mBefore,await revision('moved'));assert.equal(await allowed('moved'),false);
  const kBefore=await revision('key'),originalKey=accounts.key.member,newKey=uuid();
  await q('update public.organization_memberships set id=$2 where id=$1',[originalKey,newKey]);
  compare(kBefore,await revision('key'),false);
  await q('update public.organization_memberships set id=$2 where id=$1',[newKey,originalKey]);
  compare(kBefore,await revision('key'));assert.equal(await allowed('key'),false);
  const reissued=accounts.reissued,reBefore=await revision('reissued');
  await q('delete from public.organization_memberships where id=$1',[reissued.member]);
  compare(reBefore,await revision('reissued'),false);
  await q(`insert into public.organization_memberships(id,organization_id,user_id,role,display_name,updated_at)
   values($1,$2,$3,'coordinator','reissued','2025-01-01T00:00:00Z')`,[reissued.member,org,reissued.user]);
  compare(reBefore,await revision('reissued'));assert.equal(await allowed('reissued'),false,'identical key, identity, role and timestamp are not an old grant');

  // Install the same old-writer fence as E; do not enable new staff provisioning.
  await db.exec(fence);
  const scopeBefore=await revision('named'),name=accounts.named.member;
  const ts=async()=> (await q('select updated_at::text from public.organization_memberships where id=$1',[name])).rows[0].updated_at;
  const timeBefore=await ts();
  await as('service_role',()=>q("update public.organization_memberships set display_name='Updated harmless name' where id=$1",[name]));
  assert.notEqual(await ts(),timeBefore,'archived trigger really bumped updated_at');
  assert.deepEqual(await revision('named'),scopeBefore);assert.equal(await allowed('named'),true);
  await q('update public.organization_memberships set role=role,is_active=is_active where id=$1',[name]);
  assert.deepEqual(await revision('named'),scopeBefore,'no-op authority writes do not spend a revision');
  const req=uuid();
  assert.equal((await actor('admin',()=>q(cmd,[org,name,1,'role','director',req]))).rows[0].n,2,'canonical role update still works after profile save');
  assert.equal((await q("select count(*)::int n from public.audit_events where request_id=$1 and event_type='rehearsal.staff_v2.changed'",[req])).rows[0].n,1);
  assert.equal(await allowed('named'),false,'the audited canonical change still invalidates stored scope');
  const state=(await q('select new_staff_issuance_paused from private.rehearsal_staff_v2_owner_epoch')).rows[0];
  assert.equal(state.new_staff_issuance_paused,true);
  assert.equal(await allowed('admin',null),true);
  const adminOld=await revision('admin');

  // Operator-only rebuild model: a fresh private epoch invalidates even a deliberately reused numeric revision.
  await db.exec('savepoint ledger_rebuild');
  try {
   await db.exec('drop table private.rehearsal_staff_source_revision');
   await db.exec(`create table private.rehearsal_staff_source_revision(membership_id uuid primary key,revision bigint not null,present boolean not null);
     alter table private.rehearsal_staff_source_revision enable row level security;
     revoke all on private.rehearsal_staff_source_revision from public,anon,authenticated,service_role;
     update private.rehearsal_staff_source_epoch set epoch=gen_random_uuid()`);
   await q('insert into private.rehearsal_staff_source_revision values($1,$2,true)',[admin,adminOld.revision]);
   const repaired=await revision('admin');
   assert.equal(repaired.revision,adminOld.revision);assert.notEqual(repaired.epoch,adminOld.epoch);
   assert.equal(await allowed('admin',null),false,'rebuilding a ledger cannot reuse an old grant');
  }finally{await db.exec('rollback to savepoint ledger_rebuild; release savepoint ledger_rebuild');}
  assert.equal(await allowed('admin',null),true);
  assert.deepEqual(await revision('admin'),adminOld);
 }finally{await db.exec('rollback');}
 assert.deepEqual(await inspect(db),baseline);
 assert.equal(await count(),preCount);
 assert.equal((await q("select to_regclass('private.rehearsal_staff_source_revision') is null gone")).rows[0].gone,true);
});

test('phase G: approved verified staff provisioning grants and revokes atomically with no issuer overlap',archiveOption,async t=>{
 const db=await archived(t),uuid=randomUUID,org=uuid(),other=uuid();
 await reviewedEnumPlan(db);
 const q=(s,p=[])=>db.query(s,p);
 const actors={admin:{id:uuid(),user:uuid()},director:{id:uuid(),user:uuid()},outsider:{id:uuid(),user:uuid()},approver:{id:uuid(),user:uuid()}};
 for(const [id,slug] of [[org,'synthetic-provisioning'],[other,'synthetic-provisioning-other']])await q('insert into public.organizations(id,name,slug) values($1,$2,$2)',[id,slug]);
 for(const [name,a] of Object.entries(actors)){
  await q('insert into auth.users(id,email) values($1,$2)',[a.user,name+'-sample@example.invalid']);
  await q(`insert into public.organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,$4,$5)`,
    [a.id,name==='outsider'?other:org,a.user,name==='director'?'director':'administrator',name]);
 }
 const sqlState=`select p.proname,oidvectortypes(p.proargtypes) args,p.proacl::text,p.prosrc from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname in ('grant_external_membership','finalize_external_invitation_generation','accept_external_invitation',
      'read_external_task','accept_client_invitation','claim_client_invitation_delivery','claim_staff_invitation_delivery','grant_staff_membership')
   order by 1,2`;
 const known=await inspect(db),beforeCount=(await q('select count(*)::int n from public.audit_events')).rows[0].n;
 function run(sql,args){return q(sql,args);}
 async function as(name,aal,fn){
   const who=actors[name]?.user||name;
   await db.exec('set local role authenticated');
   await q("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[who,JSON.stringify({aal})]);
   const result=await fn();
   await db.exec('reset role');return result;
 }
 async function refused(fn,error){
   await db.exec('savepoint provision_refusal');
   try{await assert.rejects(fn,error);}
   finally{await db.exec('rollback to savepoint provision_refusal; release savepoint provision_refusal');}
 }
 const invoke=(actor,aal,action,input,seen,req=uuid(),group=org)=>as(actor,aal,async()=>
   (await run('select private.rehearsal_staff_provision($1,$2,$3,$4,$5) r',[group,action,input,seen,req])).rows[0].r);
 const state=async id=>(await q(`select user_id,role::text,origin,is_active,version,provenance from private.rehearsal_staff_v2_member where id=$1`,[id])).rows[0];
 const events=async req=>(await q("select count(*)::int n from public.audit_events where request_id=$1 and event_type like 'rehearsal.staff_provision.%'",[req])).rows[0].n;
 const newUser=async(label,confirmed=true)=>{
   const id=uuid();
   await q("insert into auth.users(id,email,email_confirmed_at) values($1,$2,case when $3 then now() end)",[id,label+'@example.invalid',confirmed]);
   return id;
 };
 const approval=async(subject,{role='staff',group=org,approver=actors.admin.id,ttl='1 day',withReadiness=true,readinessTtl='12 hours',cancelled=false}={})=>{
   const id=uuid();
   await q(`insert into private.rehearsal_staff_provision_approval(organization_id,id,subject_id,role,approved_by,expires_at,cancelled_at)
      values($1,$2,$3,$4,$5,now()+$6::interval,case when $7 then now() end)`,[group,id,subject,role,approver,ttl,cancelled]);
   if(withReadiness)await q(`insert into private.rehearsal_staff_verified_readiness values($1,$2,$3,$4,now()-interval '1 day',now()+$5::interval)`,
      [group,id,subject,uuid(),readinessTtl]);
   return id;
 };
 const queueDigest=async()=> (await q(`select
   (select count(*)::int from public.staff_invitation_delivery) staff_delivery,
   (select count(*)::int from public.client_invitation_delivery) client_delivery,
   (select count(*)::int from public.invitation_generation) external_generation,
   (select count(*)::int from private.client_invitation_generation) client_generation`)).rows[0];
 await db.exec('begin');
 try {
  await db.exec(await local('phase-d-staff-v2.sql'));
  await db.exec(await local('phase-f-authz-revision.sql'));
  await db.exec(await local('phase-e-owner-fence.sql'));
  const ownerBefore=(await q('select * from private.rehearsal_staff_v2_owner_epoch')).rows[0];
  const originalExternal=(await q(sqlState)).rows;
  await db.exec(await local('phase-g-canonical-provision.sql'));
  assert.deepEqual((await q(sqlState)).rows,originalExternal);
  assert.deepEqual((await q('select * from private.rehearsal_staff_v2_owner_epoch')).rows[0],ownerBefore);
  assert.equal(ownerBefore.new_staff_issuance_paused,true,'real platform Auth and sender provisioning are still paused');
  const queues=await queueDigest();
  const acl=(await q(`select has_table_privilege(r,'private.rehearsal_staff_provision_approval','INSERT,UPDATE,SELECT') approvals,
   has_table_privilege(r,'private.rehearsal_staff_verified_readiness','INSERT,UPDATE,SELECT') readiness,
   has_table_privilege(r,'private.rehearsal_staff_provision_receipt','SELECT') receipts
   from unnest(array['anon','authenticated','service_role']) r`)).rows;
  assert.ok(acl.every(x=>Object.values(x).every(v=>v===false)));
  const memberUser=await newUser('new-staff-synthetic'),approved=await approval(memberUser);
  const privUser=await newUser('new-admin-synthetic'),privileged=await approval(privUser,{role:'admin'});
  await refused(()=>invoke('admin','aal1','grant',privileged,0),/Current MFA/);
  await refused(()=>invoke('director','aal2','grant',privileged,0),/Current administrator/);
  await refused(()=>invoke('outsider','aal2','grant',approved,0),/Current administrator/);
  await refused(()=>invoke('admin','aal2','grant',uuid(),0),/approval is missing/);
  await refused(()=>invoke('admin','aal2','grant',approved,1),/Invalid staff provisioning request/);

  const unknown=await newUser('unverified-staff-synthetic',false),unverified=await approval(unknown);
  const missing=await approval(await newUser('readiness-missing-synthetic'),{withReadiness:false});
  const expiredReadiness=await approval(await newUser('readiness-expired-synthetic'),{readinessTtl:'-1 second'});
  const expiredApproval=await approval(await newUser('approval-expired-synthetic'),{ttl:'-1 second'});
  const cancelled=await approval(await newUser('approval-cancelled-synthetic'),{cancelled:true});
  const expiredApprover=await approval(await newUser('approver-revoked-synthetic'),{approver:actors.approver.id});
  // The fixture owner expires the approver lifecycle without enabling the fenced old staff issuer.
  await q('update public.organization_memberships set is_active=false where id=$1',[actors.approver.id]);
  for(const x of [unverified,missing,expiredReadiness])await refused(()=>invoke('admin','aal2','grant',x,0),/Verified onboarding readiness/);
  for(const x of [expiredApproval,cancelled])await refused(()=>invoke('admin','aal2','grant',x,0),/approval is missing, expired or cancelled/);
  await refused(()=>invoke('admin','aal2','grant',expiredApprover,0),/approval no longer has a current administrator/);

  const driver=await newUser('driver-existing-synthetic'),partner=await newUser('partner-existing-synthetic'),client=await newUser('client-existing-synthetic');
  await q(`insert into public.organization_memberships(id,organization_id,user_id,role,display_name,is_active)
      values($1,$2,$3,'driver','Existing driver',true),($4,$2,$5,'subcontractor','Historical partner',false)`,[uuid(),org,driver,uuid(),partner]);
  const clientOrg=uuid();
  await q("insert into public.client_organizations(id,operator_organization_id,display_name) values($1,$2,'Existing client')",[clientOrg,other]);
  await q("insert into public.client_memberships(operator_organization_id,client_organization_id,user_id,role,is_active) values($1,$2,$3,'viewer',true)",[other,clientOrg,client]);
  for(const n of [driver,partner,client]){
    const wrong=await approval(n);
    await refused(()=>invoke('admin','aal2','grant',wrong,0),/existing or unresolved authority lane/);
  }
  const req=uuid();
  // Late database error after insert/approval consumption: no grant, receipt or consumption is allowed to survive.
  await db.exec('savepoint force_provision_audit_failure');
  await db.exec(`create function private.rehearsal_staff_provision_audit_failure() returns trigger language plpgsql as $$
     begin if new.event_type='rehearsal.staff_provision.grant' then raise exception 'Synthetic grant audit write failed';end if;return new;end $$;
     create trigger rehearse_provision_audit_failure before insert on public.audit_events for each row execute function private.rehearsal_staff_provision_audit_failure()`);
  await refused(()=>invoke('admin','aal2','grant',approved,0,req),/Synthetic grant audit write failed/);
  assert.equal((await q('select consumed_request from private.rehearsal_staff_provision_approval where id=$1',[approved])).rows[0].consumed_request,null);
  assert.equal((await q('select count(*)::int n from private.rehearsal_staff_v2_member where user_id=$1',[memberUser])).rows[0].n,0);
  assert.equal((await q('select count(*)::int n from private.rehearsal_staff_provision_receipt where request_id=$1',[req])).rows[0].n,0);
  await db.exec('rollback to savepoint force_provision_audit_failure; release savepoint force_provision_audit_failure');

  const granted=await invoke('admin','aal2','grant',approved,0,req);
  assert.deepEqual(await invoke('admin','aal2','grant',approved,0,req),{...granted,replayed:true});
  assert.equal(await events(req),1);
  assert.deepEqual(await state(granted.memberId),{user_id:memberUser,role:'staff',origin:'canonical',is_active:true,version:1,provenance:null});
  assert.equal((await q('select count(*)::int n from public.organization_memberships where user_id=$1',[memberUser])).rows[0].n,0,'no legacy copy');
  await refused(()=>invoke('admin','aal2','grant',approved,0),/approval already consumed/);
  await refused(()=>invoke('admin','aal2','grant',privileged,0,req),/conflicts with its receipt/);
  const repeatSubject=await approval(memberUser);
  await refused(()=>invoke('admin','aal2','grant',repeatSubject,0),/existing or unresolved authority lane/);
  const privReq=uuid(),newAdmin=await invoke('admin','aal2','grant',privileged,0,privReq);
  assert.equal((await state(newAdmin.memberId)).role,'admin');
  assert.equal(await events(privReq),1);
  await refused(()=>invoke(privUser,'aal2','revoke',granted.memberId,1),/Current administrator/);
  const revoke=uuid();
  await refused(()=>invoke('director','aal2','revoke',newAdmin.memberId,1),/Current administrator/);
  await refused(()=>invoke('admin','aal2','revoke',granted.memberId,2),/staff state changed/);
  const ended=await invoke('admin','aal2','revoke',granted.memberId,1,revoke);
  assert.equal(ended.currentlyActive,false);assert.equal(ended.recordedVersion,2);
  assert.deepEqual(await invoke('admin','aal2','revoke',granted.memberId,1,revoke),{...ended,replayed:true});
  assert.deepEqual(await invoke('admin','aal2','grant',approved,0,req),{...granted,currentlyActive:false,replayed:true});
  assert.deepEqual(await state(granted.memberId),{user_id:memberUser,role:'staff',origin:'canonical',is_active:false,version:2,provenance:null});
  assert.equal(await events(req),1);assert.equal(await events(revoke),1);
  await refused(()=>invoke('admin','aal2','grant',repeatSubject,0),/existing or unresolved authority lane/);
  assert.deepEqual(await queueDigest(),queues);
  assert.deepEqual((await q(sqlState)).rows,originalExternal);
 }finally{await db.exec('rollback');}
 assert.equal((await q("select to_regclass('private.rehearsal_staff_provision_approval') is null as gone")).rows[0].gone,true);
 assert.deepEqual(await inspect(db),known);
 assert.equal((await q('select count(*)::int n from public.audit_events')).rows[0].n,beforeCount);
});

test('release checkpoint: ordered staff, client and driver handoff restores a separate old-lineage database',archiveOption,async t=>{
 const db=await archived(t),uuid=randomUUID,org=uuid(),other=uuid(),adminUid=uuid(),admin=uuid();
 const staff={user:uuid(),email:'pre-cutover-staff@example.invalid',request:uuid()},client={user:uuid(),email:'pre-cutover-client@example.invalid',request:uuid(),id:uuid()},
   driver={user:uuid(),email:'post-cutover-driver@example.invalid',request:uuid()},newStaff={user:uuid(),email:'post-cutover-staff@example.invalid',request:uuid(),approval:uuid()};
 const q=(sql,args=[])=>db.query(sql,args);
 for(const [o,n] of [[org,'isolated-release-fixture'],[other,'separate-operator-fixture']])await q('insert into public.organizations(id,name,slug) values($1,$2,$2)',[o,n]);
 for(const {user,email} of [{user:adminUid,email:'release-admin@example.invalid'},staff,client,driver,newStaff])
   await q('insert into auth.users(id,email) values($1,$2)',[user,email]);
 await q("insert into public.organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'administrator','Release admin')",[admin,org,adminUid]);
 await q("insert into public.client_organizations(id,operator_organization_id,display_name) values($1,$2,'Synthetic client'),($3,$4,'Other client')",[client.id,org,uuid(),other]);
 let restored;
 t.after(async()=>{if(restored)await restored.close();});
 const base=await inspect(db),catalogue=await reviewedEnumPlan(db);
 assert.equal(base.status,'READY_FOR_NEXT_LOCAL_TEST_ONLY');
 const sourceBackup=await db.dumpDataDir('gzip');
 assert.ok(sourceBackup.size>0);
 const counts=async d=>(await d.query(`select
   (select count(*)::int from public.organization_memberships) staff,
   (select count(*)::int from public.client_memberships) clients,
   (select count(*)::int from public.client_invitation_delivery) client_outbox,
   (select count(*)::int from public.staff_invitation_delivery) old_outbox,
   (select count(*)::int from public.audit_events) audit`)).rows[0];
 const expectedBase=await counts(db);
 async function sql(rel){await db.exec(await local(rel));}
 async function role(pgRole,fn,who,aal){
   await db.exec('set local role '+pgRole);
   if(who)await q("select set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claims',$2,true)",[who,JSON.stringify({aal})]);
   const result=await fn();await db.exec('reset role');return result;
 }
 const rpc=(s,p=[])=>role('service_role',()=>q(s,p));
 async function refuses(fn,why){await db.exec('savepoint release_probe');try{await assert.rejects(fn,why);}finally{await db.exec('rollback to savepoint release_probe; release savepoint release_probe');}}
 const reserve="select public.reserve_invitation_generation($1,$2,$3,$4,$5) r";
 const clientReserve="select public.reserve_client_invitation_generation($1,$2,$3,$4,$5) r";
 async function settled(lane){
   assert.match(lane,/^(client|staff)$/);
   const claimed=(await rpc('select id,lease_token from public.claim_'+lane+'_invitation_delivery(1)')).rows;
   assert.equal(claimed.length,1);
   await rpc("select public.finish_"+lane+"_invitation_delivery($1,$2,true,'synthetic-release-sink')", [claimed[0].id,claimed[0].lease_token]);
 }
 async function verify(user){
   await q("update auth.users set email_confirmed_at=now(),encrypted_password='fixture-not-a-password' where id=$1",[user]);
 }
 const staffAccess=async(user,assigned,aal='aal1')=>role('authenticated',async()=>
   (await q('select private.rehearsal_staff_v2_can_read_enquiry($1,$2) ok',[org,assigned])).rows[0].ok,user,aal);
 await db.exec('begin');
 try{
   const lease=(await rpc(reserve,[admin,staff.email,'coordinator',null,staff.request])).rows[0].r;
   await rpc("select public.finalize_staff_invitation_generation($1,$2,$3,'coordinator',false,$4,'synthetic-staff-noncredential','invite',$5)",
     [admin,staff.user,staff.email,staff.request,lease.lease]);
   const cl=(await rpc(clientReserve,[admin,client.request,client.id,client.email,'viewer'])).rows[0].r;
   await rpc("select public.finalize_client_invitation_generation($1,$2,$3,$4,'viewer',$5,false,'synthetic-client-noncredential','invite',$6)",
     [admin,client.request,client.id,client.email,client.user,cl.lease]);
   // Refuse the transition on unverified sends; receipts are made by the historical fixture worker, not a provider.
   await refuses(()=>sql('phase-c-split-client.sql'),/unresolved invitation delivery/);
   await settled('staff');await settled('client');
   await verify(staff.user);
   assert.equal((await rpc("select public.accept_staff_invitation($1,$2) n",[staff.user,staff.email])).rows[0].n,1);
   const oldStaff=(await q('select id from public.organization_memberships where user_id=$1',[staff.user])).rows[0].id;
   await sql('phase-c-split-client.sql');
   assert.equal((await rpc(clientReserve,[admin,client.request,client.id,client.email,'client_viewer'])).rows[0].r.state,'replayed');
   await sql('phase-d-staff-v2.sql');await sql('phase-f-authz-revision.sql');
   await db.exec('revoke execute on function private.rehearsal_staff_v2_change(uuid,uuid,integer,text,private.rehearsal_staff_v2_role,uuid) from authenticated');
   await sql('phase-e-owner-fence.sql');await sql('phase-g-canonical-provision.sql');
   assert.equal(await staffAccess(staff.user,oldStaff),true);
   assert.equal(await staffAccess(staff.user,null),false);
   assert.equal(await staffAccess(adminUid,null),false);
   assert.equal(await staffAccess(adminUid,null,'aal2'),true);
   await rpc("update public.organization_memberships set display_name='Synthetic revised profile' where id=$1",[oldStaff]);
   assert.equal(await staffAccess(staff.user,oldStaff),true);

   await verify(newStaff.user);
   await q("insert into private.rehearsal_staff_provision_approval(organization_id,id,subject_id,role,approved_by,expires_at) values($1,$2,$3,'staff',$4,now()+interval '1 hour')",[org,newStaff.approval,newStaff.user,admin]);
   await q("insert into private.rehearsal_staff_verified_readiness values($1,$2,$3,$4,now(),now()+interval '1 hour')",[org,newStaff.approval,newStaff.user,uuid()]);
   const canonical=()=>role('authenticated',async()=>(await q("select private.rehearsal_staff_provision($1,'grant',$2,0,$3) r",
      [org,newStaff.approval,newStaff.request])).rows[0].r,adminUid,'aal2');
   const granted=await canonical();assert.equal(granted.currentlyActive,true);
   assert.deepEqual(await canonical(),{...granted,replayed:true});
   assert.equal(await staffAccess(newStaff.user,granted.memberId),false,'new grants do not imply legacy scope/login');
   assert.equal((await q("select count(*)::int n from public.audit_events where request_id=$1 and event_type='rehearsal.staff_provision.grant'",[newStaff.request])).rows[0].n,1);
   await refuses(()=>rpc(reserve,[admin,'old-staff-lane@example.invalid','coordinator',null,uuid()]),/Legacy staff reservation is fenced/);

   const dl=(await rpc(reserve,[admin,driver.email,'driver','Synthetic driver',driver.request])).rows[0].r;
   await rpc("select public.finalize_external_invitation_generation($1,$2,$3,'driver','Synthetic driver',false,$4,'synthetic-driver-noncredential','invite',$5)",
     [admin,driver.user,driver.email,driver.request,dl.lease]);await settled('staff');await verify(driver.user);
   assert.equal((await rpc('select public.accept_external_invitation($1,$2) n',[driver.user,driver.email])).rows[0].n,1);
   assert.equal((await rpc('select public.accept_staff_invitation($1,$2) n',[driver.user,driver.email])).rows[0].n,0);
   await role('authenticated',async()=>assert.equal((await q('select public.accept_client_invitation() n')).rows[0].n,0),driver.user,'aal1');
   assert.equal(await staffAccess(driver.user,null),false);

   await verify(client.user);
   await role('authenticated',async()=>{
     assert.equal((await q('select public.accept_client_invitation() n')).rows[0].n,1);
     assert.deepEqual((await q('select id from public.client_organizations')).rows,[{id:client.id}]);
   },client.user,'aal1');
   assert.equal(await staffAccess(client.user,null),false);
   assert.equal((await q("select new_staff_issuance_paused from private.rehearsal_staff_v2_owner_epoch")).rows[0].new_staff_issuance_paused,true);
 }finally{await db.exec('rollback');}
 assert.deepEqual(await inspect(db),base);assert.deepEqual(await counts(db),expectedBase);
 restored=new PGlite({extensions:{pgcrypto},loadDataDir:sourceBackup});
 await restored.waitReady;
 assert.deepEqual(await inspect(restored),base);
 assert.deepEqual(await reviewedEnumPlan(restored),catalogue);
 assert.deepEqual(await counts(restored),expectedBase);
 assert.equal((await restored.query("select to_regclass('private.rehearsal_staff_v2_owner_epoch') is null as old_issuer")).rows[0].old_issuer,true);
 await restored.query("insert into public.organizations(id,name,slug) values($1,'Synthetic recovery canary','synthetic-recovery-canary')",[uuid()]);
 assert.equal((await q("select count(*)::int n from public.organizations where slug='synthetic-recovery-canary'")).rows[0].n,0);
 assert.equal((await restored.query("select count(*)::int n from public.organizations where slug='synthetic-recovery-canary'")).rows[0].n,1);
});
