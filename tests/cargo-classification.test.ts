import assert from "node:assert/strict";
import test from "node:test";
import { parseCargoItems,routeClassification } from "../lib/operations/cargo";
import { requiredReadinessCodes } from "../lib/operations/readiness";
import { offerFixture } from "./support/outsourcing-offer-fixture";
const migration="20261017211345_cargo_trade_classification.sql";
test("cross-border import retains customs and container readiness independently from geography",()=>{
 const codes=requiredReadinessCodes({service_type:"containerised",direction:"cross_border",geography:"cross_border",trade_process:"import"},{});
 assert.deepEqual(codes,["cargo_checked","carrier_release","customs_cleared","terminal_available"]);
 assert.deepEqual(requiredReadinessCodes({service_type:"bulk",geography:"cross_border",trade_process:"import"},{}),["cargo_checked","customs_cleared"]);
 assert.ok(requiredReadinessCodes({service_type:"general_road",geography:"domestic",trade_process:"none"},{cargo_items:[{unNumber:"UN1993"}]}).includes("dangerous_goods_docs"));
 assert.deepEqual(routeClassification({geography:"cross_border",tradeProcess:"import"}),{geography:"cross_border",tradeProcess:"import"});
 assert.deepEqual(parseCargoItems([{name:" Solvent ",quantity:1.25,unit:"tonnes",unNumber:"un1993"}]),[{name:"Solvent",quantity:1.25,unit:"tonnes",unNumber:"UN1993"}]);
 for(const quantity of [0,-1,1.0001,Infinity,1e10])assert.throws(()=>parseCargoItems([{name:"Cargo",quantity,unit:"kg"}]));
 assert.throws(()=>parseCargoItems([{name:"Cargo",quantity:1,unit:"unverified"}]));
});
test("classification changes are tenant/version scoped, invalidate approvals and readiness, and replay once",async()=>{
 const f=await offerFixture(migration);try{
  await f.approve();const offer=await f.offerCommand(f.actors.coordinator.member,f.queueInput);
  await f.db.query("select record_operations_readiness($1,$2,'cargo_checked',$3,'Checked cargo')",[f.actors.coordinator.member,f.movement,f.document]);
  const version=(await f.db.query<{version:number}>("select version from operations_jobs where id=$1",[f.job.id])).rows[0].version;
  const key=crypto.randomUUID(),input={jobId:f.job.id,expectedVersion:version,geography:"cross_border",tradeProcess:"import",cargoItems:[{name:"Solvent",quantity:2000,unit:"litres",unNumber:"UN1993"}],reason:"Confirmed cross-border import"};
  const save=async(actor=f.actors.coordinator.member,body=input,id=key)=>(await f.db.query<{result:{id:string;replayed:boolean}}>("select update_operations_classification($1,$2,$3) result",[actor,id,body])).rows[0].result;
  await assert.rejects(save(f.actors.outsider.member),/Job unavailable/);
  await assert.rejects(save(f.actors.director.member),/preparation access/);
  const result=await save();assert.deepEqual(await save(),{...result,replayed:true});
  await assert.rejects(save(f.actors.coordinator.member,{...input,reason:"Changed reason"}),/Submission input conflict/);
  const job=(await f.db.query<{geography:string;trade_process:string;cargo_items:object[]}>("select geography,trade_process,cargo_items from operations_jobs where id=$1",[f.job.id])).rows[0];
  assert.equal(job.geography,"cross_border");assert.equal(job.trade_process,"import");assert.equal(job.cargo_items.length,1);
  assert.equal((await f.db.query<{status:string}>("select status from operations_outsourcing_offers where id=$1",[offer.id])).rows[0].status,"revoked");
  assert.equal((await f.db.query<{n:number}>("select count(*)::int n from operations_readiness_facts where movement_id=$1 and revoked_at is null",[f.movement])).rows[0].n,0);
  assert.equal((await f.db.query<{ready:boolean}>("select private.phase6_requirements_met(m,j) ready from operations_movements m join operations_jobs j on j.id=m.job_id where m.id=$1",[f.movement])).rows[0].ready,false);
  await assert.rejects(save(f.actors.coordinator.member,input,crypto.randomUUID()),/Job changed/);
 }finally{await f.db.close();}
});
test("new jobs retain separate route and cargo data, while invalid cargo cannot persist",async()=>{
 const f=await offerFixture(migration);try{
  const input={clientName:"Client",serviceType:"bulk",direction:"import",geography:"cross_border",tradeProcess:"import",cargoSummary:"Solvent drums",cargoItems:[{name:"Drums",quantity:10,unit:"packages"}],handlingRequirements:["dangerous_goods"],primaryOwnerId:f.actors.coordinator.member,backupOwnerId:f.actors.administrator.member,stops:[{type:"pickup",name:"Depot",address:"Depot"},{type:"delivery",name:"Site",address:"Site"}]};
  const result=(await f.db.query<{result:{id:string;geography:string;trade_process:string;cargo_items:object[]}}>("select create_operations_job($1,$2) result",[f.actors.coordinator.member,input])).rows[0].result;
  assert.equal(result.geography,"cross_border");assert.equal(result.trade_process,"import");assert.equal(result.cargo_items.length,1);
  const movement=(await f.db.query<{geography:string;trade_process:string}>("select geography,trade_process from operations_movements where job_id=$1",[result.id])).rows[0];assert.equal(movement.geography,"cross_border");assert.equal(movement.trade_process,"import");
  await assert.rejects(f.db.query("select create_operations_job($1,$2)",[f.actors.coordinator.member,{...input,cargoItems:[{name:"Invalid",quantity:0,unit:"kg"}]}]),/check constraint/);
  await f.db.exec("set role authenticated");await assert.rejects(f.db.query("select update_operations_classification($1,$2,$3)",[f.actors.coordinator.member,crypto.randomUUID(),{}]),/permission denied/);await f.db.exec("reset role");
 }finally{await f.db.close();}
});
test("a declared UN number requires dangerous-goods evidence even without a handling checkbox",async()=>{
 const f=await offerFixture(migration);try{
  const input={jobId:f.job.id,expectedVersion:2,geography:"domestic",tradeProcess:"none",cargoItems:[{name:"Solvent",quantity:100,unit:"litres",unNumber:"UN1993"}],reason:"Confirm regulated cargo"};
  await f.db.query("select update_operations_classification($1,$2,$3)",[f.actors.coordinator.member,crypto.randomUUID(),input]);
  await f.db.query("select record_operations_readiness($1,$2,'cargo_checked',$3,'Cargo checked')",[f.actors.coordinator.member,f.movement,f.document]);
  const ready=async()=>(await f.db.query<{ready:boolean}>("select private.phase6_requirements_met(m,j) ready from operations_movements m join operations_jobs j on j.id=m.job_id where m.id=$1",[f.movement])).rows[0].ready;
  assert.equal(await ready(),false);
  await f.db.query("select record_operations_readiness($1,$2,'dangerous_goods_docs',$3,'Dangerous goods documents reviewed')",[f.actors.coordinator.member,f.movement,f.document]);assert.equal(await ready(),true);
 }finally{await f.db.close();}
});
