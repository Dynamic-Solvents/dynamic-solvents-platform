import test from "node:test";
import assert from "node:assert/strict";
import {offerFixture} from "./support/outsourcing-offer-fixture";
test("Driver instructions expose only reviewed handling and that movement's stop allocation, never full-job expected handover or private planning notes",async()=>{
 const f=await offerFixture("20261018120550_driver_planning_projection.sql");try{
 await f.db.query("update operations_jobs set cargo_items=$2 where id=$1",[f.job.id,[{name:"Drums",quantity:10,unit:"units"}]]);
 await f.db.query("update operations_movements set planning_instructions='Internal commercial note',handling_instructions=$2 where id=$1",[f.movement,{reeferEnabled:true,setpointC:0,toleranceC:1,checkIntervalMinutes:30,instructions:"Check calibrated probe",privateRate:12345}]);
 const stop=(await f.db.query<{id:string}>("select id from operations_stops where movement_id=$1 and stop_type='delivery'",[f.movement])).rows[0].id;
 await f.db.query("select submit_operations_planning($1,$2,$3)",[f.actors.coordinator.member,crypto.randomUUID(),{action:"allocation",jobId:f.job.id,expectedVersion:2,movementId:f.movement,stopId:stop,cargoIndex:0,expected:8,reason:"Allocate eight drums at delivery"}]);
 const user=crypto.randomUUID(),member=crypto.randomUUID();await f.db.query("insert into auth.users(id,email) values($1,'driver@example.test')",[user]);await f.db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'driver','Driver')",[member,f.org,user]);
 const access=(await f.db.query<{result:{id:string}}>("select issue_movement_access($1,$2,$3,$4) result",[f.actors.coordinator.member,f.actors.coordinator.user,{movementId:f.movement,expectedVersion:3,assigneeType:"driver",assigneeName:"Driver",driverMembershipId:member,vehicleReference:"REG 1",instructions:"Driver instructions",operationsContact:"Office",expiresAt:new Date(Date.now()+86400000).toISOString()},"a".repeat(64)])).rows[0].result;
 const projection=(await f.db.query<{result:{handoverQuantities:unknown[];handlingInstructions:{setpointC:number}}}>("select read_external_task($1,$2) result",[user,access.id])).rows[0].result;
 assert.deepEqual(projection.handoverQuantities,[{stopId:stop,name:"Drums",unit:"units",expected:8}]);assert.equal(projection.handlingInstructions.setpointC,0);
 assert.equal(JSON.stringify(projection).includes("privateRate"),false);assert.equal(JSON.stringify(projection).includes("Internal commercial note"),false);
 await assert.rejects(f.db.query("select read_external_task($1,$2)",[f.actors.outsider.user,access.id]),/access|account|required|unavailable/i);
 await f.db.exec("set role authenticated");await assert.rejects(f.db.query("select read_external_task($1,$2)",[user,access.id]),/permission denied/);
 }finally{await f.db.close();}
});
