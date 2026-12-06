import test from "node:test";
import assert from "node:assert/strict";
import { offerFixture } from "./support/outsourcing-offer-fixture";
test("critical incidents are explicit, durable, tenant scoped and escalate only while unacknowledged",async()=>{
 const f=await offerFixture("20261018102112_operational_critical_incidents.sql");try{
 const key=crypto.randomUUID(),input={action:"create",jobId:f.job.id,category:"safety",title:"Confirmed safety incident",detail:"Driver stopped safely; office must coordinate recovery",confirmedCritical:true};
 const command=async(payload:object=input,actor=f.actors.coordinator.member,id=key)=>(await f.db.query<{result:{id:string;replayed:boolean}}>("select command_operations_incident($1,$2,$3) result",[actor,id,payload])).rows[0].result;
 await assert.rejects(command({...input,confirmedCritical:false}),/explicit critical/);await assert.rejects(command(input,f.actors.outsider.member),/Current shipment/);
 const incident=await command();assert.equal((await command()).replayed,true);
 const board=(await f.db.query<{result:{items:{key:string;kind:string}[]}}>("select read_operations_action_board($1,'needs_action','Confirmed safety') result",[f.actors.coordinator.member])).rows[0].result;assert.equal(board.items[0].key,`incident:${incident.id}`);assert.equal(board.items[0].kind,"critical_incident");
 const read=async()=>(await f.db.query<{status:string;escalation_level:number;current_recipient:string;routing_issue:string|null}>("select * from operations_incidents where id=$1",[incident.id])).rows[0];
 assert.equal((await read()).current_recipient,f.actors.coordinator.member);
 assert.equal((await f.db.query<{n:number}>("select escalate_operational_incidents() n")).rows[0].n,0);
 await f.db.query("update operations_incidents set next_escalation_at=now()-interval '1 second' where id=$1",[incident.id]);
 await f.db.query("select escalate_operational_incidents()");assert.equal((await read()).current_recipient,f.actors.administrator.member);assert.equal((await read()).escalation_level,1);
 await f.db.query("update operations_incidents set next_escalation_at=now()-interval '1 second' where id=$1",[incident.id]);await f.db.query("select escalate_operational_incidents()");assert.equal((await read()).escalation_level,2);assert.match((await read()).routing_issue!,/No active available/);
 await command({action:"acknowledge",id:incident.id},f.actors.coordinator.member,crypto.randomUUID());assert.equal((await read()).status,"acknowledged");
 assert.equal((await f.db.query<{n:number}>("select escalate_operational_incidents() n")).rows[0].n,0);
 await command({action:"resolve",id:incident.id,resolution:"Driver recovered safely and receiving team informed"},f.actors.coordinator.member,crypto.randomUUID());assert.equal((await read()).status,"resolved");
 await f.db.exec("set role authenticated");await assert.rejects(f.db.query("select escalate_operational_incidents()"),/permission denied/);
 }finally{await f.db.close();}
});
