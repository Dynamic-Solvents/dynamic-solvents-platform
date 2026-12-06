import assert from "node:assert/strict";
import test from "node:test";
import { offerFixture } from "./support/outsourcing-offer-fixture";
const migration="20261017211900_workspace_update_email_delivery.sql";
async function fixture(){const f=await offerFixture(migration);const client=crypto.randomUUID(),users=[crypto.randomUUID(),crypto.randomUUID()];
 await f.db.query("insert into client_organizations(id,operator_organization_id,display_name) values($1,$2,'Client company')",[client,f.org]);
 for(const [index,user]of users.entries()){
  await f.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[user,`client${index}@example.test`]);
  await f.db.query("insert into client_memberships(operator_organization_id,client_organization_id,user_id) values($1,$2,$3)",[f.org,client,user]);
 }
 await f.db.query("update operations_jobs set client_organization_id=$1 where id=$2",[client,f.job.id]);
 return {...f,client,users};}
async function claim(f:Awaited<ReturnType<typeof fixture>>){return (await f.db.query<{id:string;lease_token:string;recipient_user:string}>("select * from claim_workspace_email(5)")).rows;}
test("booking review is versioned, final outcomes stay final, and company mail intentions commit exactly once",async()=>{
 const f=await fixture();try{
  const booking=crypto.randomUUID();await f.db.query("insert into client_requests(id,operator_organization_id,client_organization_id,submitted_by,reference,details) values($1,$2,$3,$4,'BOOK-1','Please collect the reviewed cargo')",[booking,f.org,f.client,f.users[0]]);
  const command=async(actor:string,input:object,key=crypto.randomUUID())=>(await f.db.query<{result:{id:string;replayed:boolean}}>("select review_client_booking($1,$2,$3) result",[actor,key,input])).rows[0].result;
  const payload={id:booking,expectedVersion:1,action:"under_review",clientMessage:"Reviewing your request"};
  await assert.rejects(command(f.actors.director.member,payload),/review access/);await assert.rejects(command(f.actors.outsider.member,payload),/Booking unavailable/);
  const key=crypto.randomUUID(),saved=await command(f.actors.coordinator.member,payload,key);assert.deepEqual(await command(f.actors.coordinator.member,payload,key),{...saved,replayed:true});
  await assert.rejects(command(f.actors.coordinator.member,payload),/Booking changed/);
  await command(f.actors.administrator.member,{id:booking,expectedVersion:2,action:"declined",clientMessage:"Requested collection slot is unavailable"});
  assert.equal((await f.db.query<{n:number}>("select count(*)::int n from private.workspace_email_delivery where kind='client_booking'")).rows[0].n,6);
  await assert.rejects(command(f.actors.coordinator.member,{id:booking,expectedVersion:3,action:"under_review",clientMessage:"Reopen"}),/Booking changed/);
  await assert.rejects(f.db.query("update client_requests set status='accepted' where id=$1",[booking]),/Final booking/);
 }finally{await f.db.close();}
});
test("approved updates queue minimal company notices; withdrawal and email/member changes cancel before sending",async()=>{
 const f=await fixture();try{
  const update=crypto.randomUUID();await f.db.query("insert into client_job_updates(id,operator_organization_id,client_organization_id,job_id,label,created_by) values($1,$2,$3,$4,'Confirmed collection',$5)",[update,f.org,f.client,f.job.id,f.actors.administrator.member]);
  const rows=await claim(f);assert.equal(rows.length,2);
  const payload=(await f.db.query<{result:Record<string,unknown>}>("select workspace_email_payload($1,$2) result",[rows[0].id,rows[0].lease_token])).rows[0].result;
  assert.deepEqual(Object.keys(payload).sort(),["kind","to","workspace"]);assert.equal(payload.workspace,"client");
  await f.db.query("update auth.users set email='changed@example.test' where id=$1",[rows[0].recipient_user]);
  assert.deepEqual((await f.db.query<{result:object}>("select workspace_email_payload($1,$2) result",[rows[0].id,rows[0].lease_token])).rows[0].result,{cancelled:true});
  await f.db.query("update client_memberships set is_active=false,revoked_at=now() where user_id=$1",[rows[1].recipient_user]);
  assert.deepEqual((await f.db.query<{result:object}>("select workspace_email_payload($1,$2) result",[rows[1].id,rows[1].lease_token])).rows[0].result,{cancelled:true});
  await f.db.query("select finish_workspace_email($1,$2,false,null,false,true)",[rows[0].id,rows[0].lease_token]);
  assert.equal((await f.db.query<{status:string}>("select status from private.workspace_email_delivery where id=$1",[rows[0].id])).rows[0].status,"cancelled");
 }finally{await f.db.close();}
});
test("email body binding, leases and provider receipts fence retries and aged uncertainty requires review",async()=>{
 const f=await fixture();try{
  await f.db.query("insert into client_job_updates(operator_organization_id,client_organization_id,job_id,label,created_by) values($1,$2,$3,'Delivery update',$4)",[f.org,f.client,f.job.id,f.actors.administrator.member]);
  const [row]=await claim(f),hash="a".repeat(64);
  await assert.rejects(f.db.query("select finish_workspace_email($1,$2,true,'receipt')",[row.id,row.lease_token]),/Confirmed body/);
  assert.equal((await f.db.query<{result:boolean}>("select bind_workspace_email_body($1,$2,$3) result",[row.id,row.lease_token,hash])).rows[0].result,true);
  assert.equal((await f.db.query<{result:boolean}>("select bind_workspace_email_body($1,$2,$3) result",[row.id,row.lease_token,"b".repeat(64)])).rows[0].result,false);
  assert.equal((await f.db.query<{result:boolean}>("select finish_workspace_email($1,$2,true,'receipt') result",[row.id,crypto.randomUUID()])).rows[0].result,false);
  await f.db.query("select finish_workspace_email($1,$2,true,'receipt')",[row.id,row.lease_token]);
  assert.equal((await f.db.query<{status:string}>("select status from private.workspace_email_delivery where id=$1",[row.id])).rows[0].status,"sent");
  await f.db.query("update private.workspace_email_delivery set status='processing',attempt_count=8,lease_until=now()-interval '1 second' where status<>'sent'");
  assert.equal((await claim(f)).length,0);
  assert.equal((await f.db.query<{status:string}>("select status from private.workspace_email_delivery where status<>'sent'")).rows[0].status,"review");
  await f.db.exec("set role authenticated");await assert.rejects(f.db.query("select claim_workspace_email(5)"),/permission denied/);await assert.rejects(f.db.query("select * from private.workspace_email_delivery"),/permission denied/);await f.db.exec("reset role");
 }finally{await f.db.close();}
});
test("notification queue failure rolls back publication rather than losing its email intention",async()=>{
 const f=await fixture();try{
  await f.db.exec(`create function private.test_workspace_queue_failure() returns trigger language plpgsql as $$begin raise exception 'Test queue failure';end $$;
  create trigger test_workspace_queue_failure before insert on private.workspace_email_delivery for each row execute function private.test_workspace_queue_failure();`);
  await assert.rejects(f.db.query("insert into client_job_updates(operator_organization_id,client_organization_id,job_id,label,created_by) values($1,$2,$3,'Publish update',$4)",[f.org,f.client,f.job.id,f.actors.administrator.member]),/Test queue failure/);
  assert.equal((await f.db.query<{n:number}>("select count(*)::int n from client_job_updates")).rows[0].n,0);
 }finally{await f.db.close();}
});
test("staff notices follow review authority and driver notices follow the specifically linked account",async()=>{
 const f=await fixture();try{
  await f.db.query("update auth.users set email_confirmed_at=now() where id=any($1::uuid[])",[[f.actors.administrator.user,f.actors.coordinator.user,f.actors.director.user]]);
  await f.db.query("insert into client_requests(operator_organization_id,client_organization_id,submitted_by,reference,details) values($1,$2,$3,'NEW-REVIEW','New booking request for staff review')",[f.org,f.client,f.users[0]]);
  const roles=(await f.db.query<{recipient_role:string}>("select recipient_role from private.workspace_email_delivery where workspace='staff' order by recipient_role")).rows.map(row=>row.recipient_role);assert.deepEqual(roles,["administrator","coordinator"]);
  await f.submit(f.actors.coordinator.member,{...f.proposalInput,action:"revise",id:f.proposal.id,revision:1,changeSummary:"Updated scope for Director review"});
  assert.equal((await f.db.query<{n:number}>("select count(*)::int n from private.workspace_email_delivery where workspace='staff' and recipient_role='director'")).rows[0].n,1);
  const user=crypto.randomUUID(),member=crypto.randomUUID();await f.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'driver@example.test',now())",[user]);
  await f.db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'driver','Driver')",[member,f.org,user]);
  const access=(await f.db.query<{result:{id:string}}>("select issue_movement_access($1,$2,$3,$4) result",[f.actors.administrator.member,f.actors.administrator.user,{movementId:f.movement,expectedVersion:2,assigneeType:"driver",assigneeName:"Driver",driverMembershipId:member,vehicleReference:"EMAIL-1",instructions:"",operationsContact:"Operations",expiresAt:new Date(Date.now()+86400000).toISOString()},"e".repeat(64)])).rows[0].result;
  assert.equal((await f.db.query<{n:number}>("select count(*)::int n from private.workspace_email_delivery where workspace='driver'")).rows[0].n,0);
  await f.db.query("select assign_external_membership($1,$2,$3,$4)",[f.actors.administrator.member,access.id,member,crypto.randomUUID()]);
  const [mail]=(await f.db.query<{recipient_user:string;source_id:string}>("select recipient_user,source_id from private.workspace_email_delivery where workspace='driver'")).rows;assert.equal(mail.recipient_user,user);assert.equal(mail.source_id,access.id);
  await f.db.query("update organization_memberships set is_active=false where id=$1",[member]);
  const [claim]=(await f.db.query<{id:string;lease_token:string}>("select * from claim_workspace_email(5) where workspace='driver'")).rows;
  // Claim order can return earlier company notices first; direct validity still rejects the revoked driver.
  if(claim)assert.deepEqual((await f.db.query<{result:object}>("select workspace_email_payload($1,$2) result",[claim.id,claim.lease_token])).rows[0].result,{cancelled:true});
  assert.equal((await f.db.query<{valid:boolean}>("select private.workspace_email_valid(d) valid from private.workspace_email_delivery d where workspace='driver'")).rows[0].valid,false);
 }finally{await f.db.close();}
});
test("withdrawing a source association revokes the client share and cancels its pending email",async()=>{
 const f=await fixture();try{
  const share=crypto.randomUUID();await f.db.query("insert into client_document_shares(id,operator_organization_id,client_organization_id,job_id,document_id,display_name,shared_by) values($1,$2,$3,$4,$5,'Delivery document',$6)",[share,f.org,f.client,f.job.id,f.document,f.actors.administrator.member]);
  const [row]=await claim(f);assert.ok(row);
  await f.db.query("delete from operations_job_documents where job_id=$1 and document_id=$2",[f.job.id,f.document]);
  assert.ok((await f.db.query<{revoked_at:string|null}>("select revoked_at from client_document_shares where id=$1",[share])).rows[0].revoked_at);
  assert.deepEqual((await f.db.query<{result:object}>("select workspace_email_payload($1,$2) result",[row.id,row.lease_token])).rows[0].result,{cancelled:true});
  const inbox=(await f.db.query<{result:{items:{key:string}[]}}>("select read_workspace_notifications($1,'client',$2,$3) result",[f.users[0],f.org,f.client])).rows[0].result;assert.ok(!inbox.items.some(item=>item.key.startsWith("client-document:")));
 }finally{await f.db.close();}
});
