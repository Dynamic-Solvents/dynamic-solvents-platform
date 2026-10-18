import assert from "node:assert/strict";
import test from "node:test";
import { offerFixture } from "./support/outsourcing-offer-fixture";
const migration="20261017203847_partner_contact_controls.sql";
const fixture=()=>offerFixture(migration);
const edit=(id:string,version=2)=>({action:"update_partner",id,version,name:"Test haulier",contactName:"Replacement contact",email:"replacement@example.test",reason:"Named contact has changed"});
test("partner changes require Administrator, current version, reason and tenant ownership",async()=>{
 const f=await fixture();try{
  for(const role of ["coordinator","director"])await assert.rejects(f.submit(f.actors[role].member,edit(f.partner.id)),/Administrator required/);
  await assert.rejects(f.submit(f.actors.outsider.member,edit(f.partner.id)),/Administrator required/);
  await assert.rejects(f.submit(f.actors.administrator.member,edit(f.partner.id,1)),/Partner changed/);
  await assert.rejects(f.submit(f.actors.administrator.member,{...edit(f.partner.id),reason:""}),/reason/);
  await assert.rejects(f.submit(f.actors.administrator.member,edit(crypto.randomUUID())),/Partner unavailable/);
  const key=crypto.randomUUID(),input=edit(f.partner.id);
  const result=await f.submit(f.actors.administrator.member,input,key);
  assert.deepEqual(await f.submit(f.actors.administrator.member,input,key),{...result,replayed:true});
  await assert.rejects(f.submit(f.actors.administrator.member,{...input,email:"other@example.test"},key),/Submission input conflict/);
  const partner=(await f.db.query<{version:number;verified_at:null;contact_email:string}>("select * from operations_partners where id=$1",[f.partner.id])).rows[0];
  assert.equal(partner.version,3);assert.equal(partner.verified_at,null);assert.equal(partner.contact_email,"replacement@example.test");
  await assert.rejects(f.submit(f.actors.administrator.member,{action:"verify_partner",id:f.partner.id,version:2}),/Partner unavailable/);
 }finally{await f.db.close();}
});
test("contact changes revoke queued links, cancel delivery and require fresh Director review after verification",async()=>{
 const f=await fixture();try{
  await f.approve();const offer=await f.offerCommand(f.actors.coordinator.member,f.queueInput);
  const delivery=(await f.db.query<{id:string;lease_token:string}>("select * from claim_outsourcing_delivery(1)")).rows[0];
  await f.submit(f.actors.administrator.member,edit(f.partner.id));
  await assert.rejects(f.db.query("select read_outsourcing_offer($1)",["b".repeat(64)]),/unavailable/);
  assert.equal((await f.db.query<{status:string}>("select status from operations_outsourcing_offers where id=$1",[offer.id])).rows[0].status,"revoked");
  assert.equal((await f.db.query<{result:boolean}>("select finish_outsourcing_delivery($1,$2,true,'late') result",[delivery.id,delivery.lease_token])).rows[0].result,false);
  await f.submit(f.actors.administrator.member,{action:"verify_partner",id:f.partner.id,version:3});
  await assert.rejects(f.offerCommand(f.actors.coordinator.member,f.queueInput),/Approved revision/);
  const proposal=(await f.db.query<{revision:number;status:string}>("select revision,status from operations_outsourcing where id=$1",[f.proposal.id])).rows[0];
  assert.equal(proposal.revision,2);assert.equal(proposal.status,"changes_requested");
  await assert.rejects(f.approve(),/Proposal changed/);
 }finally{await f.db.close();}
});
test("deactivation revokes redeemed execution, while reactivation cannot revive old capabilities",async()=>{
 const f=await fixture();try{
  await f.approve();const offer=await f.offerCommand(f.actors.coordinator.member,f.queueInput);
  const delivery=(await f.db.query<{id:string;lease_token:string}>("select * from claim_outsourcing_delivery(1)")).rows[0];
  await f.db.query("select finish_outsourcing_delivery($1,$2,true,'provider')",[delivery.id,delivery.lease_token]);
  await f.db.query("select respond_outsourcing_offer($1,$2,'accepted','Contact','',$3)",["b".repeat(64),crypto.randomUUID(),offer.id]);
  await f.db.query("select record_operations_readiness($1,$2,'cargo_checked',$3,'Reviewed cargo')",[f.actors.coordinator.member,f.movement,f.document]);
  await f.db.query("select command_operations_movement($1,$2,1,2,'mark_ready')",[f.actors.coordinator.member,f.movement]);
  await f.offerCommand(f.actors.coordinator.member,{action:"issue_execution",id:offer.id,expectedVersion:3,expiresAt:new Date(Date.now()+86400000).toISOString(),vehicleReference:"CONTACT-1",operationsContact:"Operations",instructions:""},crypto.randomUUID(),"e".repeat(64));
  await f.db.query("select redeem_movement_access($1,$2)",["e".repeat(64),"f".repeat(64)]);
  const versions=(await f.db.query<{mv:number;jv:number}>("select m.version mv,j.version jv from operations_movements m join operations_jobs j on j.id=m.job_id where m.id=$1",[f.movement])).rows[0];
  await f.db.query("select command_operations_movement($1,$2,$3,$4,'dispatch')",[f.actors.coordinator.member,f.movement,versions.mv,versions.jv]);
  const deactivate={action:"deactivate_partner",id:f.partner.id,version:2,reason:"Contact no longer authorised"};
  await assert.rejects(f.submit(f.actors.administrator.member,deactivate),/Resolve dispatched/);
  // Model an operations-resolved terminal movement; control may now revoke remaining credentials.
  await f.db.query("update operations_movements set status='completed' where id=$1",[f.movement]);
  await f.submit(f.actors.administrator.member,deactivate);
  await assert.rejects(f.db.query("select read_driver_task($1)",["f".repeat(64)]),/unavailable/);
  await f.submit(f.actors.administrator.member,{action:"reactivate_partner",id:f.partner.id,version:3,reason:"Replacement verification required"});
  await f.submit(f.actors.administrator.member,{action:"verify_partner",id:f.partner.id,version:4});
  await assert.rejects(f.db.query("select read_driver_task($1)",["f".repeat(64)]),/unavailable/);
 }finally{await f.db.close();}
});
test("audit failure rolls back contact edits, link revocation and receipts together",async()=>{
 const f=await fixture();try{
  await f.approve();const offer=await f.offerCommand(f.actors.coordinator.member,f.queueInput);
  await f.db.exec(`create function private.test_partner_audit_failure() returns trigger language plpgsql as $$begin if new.event_type='outsourcing.update_partner' then raise exception 'Test audit failure'; end if; return new; end $$;
  create trigger test_partner_audit_failure before insert on audit_events for each row execute function private.test_partner_audit_failure();`);
  const key=crypto.randomUUID();await assert.rejects(f.submit(f.actors.administrator.member,edit(f.partner.id),key),/Test audit failure/);
  assert.equal((await f.db.query<{version:number}>("select version from operations_partners where id=$1",[f.partner.id])).rows[0].version,2);
  assert.equal((await f.db.query<{status:string}>("select status from operations_outsourcing_offers where id=$1",[offer.id])).rows[0].status,"queued");
  await f.db.exec("drop trigger test_partner_audit_failure on audit_events");
  await f.submit(f.actors.administrator.member,edit(f.partner.id),key);
  await f.db.exec("set role authenticated");
  await assert.rejects(f.db.query("select * from operations_partners"),/permission denied/);
  await assert.rejects(f.db.query("select submit_outsourcing($1,$2,$3)",[f.actors.administrator.member,crypto.randomUUID(),edit(f.partner.id)]),/permission denied/);
  await f.db.exec("reset role");
 }finally{await f.db.close();}
});
