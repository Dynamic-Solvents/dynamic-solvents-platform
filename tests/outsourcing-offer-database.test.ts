import assert from "node:assert/strict";
import test from "node:test";
import { offerFixture } from "./support/outsourcing-offer-fixture";

test("offers require approved revision, distinct recipient acceptance and readiness before scoped execution",async()=>{
 const f=await offerFixture();const {db,actors}=f;
 try {
  await assert.rejects(f.offerCommand(actors.coordinator.member,f.queueInput),/Approved revision/);
  await f.approve();
  await assert.rejects(f.offerCommand(actors.director.member,f.queueInput),/Preparation access/);
  await assert.rejects(f.offerCommand(actors.outsider.member,f.queueInput),/Proposal unavailable/);
  await assert.rejects(f.offerCommand(actors.coordinator.member,{...f.queueInput,revision:2}),/Approved revision/);
  const key=crypto.randomUUID(),offer=await f.offerCommand(actors.coordinator.member,f.queueInput,key);
  assert.deepEqual(await f.offerCommand(actors.coordinator.member,f.queueInput,key),{...offer,replayed:true});
  await assert.rejects(f.offerCommand(actors.coordinator.member,{...f.queueInput,revision:2},key),/Submission input conflict/);
  const hash="b".repeat(64),responseKey=crypto.randomUUID();
  const respond=(decision="accepted",key=responseKey)=>db.query<{result:{id:string;status:string;replayed:boolean}}>("select respond_outsourcing_offer($1,$2,$3,$4,$5,$6) result",[hash,key,decision,"Test contact","",offer.id]);
  await assert.rejects(respond(),/not yet sent/);
  await assert.rejects(db.query("select command_operations_movement($1,$2,1,1,'dispatch')",[actors.coordinator.member,f.movement]));
  const claim=(await db.query<{id:string;lease_token:string}>("select * from claim_outsourcing_delivery(20)")).rows[0];
  assert.equal((await db.query("select * from claim_outsourcing_delivery(20)")).rows.length,0);
  const payload=(await db.query<{result:{kind:string;to:string;terms:{amountMinor:number}}}>("select outsourcing_delivery_payload($1,$2) result",[claim.id,claim.lease_token])).rows[0].result;
  assert.equal(payload.kind,"offer");assert.equal(payload.to,"partner@example.test");assert.equal(payload.terms.amountMinor,480000);
  assert.equal((await db.query<{result:boolean}>("select finish_outsourcing_delivery($1,$2,true,'provider-1') result",[claim.id,crypto.randomUUID()])).rows[0].result,false);
  await db.query("select finish_outsourcing_delivery($1,$2,true,'provider-1')",[claim.id,claim.lease_token]);
  await assert.rejects(db.query("select respond_outsourcing_offer($1,$2,'accepted','Contact','',$3)",[hash,crypto.randomUUID(),crypto.randomUUID()]),/unavailable/);
  const accepted=(await respond()).rows[0].result;assert.equal(accepted.status,"accepted");
  assert.deepEqual((await respond()).rows[0].result,{...accepted,replayed:true});
  await assert.rejects(respond("declined"),/Response conflict/);
  const execution={action:"issue_execution",id:offer.id,expectedVersion:1,expiresAt:new Date(Date.now()+86400000).toISOString(),vehicleReference:"TEST-123",operationsContact:"Operations desk",instructions:"Report arrivals and submit proof"};
  await assert.rejects(f.offerCommand(actors.coordinator.member,execution,crypto.randomUUID(),"e".repeat(64)),/readiness/);
  await db.query("select record_operations_readiness($1,$2,'cargo_checked',$3,'Reviewed cargo')",[actors.coordinator.member,f.movement,f.document]);
  const version=(await db.query<{version:number}>("select version from operations_jobs where id=$1",[f.job.id])).rows[0].version;
  await db.query("select command_operations_movement($1,$2,1,$3,'mark_ready')",[actors.coordinator.member,f.movement,version]);
  const current=(await db.query<{version:number}>("select version from operations_jobs where id=$1",[f.job.id])).rows[0].version;
  const executionKey=crypto.randomUUID(),issued=await f.offerCommand(actors.coordinator.member,{...execution,expectedVersion:current},executionKey,"e".repeat(64));
  assert.deepEqual(await f.offerCommand(actors.coordinator.member,{...execution,expectedVersion:current},executionKey,"e".repeat(64)),{...issued,replayed:true});
  await db.query("select redeem_movement_access($1,$2)",["e".repeat(64),"f".repeat(64)]);
  const task=(await db.query<{result:Record<string,unknown>}>("select read_driver_task($1) result",["f".repeat(64)])).rows[0].result;
  assert.equal(task.grantId,issued.id);assert.ok(!JSON.stringify(task).includes("480000"));assert.ok(!("terms"in task));
  const report={id:crypto.randomUUID(),grantId:issued.id,kind:"problem",occurredAt:new Date().toISOString(),note:"Traffic delay"};
  await db.query("select submit_driver_report($1,$2,$3,null,null)",["f".repeat(64),report,"c".repeat(64)]);
  assert.equal((await db.query<{review_status:string}>("select review_status from driver_reports where id=$1",[report.id])).rows[0].review_status,"pending");
  assert.equal((await db.query<{n:number}>("select count(*)::int n from client_job_updates")).rows[0].n,0);
  const versions=(await db.query<{mv:number;jv:number}>("select m.version mv,j.version jv from operations_movements m join operations_jobs j on j.id=m.job_id where m.id=$1",[f.movement])).rows[0];
  await db.query("delete from operations_job_documents where job_id=$1 and document_id=$2",[f.job.id,f.document]);
  await assert.rejects(db.query("select command_operations_movement($1,$2,$3,$4,'dispatch')",[actors.coordinator.member,f.movement,versions.mv,versions.jv]),/appointment|quotation|Readiness/);
  await db.query("insert into operations_job_documents(organization_id,job_id,document_id,linked_by) values($1,$2,$3,$4)",[f.org,f.job.id,f.document,actors.administrator.member]);
  await db.query("select command_operations_movement($1,$2,$3,$4,'dispatch')",[actors.coordinator.member,f.movement,versions.mv,versions.jv]);
  await assert.rejects(f.offerCommand(actors.coordinator.member,{action:"revoke_offer",id:offer.id},crypto.randomUUID(),null),/dispatched/);
 } finally {await db.close();}
});

test("revision changes revoke commercial/execution capabilities and old delivery leases cannot restore them",async()=>{
 const f=await offerFixture();const {db,actors}=f;
 try {
  await f.approve();const offer=await f.offerCommand(actors.administrator.member,f.queueInput);
  const claim=(await db.query<{id:string;lease_token:string}>("select * from claim_outsourcing_delivery(20)")).rows[0];
  await f.submit(actors.coordinator.member,{...f.proposalInput,action:"revise",id:f.proposal.id,revision:1,changeSummary:"Cost revised",amountMinor:500000});
  await assert.rejects(db.query("select read_outsourcing_offer($1)",["b".repeat(64)]),/unavailable/);
  assert.equal((await db.query<{status:string}>("select status from operations_outsourcing_offers where id=$1",[offer.id])).rows[0].status,"revoked");
  assert.equal((await db.query<{result:boolean}>("select finish_outsourcing_delivery($1,$2,true,'late') result",[claim.id,claim.lease_token])).rows[0].result,false);
  await db.exec("set role authenticated");
  await assert.rejects(db.query("select * from operations_outsourcing_offers"),/permission denied/);
  await assert.rejects(db.query("select claim_outsourcing_delivery(20)"),/permission denied/);
  await assert.rejects(db.query("select read_outsourcing_offer($1)",["b".repeat(64)]),/permission denied/);
  await db.exec("reset role");
 }finally{await db.close();}
});

test("delivery leases recover, uncertainty ages into review, and offer terms cannot be edited",async()=>{
 const f=await offerFixture();const {db,actors}=f;
 try {
  await f.approve();const offer=await f.offerCommand(actors.coordinator.member,f.queueInput);
  await assert.rejects(db.query("update operations_outsourcing_offers set snapshot='{}'::jsonb where id=$1",[offer.id]),/immutable/);
  const first=(await db.query<{id:string;lease_token:string}>("select * from claim_outsourcing_delivery(1)")).rows[0];
  await db.query("update private.outsourcing_delivery set lease_until=now()-interval '1 second' where id=$1",[first.id]);
  const recovered=(await db.query<{id:string;lease_token:string;attempt_count:number}>("select * from claim_outsourcing_delivery(1)")).rows[0];
  assert.equal(recovered.id,first.id);assert.notEqual(recovered.lease_token,first.lease_token);assert.equal(recovered.attempt_count,2);
  assert.equal((await db.query<{result:boolean}>("select finish_outsourcing_delivery($1,$2,true,'old') result",[first.id,first.lease_token])).rows[0].result,false);
  await db.query("update private.outsourcing_delivery set attempt_count=8,lease_until=now()-interval '1 second' where id=$1",[first.id]);
  assert.equal((await db.query("select * from claim_outsourcing_delivery(1)")).rows.length,0);
  assert.equal((await db.query<{status:string}>("select status from private.outsourcing_delivery where id=$1",[first.id])).rows[0].status,"review");
  await db.query("update private.outsourcing_delivery set status='pending',attempt_count=1,first_attempt_at=now()-interval '24 hours' where id=$1",[first.id]);
  assert.equal((await db.query("select * from claim_outsourcing_delivery(1)")).rows.length,0);
  assert.equal((await db.query<{status:string}>("select status from private.outsourcing_delivery where id=$1",[first.id])).rows[0].status,"review");
  const view=(await db.query<{result:Record<string,unknown>[]}>("select outsourcing_delivery_status($1) result",[actors.coordinator.member])).rows[0].result;
  assert.equal(view[0].status,"review");assert.ok(!JSON.stringify(view).includes("token_hash"));assert.ok(!JSON.stringify(view).includes("lease_token"));
 }finally{await db.close();}
});

test("expired commercial links deny responses and responses cannot cross between open offers",async()=>{
 const f=await offerFixture();const {db,actors}=f;
 try {
  await f.approve();const offer=await f.offerCommand(actors.coordinator.member,{...f.queueInput,expiresAt:new Date(Date.now()+1000).toISOString()});
  await assert.rejects(db.query("select respond_outsourcing_offer($1,$2,'accepted','Contact','',$3)",["b".repeat(64),crypto.randomUUID(),crypto.randomUUID()]),/unavailable/);
  await new Promise(resolve=>setTimeout(resolve,1100));
  await assert.rejects(db.query("select read_outsourcing_offer($1)",["b".repeat(64)]),/unavailable/);
  await assert.rejects(db.query("select respond_outsourcing_offer($1,$2,'accepted','Contact','',$3)",["b".repeat(64),crypto.randomUUID(),offer.id]),/unavailable/);
  await assert.rejects(db.query("select redeem_movement_access($1,$2)",["b".repeat(64),"e".repeat(64)]),/unavailable/);
 }finally{await db.close();}
});

test("acceptance and execution revocation invalidate already-redeemed reporting sessions",async()=>{
 const f=await offerFixture();const {db,actors}=f;
 try {
  await f.approve();const offer=await f.offerCommand(actors.coordinator.member,f.queueInput);
  const delivery=(await db.query<{id:string;lease_token:string}>("select * from claim_outsourcing_delivery(1)")).rows[0];
  await db.query("select finish_outsourcing_delivery($1,$2,true,'provider')",[delivery.id,delivery.lease_token]);
  await db.query("select respond_outsourcing_offer($1,$2,'accepted','Contact','',$3)",["b".repeat(64),crypto.randomUUID(),offer.id]);
  await db.query("select record_operations_readiness($1,$2,'cargo_checked',$3,'Reviewed cargo')",[actors.coordinator.member,f.movement,f.document]);
  await db.query("select command_operations_movement($1,$2,1,2,'mark_ready')",[actors.coordinator.member,f.movement]);
  const execution=await f.offerCommand(actors.coordinator.member,{action:"issue_execution",id:offer.id,expectedVersion:3,expiresAt:new Date(Date.now()+86400000).toISOString(),vehicleReference:"TEST-REV",operationsContact:"Operations",instructions:""},crypto.randomUUID(),"e".repeat(64));
  await db.query("select redeem_movement_access($1,$2)",["e".repeat(64),"f".repeat(64)]);
  await assert.rejects(db.query("select read_outsourcing_offer($1)",["e".repeat(64)]),/unavailable/);
  // A clean proof still needs an explicit staff review; partner reports never publish themselves.
  const report={id:crypto.randomUUID(),grantId:execution.id,kind:"completion",occurredAt:new Date().toISOString(),note:"Delivered"};
  const sha="a".repeat(64);
  await db.query("select submit_driver_report($1,$2,$3,$4,$5)",["f".repeat(64),report,"c".repeat(64),`${execution.id}/${report.id}/${sha}`,sha]);
  await assert.rejects(db.query("select review_driver_report($1,$2,$3,'verified','Proof reviewed')",[actors.coordinator.member,actors.coordinator.user,report.id]),/scanning first/);
  await db.query("select record_driver_scan($1,$2,true,'Test scanner attestation')",[report.id,sha]);
  await db.query("select review_driver_report($1,$2,$3,'verified','Proof reviewed')",[actors.coordinator.member,actors.coordinator.user,report.id]);
  assert.equal((await db.query<{review_status:string}>("select review_status from driver_reports where id=$1",[report.id])).rows[0].review_status,"verified");
  assert.equal((await db.query<{n:number}>("select count(*)::int n from client_job_updates")).rows[0].n,0);
  await f.offerCommand(actors.coordinator.member,{action:"revoke_offer",id:offer.id},crypto.randomUUID(),null);
  await assert.rejects(db.query("select read_driver_task($1)",["f".repeat(64)]),/unavailable/);
  assert.notEqual((await db.query<{revoked_at:string|null}>("select revoked_at from movement_access where id=$1",[execution.id])).rows[0].revoked_at,null);
 }finally{await db.close();}
});

test("offer intent, queue, audit and receipt roll back together and a retry creates one appointment",async()=>{
 const f=await offerFixture();const {db,actors}=f;
 try {
  await f.approve();const key=crypto.randomUUID();
  await db.exec(`create function private.test_offer_audit_failure() returns trigger language plpgsql as $$begin if new.event_type='outsourcing.queue_offer' then raise exception 'Test offer audit failure'; end if; return new; end $$;
   create trigger test_offer_audit_failure before insert on audit_events for each row execute function private.test_offer_audit_failure();`);
  await assert.rejects(f.offerCommand(actors.coordinator.member,f.queueInput,key),/Test offer audit failure/);
  assert.equal((await db.query<{n:number}>("select count(*)::int n from operations_outsourcing_offers")).rows[0].n,0);
  assert.equal((await db.query<{n:number}>("select count(*)::int n from private.outsourcing_delivery")).rows[0].n,0);
  assert.equal((await db.query<{n:number}>("select count(*)::int n from private.submission_receipts where submission_id=$1",[key])).rows[0].n,0);
  await db.exec("drop trigger test_offer_audit_failure on audit_events");
  const offer=await f.offerCommand(actors.coordinator.member,f.queueInput,key);
  assert.deepEqual(await f.offerCommand(actors.coordinator.member,f.queueInput,key),{...offer,replayed:true});
  assert.equal((await db.query<{n:number}>("select count(*)::int n from private.outsourcing_delivery")).rows[0].n,1);
 }finally{await db.close();}
});

test("the new capability gate preserves internal driver account selection and immediate membership revocation",async()=>{
 const f=await offerFixture();const {db,actors}=f;
 try {
  const user=crypto.randomUUID(),member=crypto.randomUUID();
  await db.query("insert into auth.users(id,email) values($1,'driver@example.test')",[user]);
  await db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'driver','Internal driver')",[member,f.org,user]);
  await f.approve();
  const offer=await f.offerCommand(actors.coordinator.member,f.queueInput);
  await assert.rejects(db.query("select issue_movement_access($1,$2,$3,$4)",[actors.coordinator.member,actors.coordinator.user,{movementId:f.movement,expectedVersion:2,assigneeType:"driver",assigneeName:"Internal driver",driverMembershipId:member,vehicleReference:"INTERNAL-1",instructions:"",operationsContact:"Operations",expiresAt:new Date(Date.now()+86400000).toISOString()},"e".repeat(64)]),/Revoke the partner appointment/);
  await f.offerCommand(actors.coordinator.member,{action:"revoke_offer",id:offer.id},crypto.randomUUID(),null);
  const grant=(await db.query<{result:{id:string}}>("select issue_movement_access($1,$2,$3,$4) result",[actors.coordinator.member,actors.coordinator.user,{movementId:f.movement,expectedVersion:2,assigneeType:"driver",assigneeName:"Internal driver",driverMembershipId:member,vehicleReference:"INTERNAL-1",instructions:"",operationsContact:"Operations",expiresAt:new Date(Date.now()+86400000).toISOString()},"e".repeat(64)])).rows[0].result;
  await db.query("select assign_external_membership($1,$2,$3,$4)",[actors.coordinator.member,grant.id,member,crypto.randomUUID()]);
  const hash=`account:${user}:${grant.id}`;
  const task=(await db.query<{result:{grantId:string}}>("select read_driver_task($1) result",[hash])).rows[0].result;
  assert.equal(task.grantId,grant.id);
  await db.query("update organization_memberships set is_active=false where id=$1",[member]);
  await assert.rejects(db.query("select read_driver_task($1)",[hash]),/unavailable/);
 }finally{await db.close();}
});

test("cutover refuses active legacy partner tasks and retains their historical rows after resolution",async()=>{
 const f=await offerFixture("20261017200000_outsourcing_proposals.sql");const {db}=f;
 try {
  const id=crypto.randomUUID();
  await db.query("insert into movement_access(id,organization_id,movement_id,assignee_type,assignee_name,vehicle_reference,instructions,operations_contact,token_hash,expires_at) values($1,$2,$3,'subcontractor','Legacy contact','LEGACY-1','','Operations',$4,now()+interval '1 day')",[id,f.org,f.movement,"d".repeat(64)]);
  const {readFile}=await import("node:fs/promises");
  const migration=await readFile(new URL("../supabase/migrations/20261017200100_outsourcing_offer_lifecycle.sql",import.meta.url),"utf8");
  await assert.rejects(db.exec(migration),/Review existing active partner assignments/);
  await db.query("update movement_access set revoked_at=now() where id=$1",[id]);
  await db.exec(migration);
  assert.equal((await db.query<{n:number}>("select count(*)::int n from movement_access where id=$1",[id])).rows[0].n,1);
  assert.equal((await db.query<{n:number}>("select count(*)::int n from operations_outsourcing_offers")).rows[0].n,0);
 }finally{await db.close();}
});
