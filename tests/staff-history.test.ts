import test from "node:test";
import assert from "node:assert/strict";
import { offerFixture } from "./support/outsourcing-offer-fixture";
import { historyQuery } from "../lib/operations/staff-history";
const migration="20261018115035_retained_staff_histories.sql";
test("history query rejects malformed contexts and cursors and keeps search literal",()=>{
 assert.throws(()=>historyQuery(new URL("https://test/history?kind=anything")));
 assert.throws(()=>historyQuery(new URL("https://test/history?kind=documents&parentId=no")));
 assert.throws(()=>historyQuery(new URL("https://test/history?kind=documents&cursor=%7B%7D")));
 assert.equal(historyQuery(new URL("https://test/history?kind=documents&q=%25_" )).p_search,"%_");
});
test("retained staff histories page tied timestamps without omissions; search precedes limit; role and parent scope are enforced",async()=>{
 const f=await offerFixture(migration);try{
  const read=async(kind:string,parent:string|null=null,search="",cursor:object|null=null,actor=f.actors.coordinator.member)=>(await f.db.query<{result:{items:Record<string,unknown>[];nextCursor:{at:string;id:string}|null}}>("select read_staff_history($1,$2,$3,$4,$5) result",[actor,kind,parent,search,cursor])).rows[0].result;
  const ids:string[]=[];
  for(let i=0;i<64;i++){const id=crypto.randomUUID();ids.push(id);await f.db.query("insert into source_report_imports(id,organization_id,uploaded_by,source_name,storage_path,sha256,created_at) values($1,$2,$3,$4,$5,$6,'2026-10-01T10:00:00Z')",[id,f.org,f.actors.coordinator.member,`Retained ${i}`,`history/${id}`,i.toString(16).padStart(64,'0')]);}
  let page=await read("source_reports");const seen=page.items.map(r=>r.id);assert.equal(seen.length,25);
  while(page.nextCursor){page=await read("source_reports",null,"",page.nextCursor);seen.push(...page.items.map(r=>r.id));}
  assert.equal(seen.length,64);assert.equal(new Set(seen).size,64);assert.deepEqual(new Set(seen),new Set(ids));
  const found=await read("source_reports",null,"Retained 63");assert.equal(found.items.length,1);assert.equal(found.items[0].source_name,"Retained 63");
  assert.equal((await read("source_reports",null,"%_")).items.length,0);
  assert.equal((await read("source_reports",null,"",null,f.actors.outsider.member)).items.length,0);
  await assert.rejects(read("source_rows",ids[0],"",null,f.actors.outsider.member),/Report unavailable/);
  await assert.rejects(read("execution_reports",f.movement,"",null,f.actors.outsider.member),/Movement unavailable/);
  assert.equal((await read("execution_reports",f.movement)).items.length,0);
  // Every collection is compiled/executed against the complete migration schema.
  for(const kind of ["jobs","movements","source_refs","source_facts","source_verified","documents","staff_members","execution_absences","verified_documents"])assert.ok(Array.isArray((await read(kind)).items));
  const collect=async(kind:string,parent:string)=>{let p=await read(kind,parent);const values=[...p.items];while(p.nextCursor){p=await read(kind,parent,"",p.nextCursor);values.push(...p.items);}return values;};
  await f.db.query("insert into source_report_rows(organization_id,report_id,line_number,container_number,terminal_code,raw_status,raw_line,fingerprint) select $1,$2,n,'ABCD1234567','CPT','Unverified','Retained printed row',repeat('a',64) from generate_series(1,61) n",[f.org,ids[0]]);
  assert.equal((await collect("source_rows",ids[0])).length,61);
  // Documents linked beyond the old first-100 link window remain selectable/searchable.
  await f.db.query("insert into source_documents(id,organization_id,source,idempotency_key,size_bytes,original_filename,mime_type,storage_bucket,storage_path,sha256_hex) select gen_random_uuid(),$1,'upload','history-doc-'||n,100,'Retained document '||n||'.pdf','application/pdf','shipment-documents','history/doc-'||n,repeat('c',64) from generate_series(1,121) n",[f.org]);
  await f.db.query("insert into operations_job_documents(organization_id,job_id,document_id,linked_by) select $1,$2,id,$3 from source_documents where organization_id=$1 and idempotency_key like 'history-doc-%'",[f.org,f.job.id,f.actors.coordinator.member]);
  assert.equal((await collect("documents",f.job.id)).length,121);assert.equal((await read("documents",f.job.id,"Retained document 121.pdf")).items.length,1);
  await f.db.query("insert into source_verified_facts(organization_id,report_id,movement_id,code,evidence_text,container_number,terminal_code,booking_reference,verified_by,revoked_at) select $1,$2,$3,'carrier_release','Retained evidence '||n,'ABCD1234567','CPT','BOOKING',$4,now() from generate_series(1,103) n",[f.org,ids[0],f.movement,f.actors.coordinator.member]);
  assert.equal((await collect("source_facts",ids[0])).length,103);
  await f.db.query("with u as(insert into auth.users(id,email) select gen_random_uuid(),'history-staff-'||n||'@example.test' from generate_series(1,31) n returning id,email) insert into organization_memberships(organization_id,user_id,role,display_name) select $1,id,'coordinator',email from u",[f.org]);
  const staffPage=await read("staff_members",null,"history-staff-31@");assert.equal(staffPage.items.length,1);
  const verified=await read("verified_documents",f.job.id);assert.equal(verified.items.length,1);assert.equal(verified.items[0].id,f.document);assert.equal(verified.items[0].scan_status,"clean");
  await assert.rejects(read("verified_documents",f.job.id,"",null,f.actors.outsider.member),/Job unavailable/);
  const enquiry=crypto.randomUUID();
  await f.db.query("insert into enquiries(id,organization_id,idempotency_key,payload_fingerprint,kind,name,email,subject,message,assigned_membership_id,followup_at) values($1,$2,$3,$4,'contact','Retained client','retained@example.test','Retained request','Review requested',$5,now()+interval '1 day')",[enquiry,f.org,crypto.randomUUID(),'d'.repeat(64),f.actors.coordinator.member]);
  await f.db.query("insert into enquiry_history(organization_id,enquiry_id,actor_membership_id,action,note,before_state,after_state,created_at) select $1,$2,$3,'note','Retained event '||n,'{}','{}','2026-10-01T10:00:00Z' from generate_series(1,1003) n",[f.org,enquiry,f.actors.coordinator.member]);
  const history=await collect("enquiry_history",enquiry);assert.equal(history.length,1003);assert.equal(new Set(history.map(row=>row.id)).size,1003);
  assert.equal((await read("enquiries",null,"Retained request")).items.length,1);
  await f.db.query("update enquiries set assigned_membership_id=$2 where id=$1",[enquiry,f.actors.administrator.member]);
  await assert.rejects(read("enquiry_history",enquiry),/Enquiry unavailable/);assert.equal((await read("enquiries",null,"Retained request")).items.length,0);
  assert.equal((await read("enquiry_history",enquiry,"",null,f.actors.director.member)).items.length,25);
  const driver={user:crypto.randomUUID(),member:crypto.randomUUID()},access=crypto.randomUUID(),otherMovement=crypto.randomUUID(),otherAccess=crypto.randomUUID();
  await f.db.query("insert into auth.users(id,email) values($1,'history-driver@example.test')",[driver.user]);
  await f.db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'driver','Retained driver')",[driver.member,f.org,driver.user]);
  await f.db.query("insert into operations_movements(id,organization_id,job_id,sequence_number) values($1,$2,$3,2)",[otherMovement,f.org,f.job.id]);
  for(const [id,movement,hash] of [[access,f.movement,'e'],[otherAccess,otherMovement,'f']])await f.db.query("insert into movement_access(id,organization_id,movement_id,assignee_type,assignee_name,driver_membership_id,vehicle_reference,operations_contact,token_hash,expires_at) values($1,$2,$3,'driver','Driver',$4,'TEST','Operations',$5,now()+interval '1 day')",[id,f.org,movement,driver.member,hash.repeat(64)]);
  await f.db.query("insert into driver_reports(id,organization_id,access_id,kind,observed_at,received_at,payload,payload_hash) select gen_random_uuid(),$1,$2,'problem',now(),now(),'{}',repeat('a',64) from generate_series(1,501)",[f.org,otherAccess]);
  await f.db.query("insert into driver_reports(id,organization_id,access_id,kind,observed_at,received_at,payload,payload_hash) values(gen_random_uuid(),$1,$2,'problem',now(),'2026-01-01T10:00:00Z','{}',repeat('b',64))",[f.org,access]);
  const retained=await read("execution_reports",f.movement);assert.equal(retained.items.length,1);assert.equal(retained.items[0].access_id,access);assert.equal(retained.items[0].hasProof,false);assert.equal("proof_path" in retained.items[0],false);
  assert.equal((await collect("execution_reports",otherMovement)).length,501);
  await f.db.query("insert into driver_absences(organization_id,driver_membership_id,starts_at,ends_at,created_by,revoked_at) select $1,$2,'2026-09-01T10:00:00Z'::timestamptz+n*interval '1 hour','2026-09-01T12:00:00Z'::timestamptz+n*interval '1 hour',$3,now() from generate_series(1,61) n",[f.org,driver.member,f.actors.coordinator.member]);
  assert.equal((await collect("execution_absences",f.movement)).length,61);assert.equal((await read("execution_absences",null,"missing-driver")).items.length,0);
  const grants=await read("execution_access",f.movement);assert.equal(grants.items.length,1);assert.equal("token_hash" in grants.items[0],false);assert.equal("session_hash" in grants.items[0],false);
  await f.db.exec("set role service_role");
  for(const [kind,parent] of [["execution_absences",null],["verified_documents",f.job.id],["staff_members",null],["source_reports",null],["source_rows",ids[0]],["source_refs",null],["source_facts",null],["source_verified",f.job.id],["jobs",null],["movements",null],["documents",f.job.id],["execution_access",f.movement],["execution_reports",f.movement],["enquiries",null],["enquiry_history",enquiry]])assert.ok(Array.isArray((await read(kind!,parent,"",null,f.actors.director.member)).items));
  await f.db.exec("reset role");
  await f.db.query("update organization_memberships set is_active=false where id=$1",[f.actors.coordinator.member]);
  await assert.rejects(read("source_reports"),/Staff access required/);
  await f.db.query("update organization_memberships set is_active=true,role='driver' where id=$1",[f.actors.coordinator.member]);
  await assert.rejects(read("source_reports"),/Staff access required/);
  await f.db.exec("set role authenticated");await assert.rejects(read("source_reports"),/permission denied/);
 }finally{await f.db.close();}
});
test("partner and outsourcing selectors search the full eligible tenant set before paging",async()=>{
 const f=await offerFixture(migration);try{
  const read=async(kind:string,parent:string|null=null,search="",cursor:object|null=null,actor=f.actors.coordinator.member)=>(await f.db.query<{result:{items:Record<string,unknown>[];nextCursor:{at:string;id:string}|null}}>("select read_staff_history($1,$2,$3,$4,$5) result",[actor,kind,parent,search,cursor])).rows[0].result;
  const collect=async(kind:string)=>{let page=await read(kind);const rows=[...page.items];while(page.nextCursor){page=await read(kind,null,"",page.nextCursor);rows.push(...page.items);}return rows;};
  await f.db.query("insert into operations_partners(organization_id,name,contact_name,contact_email,created_at) select $1,'Search partner '||n,'Contact '||n,'partner-'||n||'@example.test','2026-10-01T10:00:00Z' from generate_series(1,33) n",[f.org]);
  await f.db.query("update operations_partners set verified_at=now(),verified_by=$2,created_at='2000-01-01T10:00:00Z' where organization_id=$1 and name='Search partner 33'",[f.org,f.actors.administrator.member]);
  await f.db.query("update operations_partners set verified_at=now(),verified_by=$2,active=false where organization_id=$1 and name='Search partner 32'",[f.org,f.actors.administrator.member]);
  const all=await collect("partners");assert.equal(all.length,34);assert.equal(new Set(all.map(row=>row.id)).size,34);
  const eligible=await read("verified_partners");assert.equal(eligible.items.length,2);assert.ok(eligible.items.every(row=>row.active&&row.verified_at));
  const old=await read("verified_partners",null,"Search partner 33");assert.equal(old.items.length,1);assert.equal(old.items[0].contact_email,"partner-33@example.test");assert.equal(old.items[0].version,1);
  assert.equal((await read("verified_partners",null,"Search partner 32")).items.length,0);assert.equal((await read("partners",null,"Search partner 32")).items.length,1);
  await f.db.query("insert into operations_movements(organization_id,job_id,sequence_number,status,created_at) select $1,$2,n,'planned','2026-10-01T10:00:00Z' from generate_series(2,32) n",[f.org,f.job.id]);
  await f.db.query("update operations_movements set created_at='2000-01-01T10:00:00Z',container_reference='ZXCV1234567' where id=$1",[f.movement]);
  const movements=await collect("outsourcing_movements");assert.equal(movements.length,32);assert.equal(new Set(movements.map(row=>row.id)).size,32);
  const found=await read("outsourcing_movements",null,"ZXCV1234567");assert.equal(found.items.length,1);assert.equal(found.items[0].id,f.movement);assert.equal(found.items[0].job_id,f.job.id);assert.equal(typeof found.items[0].job_number,"string");
  await f.db.query("update operations_movements set status='completed' where id=$1",[f.movement]);assert.equal((await read("outsourcing_movements",null,"ZXCV1234567")).items.length,0);
  await f.db.query("update operations_jobs set status='cancelled' where id=$1",[f.job.id]);assert.equal((await read("outsourcing_movements")).items.length,0);
  for(const kind of ["partners","verified_partners","outsourcing_movements"])assert.equal((await read(kind,null,"",null,f.actors.outsider.member)).items.length,0);
  await assert.rejects(read("outsourcing_movements",f.job.id,"",null,f.actors.outsider.member),/Job unavailable/);
  await f.db.exec("set role service_role");for(const kind of ["partners","verified_partners","outsourcing_movements"])assert.ok(Array.isArray((await read(kind)).items));await f.db.exec("reset role");
  await f.db.query("update organization_memberships set is_active=false where id=$1",[f.actors.coordinator.member]);await assert.rejects(read("partners"),/Staff access required/);
  await f.db.exec("set role authenticated");await assert.rejects(read("verified_partners"),/permission denied/);
 }finally{await f.db.close();}
});
