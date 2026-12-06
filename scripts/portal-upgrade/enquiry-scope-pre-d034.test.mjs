import assert from 'node:assert/strict';
import { createHash, randomUUID as uid } from 'node:crypto';
import { lstat, readFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';

const archiveRoot = process.env.DS_HISTORICAL_SQL_DIR;
const evidenceRoot = process.env.DS_PORTAL_REHEARSAL_DIR;
const pin = '0e56c56be44440620a334ae1daad965c5b500600';
const archivePin = '68f6317a2b31436a35d9654f7ba4e86849aa058575176b20e94eff50b87f4205';
const options = { skip: !!archiveRoot && !!evidenceRoot ? false : 'Reviewed local archive and exact #64 evidence required' };
if (process.env.DS_ARCHIVE_BRIDGE_STRICT === '1' && options.skip) throw Error(options.skip);
const local = new URL('./', import.meta.url);
const currentMigrations = fileURLToPath(new URL('../../supabase/migrations/', local));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

async function pinnedSource(root, file, expected) {
  if (!isAbsolute(root) || /^[/\\]{2}/.test(root)) throw Error('Use an absolute local path for reviewed inputs, not a URI/UNC path.');
  assert.match(file, /^[a-z0-9-][a-z0-9_.-]+$/);
  const path = join(root,file);
  const stat = await lstat(path);
  assert.ok(stat.isFile() && stat.size<250000, 'Reviewed source must be a bounded regular local file');
  const bytes = await readFile(path);
  assert.equal(sha(bytes),expected,file);
  return bytes.toString('utf8');
}
const catalogSql = `select t.typname enum_name, pg_describe_object(d.classid,d.objid,d.objsubid) object_name,
  d.deptype::text dependency_type, case d.refobjid when t.oid then 'enum' else 'array' end via
 from pg_type t join pg_namespace n on n.oid=t.typnamespace
 join pg_depend d on d.refclassid='pg_type'::regclass and d.refobjid in(t.oid,t.typarray)
 where n.nspname='public' and t.typname in ('portal_role','client_membership_role')`;
const norm = rows => rows.map(x=>[x.enum_name,x.object_name,x.dependency_type,x.via].join(' / ')).sort();
const queueState = `select
  (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by request_id),'')) from public.invitation_generation x) generation,
  (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by request_id),'')) from public.staff_invitation_delivery x) delivery,
  (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by id),'')) from public.staff_invitations x) invitations,
  (select md5(coalesce(string_agg(md5(to_jsonb(x)::text),'' order by id),'')) from public.organization_memberships x) memberships`;
const contractsSql = `select n.nspname,p.proname,oidvectortypes(p.proargtypes) args,p.prosrc,p.prosecdef,p.proconfig,p.proacl::text
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where (n.nspname='public' and (p.proname like '%invitation%' or p.proname in('grant_external_membership','manage_staff_membership')))
 or (n.nspname='private' and p.proname in ('has_org_role','is_current_enquiry_cover')) order by 1,2,3`;

async function prepare(t) {
  const names = JSON.parse(await pinnedSource(evidenceRoot,'historical-sql.json',archivePin));
  const expected = norm(JSON.parse(await pinnedSource(evidenceRoot,'phase-b-enum-plan.json','3f0ebcacce53aee6a8037b3bcb245397ff99fc9771f76ac2b6b86d279cb74c56')));
  const shim = await pinnedSource(evidenceRoot,'local-platform.sql','679a1d0bba97a7c5575329f256bc39421a657ddfb965dd3e3a2dbe4b0a65d3d3');
  const [shares,original]=await Promise.all([
    pinnedSource(currentMigrations,'20261204135746_consolidate_client_document_shares.sql','ed7865974521367218303ba86db99703fcee31538d85d497f369a637b1f5fe1b'),
    pinnedSource(currentMigrations,'20261204181900_d034_portal_roles.sql','ca9bc413664d2ac9cef34c3538986dcf2bef1a51d0777dcfcbacfc314a669112'),
  ]);
  const archived=await Promise.all(Object.entries(names).map(async ([file,digest])=>{
    let s=await pinnedSource(archiveRoot,file,digest);
    if(file==='20260924000300_enquiry_lifecycle.sql'){
      assert.equal(s.split('add column payload_fingerprint text').length,2);
      s=s.replace('add column payload_fingerprint text','add column if not exists payload_fingerprint text');
    }
    return s;
  }));
  const db=new PGlite({extensions:{pgcrypto}});t.after(()=>db.close());await db.exec(shim);
  for(const s of archived)await db.exec(s);
  await db.exec(shares);
  assert.equal(expected.length,37);
  assert.deepEqual(norm((await db.query(catalogSql)).rows),expected);
  return {db,original,expected,bridge:await readFile(new URL('enquiry-scope-pre-d034.scratch.sql',local),'utf8')};
}

test('archived enquiry compatibility changes the real policy and no issuer or role values',options,async t=>{
 const {db,bridge,original,expected}=await prepare(t);
 await assert.rejects(db.exec(original),err=>err.code==='42704'&&err.message.includes('enquiries_staff_read'));
 await db.exec('rollback');
 assert.deepEqual(norm((await db.query(catalogSql)).rows),expected);
 const q=(s,values=[])=>db.query(s,values),a=uid(),b=uid();
 const actors={}, roles={
  admin:['administrator',a,true],director:['director',a,true],owner:['coordinator',a,true],cover:['coordinator',a,true],
  unassigned:['coordinator',a,true],other:['coordinator',b,true],driver:['driver',a,true],historicalStaff:['staff',a,false],
  historicAdmin:['portal_admin',a,false],finance:['finance_read_only',a,false],partner:['subcontractor',a,false],pending:['coordinator',a,false],
 };
 for(const [team,n] of [[a,'scope-fixture-a'],[b,'scope-fixture-b']])await q('insert into public.organizations(id,name,slug) values($1,$2,$2)',[team,n]);
 for(const [n,[role,team,active]] of Object.entries(roles)){
  const row=actors[n]={user:uid(),member:uid(),mail:n.toLowerCase()+'@example.invalid'};
  await q('insert into auth.users(id,email) values($1,$2)',[row.user,row.mail]);
  await q('insert into public.organization_memberships(id,organization_id,user_id,role,display_name,is_active) values($1,$2,$3,$4,$5,$6)',
    [row.member,team,row.user,role,n,active]);
 }
 for(const [name,team,assigned,actor] of [
  ['Assigned',a,actors.owner.member,actors.admin.member],['Unassigned',a,null,actors.admin.member],
  ['Other operator',b,actors.other.member,actors.other.member],
 ]){
  const id=uid();
  await q(`insert into public.enquiries(id,idempotency_key,payload_fingerprint,kind,name,email,subject,message,organization_id,assigned_membership_id,followup_at)
   values($1,$2,repeat('b',64),'contact','Synthetic consignment','scope@example.invalid',$3,'fixture',$4,$5,case when $5::uuid is null then null else now()+interval '1 day' end)`,[id,uid(),name,team,assigned]);
  await q(`insert into public.enquiry_history(organization_id,enquiry_id,actor_membership_id,action,note,before_state,after_state)
   values($1,$2,$3,'fixture',$4,'{}','{}')`,[team,id,actor,name]);
 }
 await q(`insert into public.enquiry_triage_config(organization_id,primary_membership_id,backup_membership_id,cover_membership_id,cover_from,cover_until)
   values($1,$2,$3,$3,now()-interval '1 day',now()+interval '1 day')`,[a,actors.owner.member,actors.cover.member]);
 async function as(role,fn){await db.exec('set role '+role);const result=await fn();await db.exec('reset role');return result;}
 const srv=(s,args)=>as('service_role',()=>q(s,args));
 async function sees(name,aal){return as('authenticated',async()=>{
   await q("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[actors[name].user,JSON.stringify({aal})]);
   const enquiry=(await q('select subject from public.enquiries order by subject')).rows.map(r=>r.subject);
   const history=(await q('select note from public.enquiry_history order by note')).rows.map(r=>r.note);
   assert.deepEqual(history,enquiry);return enquiry;
 });}
 const matrix=[['admin','aal1',[]],['admin','aal2',['Assigned','Unassigned']],['director','aal1',[]],['director','aal2',['Assigned','Unassigned']],
   ['owner','aal1',['Assigned']],['cover','aal1',['Assigned','Unassigned']],['other','aal1',['Other operator']],
   ...['unassigned','driver','historicalStaff','historicAdmin','finance','partner','pending'].map(n=>[n,'aal2',[]])];
 const verify=async()=>{for(const [n,aal,want] of matrix)assert.deepEqual(await sees(n,aal),want,n+'/'+aal);};
 const rolesBefore=(await q("select enum_range(null::public.portal_role)::text roles,enum_range(null::public.client_membership_role)::text clients")).rows;
 const before=(await q(queueState)).rows,issuers=(await q(contractsSql)).rows;
 const oldPolicy=(await q("select qual from pg_policies where schemaname='public' and tablename='enquiries' and policyname='enquiries_scoped_read'")).rows[0].qual;
 const policy=async()=> (await q("select qual from pg_policies where schemaname='public' and tablename='enquiries' and policyname='enquiries_scoped_read'")).rows[0].qual;
 await verify();
 // A retained historical finance identity also has its own explicit original WP-2 stop.
 await assert.rejects(db.exec(original),err=>err.code==='23514'&&err.message.includes('resolve legacy finance access'));
 await db.exec('rollback');
 assert.equal(await policy(),oldPolicy);assert.deepEqual(norm((await q(catalogSql)).rows),expected);

 const marker=async value=>{
   await db.exec('create temp table rehearsal_archive_identity(rehearsal_commit text not null, archive_sha256 text not null) on commit drop');
   await q('insert into rehearsal_archive_identity values($1,$2)',[pin,value]);
 };
 for(const [setup,why] of [
  [async()=>{},/Expected a pinned/],
  [()=>marker('1'.repeat(64)),/Archive artefact is not reviewed/],
  [async()=>{await marker(archivePin);await db.exec('alter policy enquiries_scoped_read on public.enquiries using (false)');},/scope or privilege shape drifted/],
  [async()=>{await marker(archivePin);await q(`insert into public.invitation_generation(organization_id,canonical_email,request_id,requested_role,status,lease_token,lease_until)
     values($1,'unresolved@example.invalid',$2,'coordinator','generating',$3,now()-interval '1 minute')`,[a,uid(),uid()]);},/generator is unresolved/],
  [async()=>{await marker(archivePin);await q(`insert into public.staff_invitation_delivery(organization_id,request_id,canonical_email,requested_role,invited_user_id,
      account_confirmed,token_hash,link_type,delivery_status,lease_token,lease_until)
    values($1,$2,'unresolved@example.invalid','coordinator',$3,false,'synthetic-noncredential','invite','processing',$4,now()-interval '1 minute')`,[a,uid(),actors.pending.user,uid()]);},/delivery is unresolved/],
  [async()=>{await marker(archivePin);await q(`insert into public.staff_invitations(organization_id,canonical_email,requested_role,invited_user_id,invited_by_membership_id,status,expires_at)
    values($1,$2,'coordinator',$3,$4,'pending',now()+interval '1 hour')`,[a,actors.pending.mail,actors.pending.user,actors.admin.member]);},/legacy pending invitation/],
 ]){
   await db.exec('begin');
   try{await setup();await assert.rejects(db.exec(bridge),why);}
   finally{await db.exec('rollback');}
   assert.equal(await policy(),oldPolicy);assert.deepEqual((await q(queueState)).rows,before);
 }
 await db.exec('begin');
 try{
  await marker(archivePin);
  await db.exec(bridge);
  assert.match(await policy(),/rehearsal_archived_enquiry_scope_v1/);
  await verify();
  const remaining=expected.filter(x=>!x.includes('policy enquiries_scoped_read on table enquiries'));
  assert.equal(remaining.length,36);
  assert.deepEqual(norm((await q(catalogSql)).rows),remaining);
  assert.deepEqual((await q(contractsSql)).rows,issuers);assert.deepEqual((await q(queueState)).rows,before);
  assert.deepEqual((await q("select enum_range(null::public.portal_role)::text roles,enum_range(null::public.client_membership_role)::text clients")).rows,rolesBefore);
  const acl=(await q(`select has_function_privilege('anon','private.rehearsal_archived_enquiry_scope_v1(uuid,uuid)','EXECUTE') anonymous,
    has_function_privilege('authenticated','private.rehearsal_archived_enquiry_scope_v1(uuid,uuid)','EXECUTE') authenticated,
    has_function_privilege('service_role','private.rehearsal_archived_enquiry_scope_v1(uuid,uuid)','EXECUTE') sender`)).rows[0];
  assert.deepEqual(acl,{anonymous:false,authenticated:true,sender:false});
  await q("update public.enquiry_triage_config set cover_from=now()-interval '2 days',cover_until=now()-interval '1 day'");
  assert.deepEqual(await sees('cover','aal1'),[]);
  await db.exec('savepoint expected_next_dependency');
  try{await assert.rejects(db.exec('drop type public.portal_role restrict'),err=>err.code==='2BP01');}
  finally{await db.exec('rollback to savepoint expected_next_dependency; release savepoint expected_next_dependency');}
  // Unchanged legacy issuer still manages sent fixtures. No provider or Auth API is used.
  const fresh=uid(),req=uid(),mail='old-issuer-after-policy@example.invalid';
  await q('insert into auth.users(id,email) values($1,$2)',[fresh,mail]);
  const open=(await srv("select public.reserve_invitation_generation($1,$2,'coordinator',null,$3) r",[actors.admin.member,mail,req])).rows[0].r;
  await srv("select public.finalize_staff_invitation_generation($1,$2,$3,'coordinator',false,$4,'synthetic-noncredential','invite',$5)",[actors.admin.member,fresh,mail,req,open.lease]);
  const job=(await srv('select id,lease_token from public.claim_staff_invitation_delivery(1)',[])).rows[0];
  await srv("select public.finish_staff_invitation_delivery($1,$2,true,'synthetic-sink')",[job.id,job.lease_token]);
  await q('update auth.users set email_confirmed_at=now() where id=$1',[fresh]);
  assert.equal((await srv('select public.accept_staff_invitation($1,$2) n',[fresh,mail])).rows[0].n,1);
  assert.equal((await srv('select public.accept_staff_invitation($1,$2) n',[fresh,mail])).rows[0].n,0);
  assert.equal((await q("select count(*)::int n from public.audit_events where actor_user_id=$1 and event_type='staff_invitation_accepted'",[fresh])).rows[0].n,1);
  assert.deepEqual((await q(contractsSql)).rows,issuers);
 }finally{await db.exec('rollback');}
 assert.equal(await policy(),oldPolicy);assert.deepEqual(norm((await q(catalogSql)).rows),expected);
 assert.deepEqual((await q(queueState)).rows,before);await verify();
 assert.equal((await q("select to_regprocedure('private.rehearsal_archived_enquiry_scope_v1(uuid,uuid)') is null gone")).rows[0].gone,true);
});

test('retired and unmapped history has no staff mapping and cannot become active',options,async t=>{
 const {db,bridge,expected}=await prepare(t);
 const q=(s,p=[])=>db.query(s,p),org=uid(),other=uid();
 const retired=await readFile(new URL('archived-retired-memberships.scratch.sql',local),'utf8');
 const units={
  admin:['administrator',org,true],director:['director',org,true],coordinator:['coordinator',org,true],driver:['driver',org,true],
  outsideAdmin:['administrator',other,true],
  finance:['finance_read_only',org,false],partner:['subcontractor',org,false],generic:['staff',org,false],
  oldAdmin:['portal_admin',org,false],oldDirector:['director_manager',org,false],oldOps:['operations_controller',org,false],
 };
 const mapping={finance:'retired-preserved',partner:'external-history-preserved',generic:'unmapped-history-review',
   oldAdmin:'unmapped-history-review',oldDirector:'unmapped-history-review',oldOps:'unmapped-history-review'};
 const ids={};
 for(const [id,name] of [[org,'synthetic-archival-history-a'],[other,'synthetic-archival-history-b']])await q('insert into public.organizations(id,name,slug) values($1,$2,$2)',[id,name]);
 for(const [name,[role,team,active]] of Object.entries(units)){
   const m=ids[name]={id:uid(),user:uid(),mail:name.toLowerCase()+'@example.invalid'};
   await q('insert into auth.users(id,email) values($1,$2)',[m.user,m.mail]);
   await q('insert into public.organization_memberships(id,organization_id,user_id,role,display_name,is_active) values($1,$2,$3,$4,$5,$6)',
     [m.id,team,m.user,role,name,active]);
 }
 const enquiry=uid();
 await q(`insert into public.enquiries(id,idempotency_key,payload_fingerprint,kind,name,email,subject,message,organization_id,assigned_membership_id,followup_at)
   values($1,$2,repeat('b',64),'contact','Synthetic historical request','request-history@example.invalid','Archive enquiry','fixture',$3,$4,now()+interval '1 day')`,
   [enquiry,uid(),org,ids.coordinator.id]);
 for(const [n,state] of Object.entries(mapping)){
  await q(`insert into public.enquiry_history(organization_id,enquiry_id,actor_membership_id,action,note,before_state,after_state)
      values($1,$2,$3,'historical_fixture',$4,'{}','{}')`,[org,enquiry,ids[n].id,n]);
  await q(`insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
      values($1,$2,$3,'fixture.history','organization_membership',$3,jsonb_build_object('disposition',$4::text))`,[org,ids[n].user,ids[n].id,state]);
  await q(`insert into public.staff_invitations(organization_id,canonical_email,invited_user_id,invited_by_membership_id,requested_role,status,expires_at)
      values($1,$2,$3,$4,$5,'revoked',now()-interval '1 day')`,[org,ids[n].mail,ids[n].user,ids[n].id,units[n][0]]);
 }
 await q(`insert into public.escalation_policies(organization_id,name,escalation_steps,is_active)
    values($1,'Archived policy definition','[{}]',false),($1,'Current policy definition','[{}]',true),($2,'Other team definition','[{}]',true)`,[org,other]);
 const history=async()=> (await q(`select
   (select md5(string_agg(md5(to_jsonb(x)::text),'' order by id)) from public.organization_memberships x) memberships,
   (select md5(string_agg(md5(to_jsonb(x)::text),'' order by id)) from public.audit_events x) audit,
   (select md5(string_agg(md5(to_jsonb(x)::text),'' order by id)) from public.enquiry_history x) enquiry_history,
   (select md5(string_agg(md5(to_jsonb(x)::text),'' order by id)) from public.staff_invitations x) invite_history`)).rows[0];
 const view=async(who,aal)=>{
  await db.exec('set role authenticated');
  await q("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[ids[who].user,JSON.stringify({aal})]);
  try {
    return {
      audit:(await q("select count(*)::int n from public.audit_events where event_type='fixture.history'")).rows[0].n,
      enquiry:(await q("select count(*)::int n from public.enquiry_history where action='historical_fixture'")).rows[0].n,
      policies:(await q('select name from public.escalation_policies order by name')).rows.map(x=>x.name),
    };
  }finally{await db.exec('reset role');}
 };
 const review=async()=>{
   const res={};
   for(const who of Object.keys(units))for(const aal of ['aal1','aal2'])res[who+'/'+aal]=await view(who,aal);
   return res;
 };
 const base=await history(),existingView=await review();
 assert.deepEqual(existingView['director/aal2'],{audit:6,enquiry:6,policies:['Archived policy definition','Current policy definition']});
 assert.deepEqual(existingView['director/aal1'],{audit:0,enquiry:0,policies:[]});
 assert.deepEqual(existingView['coordinator/aal1'],{audit:0,enquiry:6,policies:['Archived policy definition','Current policy definition']});
 assert.deepEqual(existingView['outsideAdmin/aal2'],{audit:0,enquiry:0,policies:['Other team definition']});
 for(const who of [...Object.keys(mapping),'driver'])assert.deepEqual(existingView[who+'/aal2'],{audit:0,enquiry:0,policies:[]});
 const active=()=>q("select id,role::text,is_active from public.organization_memberships where is_active order by id");
 const oldActive=(await active()).rows;
 const scoped=expected.filter(x=>!x.includes('policy enquiries_scoped_read on table enquiries'));
 async function fails(fn,why){
   await db.exec('savepoint local_retirement_stop');
   try{await assert.rejects(fn,why);}
   finally{await db.exec('rollback to savepoint local_retirement_stop; release savepoint local_retirement_stop');}
 }
 await db.exec('begin');
 try {
  await fails(()=>db.exec(retired),/expected the reviewed isolated archive/i);
  await db.exec('create temp table rehearsal_archive_identity(rehearsal_commit text,archive_sha256 text) on commit drop');
  await q('insert into rehearsal_archive_identity values($1,$2)',[pin,archivePin]);
  await db.exec(bridge);await db.exec(retired);
  const dispositions=(await q(`select d.legacy_membership_id,d.disposition,m.role::text,m.is_active
    from private.rehearsal_archived_membership_dispositions d join public.organization_memberships m
    on (m.organization_id,m.id)=(d.organization_id,d.legacy_membership_id) order by d.legacy_membership_id`)).rows;
  assert.deepEqual(dispositions,Object.entries(mapping).map(([n,s])=>({legacy_membership_id:ids[n].id,disposition:s,role:units[n][0],is_active:false}))
    .sort((a,b)=>a.legacy_membership_id.localeCompare(b.legacy_membership_id)));
  assert.deepEqual((await active()).rows,oldActive);
  for(const who of Object.keys(mapping)){
    // Classify a reviewed proposed active state without weakening the real historical CHECK.
    await fails(()=>q('select private.rehearsal_archived_membership_disposition($1,true)',[units[who][0]]),
      e=>e.code==='23514'&&e.message.includes('separate reviewed disposition'));
    await fails(()=>q('update public.organization_memberships set is_active=true where id=$1',[ids[who].id]),
      e=>e.code==='23514'&&e.constraint==='memberships_active_canonical_role');
  }
  await fails(()=>q("select private.rehearsal_archived_membership_disposition('future_unmapped_sample',true)"),e=>e.code==='23514');
  const acl=(await q(`select has_table_privilege(r,'private.rehearsal_archived_membership_dispositions','SELECT,INSERT,UPDATE,DELETE') records,
    has_function_privilege(r,'private.rehearsal_archived_membership_disposition(text,boolean)','execute') classify
    from unnest(array['anon','authenticated','service_role']) r`)).rows;
  assert.ok(acl.every(r=>Object.values(r).every(v=>v===false)));
  assert.deepEqual(await history(),base);
  assert.deepEqual(await review(),existingView);
  assert.deepEqual(norm((await q(catalogSql)).rows),scoped);
 }finally{await db.exec('rollback');}
 assert.deepEqual(await history(),base);assert.deepEqual(await review(),existingView);
 assert.deepEqual(norm((await q(catalogSql)).rows),expected);
 assert.equal((await q("select to_regclass('private.rehearsal_archived_membership_dispositions') is null gone")).rows[0].gone,true);
});
