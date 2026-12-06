import test from "node:test";
import assert from "node:assert/strict";
import { offerFixture } from "./support/outsourcing-offer-fixture";
test("movement commands commit their receipt atomically and reject changed retries and revoked actors",async()=>{
 const f=await offerFixture("20261018061431_recoverable_workspace_commands.sql");try{
 const key=crypto.randomUUID(),input={jobId:f.job.id,expectedVersion:2,stops:[{type:"pickup",name:"Depot",address:"Pickup address"},{type:"delivery",name:"Delivery",address:"Delivery address"}],handlingRequirements:[],containerReference:null,serviceType:"bulk",direction:"cross_border",geography:"cross_border",tradeProcess:"export"};
 const command=async(payload:Record<string,unknown>=input,actor=f.actors.coordinator.member)=>(await f.db.query<{result:{movement:{id:string};replayed:boolean}}>("select submit_workspace_command($1,$2,'movement.add',$3) result",[actor,key,payload])).rows[0].result;
 const result=await command();assert.ok(result.movement.id);assert.equal((await command()).replayed,true);
 assert.equal((await f.db.query<{n:number}>("select count(*)::int n from operations_movements where job_id=$1",[f.job.id])).rows[0].n,2);
 await assert.rejects(command({...input,containerReference:"ABCD1234567"}),/Submission input conflict/);
 await f.db.query("update organization_memberships set is_active=false where id=$1",[f.actors.coordinator.member]);await assert.rejects(command(),/Staff access/);
 await f.db.exec("set role authenticated");await assert.rejects(command(),/permission denied/);
 }finally{await f.db.close();}
});
test("execution assignment retries never replace the original grant or duplicate its account visibility",async()=>{
 const f=await offerFixture("20261018102112_operational_critical_incidents.sql");try{
 const user=crypto.randomUUID(),driver=crypto.randomUUID();await f.db.query("insert into auth.users(id,email) values($1,'driver@example.test')",[user]);await f.db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'driver','Assigned Driver')",[driver,f.org,user]);
 const key=crypto.randomUUID(),payload={action:"assign",movementId:f.movement,expectedVersion:2,assigneeType:"driver",assigneeName:"Assigned Driver",driverMembershipId:driver,vehicleReference:"REG 1",instructions:"Reviewed assignment instructions",operationsContact:"Office",expiresAt:new Date(Date.now()+86400000).toISOString()};
 const run=async(input=payload)=>(await f.db.query<{result:{id:string;replayed:boolean}}>("select submit_workspace_execution($1,$2,$3,$4,$5) result",[f.actors.coordinator.member,f.actors.coordinator.user,key,input,"d".repeat(64)])).rows[0].result;
 const first=await run();assert.equal((await run()).id,first.id);assert.equal((await run()).replayed,true);
 assert.equal((await f.db.query<{n:number}>("select count(*)::int n from movement_access where movement_id=$1",[f.movement])).rows[0].n,1);await assert.rejects(run({...payload,vehicleReference:"REG 2"}),/Submission input conflict/);
 }finally{await f.db.close();}
});
test("public enquiry notes replay without duplicate history and preserve assignment authority",async()=>{
 const f=await offerFixture("20261018102112_operational_critical_incidents.sql");try{
 const id=crypto.randomUUID();await f.db.query("insert into enquiries(id,organization_id,kind,name,email,subject,message,details,assigned_membership_id,status,idempotency_key,payload_fingerprint,followup_at) values($1,$2,'contact','Test person','person@example.test','Question','Message','{}',$3,'assigned',gen_random_uuid(),repeat('e',64),now()+interval '1 day')",[id,f.org,f.actors.coordinator.member]);
 const key=crypto.randomUUID(),payload={p_enquiry_id:id,p_expected_version:1,p_action:"note",p_note:"Reviewed note",p_assignee_id:null,p_followup_at:null,p_outcome:null,p_conversion_key:null,p_job_input:null};
 const run=async(actor=f.actors.coordinator.member)=>(await f.db.query<{result:{enquiry:{id:string};replayed:boolean}}>("select submit_workspace_enquiry($1,$2,$3) result",[actor,key,payload])).rows[0].result;
 assert.equal((await run()).enquiry.id,id);assert.equal((await run()).replayed,true);assert.equal((await f.db.query<{n:number}>("select count(*)::int n from enquiry_history where enquiry_id=$1",[id])).rows[0].n,1);await assert.rejects(run(f.actors.outsider.member),/Enquiry not found/);
 }finally{await f.db.close();}
});
