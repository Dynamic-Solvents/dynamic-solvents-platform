import test from "node:test";
import assert from "node:assert/strict";
import { offerFixture } from "./support/outsourcing-offer-fixture";
const migration="20261018060444_operational_planning_controls.sql";
async function fixture(){const f=await offerFixture(migration);return {...f,
 version:async()=>(await f.db.query<{version:number}>("select version from operations_jobs where id=$1",[f.job.id])).rows[0].version,
 command:async(input:object,actor=f.actors.coordinator.member,key=crypto.randomUUID())=>(await f.db.query<{result:{id:string;replayed:boolean}}>("select submit_operations_planning($1,$2,$3) result",[actor,key,input])).rows[0].result,
};}
test("planning handover is current-tenant, operational-role scoped and durable across retries",async()=>{const f=await fixture();try{
 const input={action:"handover",jobId:f.job.id,expectedVersion:await f.version(),primaryOwnerId:f.actors.administrator.member,backupOwnerId:f.actors.coordinator.member,reason:"Coordinator leave handover"},key=crypto.randomUUID();
 await assert.rejects(f.command(input,f.actors.director.member),/preparation access/);
 await assert.rejects(f.command(input,f.actors.outsider.member),/Job unavailable/);
 const result=await f.command(input,f.actors.coordinator.member,key);assert.equal(result.id,f.job.id);assert.equal((await f.command(input,f.actors.coordinator.member,key)).replayed,true);
 await assert.rejects(f.command({...input,reason:"Other intent"},f.actors.coordinator.member,key),/Submission input conflict/);
 await assert.rejects(f.command(input),/Job changed/);
 await assert.rejects(f.command({...input,expectedVersion:await f.version(),primaryOwnerId:f.actors.director.member}),/operational owners/);
 assert.equal((await f.db.query<{n:number}>("select count(*)::int n from audit_events where event_type='operations.planning.handover'")).rows[0].n,1);
 await f.db.exec("set role authenticated");await assert.rejects(f.db.query("select submit_operations_planning($1,$2,$3)",[f.actors.coordinator.member,crypto.randomUUID(),input]),/permission denied/);
 }finally{await f.db.close();}});
test("route permutation preserves stop IDs, invalidates readiness and Director approval and records commitments",async()=>{const f=await fixture();try{
 await f.approve();await f.offerCommand(f.actors.coordinator.member,f.queueInput);
 const stops=(await f.db.query<{id:string;name:string;address_text:string}>("select * from operations_stops where movement_id=$1 order by sequence_number",[f.movement])).rows;
 const plan={action:"movement_plan",jobId:f.job.id,expectedVersion:await f.version(),movementId:f.movement,vehicleId:null,startsAt:null,endsAt:null,containerReference:"ABCD1234567",instructions:"Confirm receiving contact",stops:stops.toReversed().map(stop=>({id:stop.id,name:stop.name,address:stop.address_text,plannedAt:null})),reason:"Corrected route order"};
 await f.command(plan);
 assert.equal((await f.db.query<{id:string}>("select id from operations_stops where movement_id=$1 order by sequence_number",[f.movement])).rows[0].id,stops[1].id);
 assert.equal((await f.db.query<{status:string;revision:number}>("select status,revision from operations_outsourcing where id=$1",[f.proposal.id])).rows[0].status,"changes_requested");
 assert.equal((await f.db.query<{status:string}>("select status from operations_outsourcing_offers")).rows[0].status,"revoked");
 await assert.rejects(f.command({...plan,expectedVersion:await f.version(),stops:[plan.stops[0],plan.stops[0]]}),/exactly once/);
 await f.command({action:"commitments",jobId:f.job.id,expectedVersion:await f.version(),committedPickupAt:"2026-10-20T10:00:00Z",committedDeliveryAt:"2026-10-21T10:00:00Z",reason:"Confirmed customer commitment"});
 assert.ok((await f.db.query<{committed_delivery_at:string}>("select committed_delivery_at from operations_jobs where id=$1",[f.job.id])).rows[0].committed_delivery_at);
 }finally{await f.db.close();}});
test("registered fleet reservations respect maintenance and other movements; tracker is optional",async()=>{const f=await fixture();try{
 const vehicle=await f.command({action:"vehicle_register",reference:"DS-001",trackerIdentifier:null,reason:"Manual fleet registry"},f.actors.administrator.member);
 await assert.rejects(f.command({action:"vehicle_register",reference:"DS-002",reason:"New vehicle"}),/Administrator fleet/);
 const startsAt="2026-11-01T10:00:00Z",endsAt="2026-11-01T12:00:00Z";
 const unavailable=await f.command({action:"vehicle_unavailable",vehicleId:vehicle.id,startsAt,endsAt,reason:"Scheduled maintenance"},f.actors.administrator.member);
 const stops=(await f.db.query<{id:string;name:string;address_text:string}>("select * from operations_stops where movement_id=$1 order by sequence_number",[f.movement])).rows;
 const plan={action:"movement_plan",jobId:f.job.id,expectedVersion:await f.version(),movementId:f.movement,vehicleId:vehicle.id,startsAt,endsAt,instructions:"",stops:stops.map(stop=>({id:stop.id,name:stop.name,address:stop.address_text})),reason:"Reserve registered vehicle"};
 await assert.rejects(f.command(plan),/unavailable or reserved/);
 await f.command({action:"vehicle_available",windowId:unavailable.id,reason:"Maintenance completed"},f.actors.administrator.member);
 await f.command(plan);
 await assert.rejects(f.command({action:"vehicle_unavailable",vehicleId:vehicle.id,startsAt,endsAt,reason:"Vehicle unavailable"},f.actors.administrator.member),/Reassign or release/);
 const row=(await f.db.query<{fleet_vehicle_id:string}>("select fleet_vehicle_id from operations_movements where id=$1",[f.movement])).rows[0];assert.equal(row.fleet_vehicle_id,vehicle.id);
 }finally{await f.db.close();}});
test("cargo allocations cannot exceed source totals; reconciliation requires reviewed clean evidence",async()=>{const f=await fixture();try{
 await f.db.query("update operations_jobs set cargo_items=$2 where id=$1",[f.job.id,[{name:"Drums",quantity:10,unit:"packages"}]]);
 const stop=(await f.db.query<{id:string}>("select id from operations_stops where movement_id=$1 and stop_type='delivery'",[f.movement])).rows[0].id;
 const input={action:"allocation",jobId:f.job.id,expectedVersion:await f.version(),movementId:f.movement,stopId:stop,cargoIndex:0,expected:8,reason:"Allocate eight drums"};await f.command(input);
 await assert.rejects(f.command({...input,expectedVersion:await f.version(),expected:11}),/exceed shipment/);
 await assert.rejects(f.db.query("update operations_jobs set cargo_items=$2 where id=$1",[f.job.id,[{name:"Drums",quantity:12,unit:"packages"}]]),/Remove planned allocations/);
 const allocation=(await f.db.query<{id:string}>("select id from operations_quantity_allocations")).rows[0].id;
 const reconciliation={action:"reconcile",jobId:f.job.id,expectedVersion:await f.version(),movementId:f.movement,allocationId:allocation,received:7,damaged:1,sourceDocumentId:f.document,reason:"One drum short; one received damaged"};
 await assert.rejects(f.command(reconciliation),/Dispatched or completed/);
 // Fixture moves to an executed state; no command bypass is exposed by the API.
 await f.db.query("update operations_movements set status='dispatched' where id=$1",[f.movement]);
 await f.db.query("update source_documents set scan_status='rejected',status='needs_review',verified_at=null,verified_by_membership_id=null where id=$1",[f.document]);
 await assert.rejects(f.command(reconciliation),/Clean reviewed/);
 await f.db.query("update source_documents set scan_status='clean',status='verified',verified_at=now(),verified_by_membership_id=$2 where id=$1",[f.document,f.actors.administrator.member]);
 await f.command(reconciliation);
 const q=(await f.db.query<{expected:string;received:string;damaged:string}>("select expected,received,damaged from operations_quantity_allocations")).rows[0];assert.equal(Number(q.expected)-Number(q.received),1);assert.equal(Number(q.damaged),1);
 }finally{await f.db.close();}});
test("cancellation requires impact confirmation and rejects in-flight execution",async()=>{const f=await fixture();try{
 const input={action:"cancel",jobId:f.job.id,expectedVersion:await f.version(),reason:"Customer cancelled before dispatch"};
 await assert.rejects(f.command(input),/Confirm cancellation impacts/);
 await f.db.query("update operations_movements set status='dispatched' where id=$1",[f.movement]);
 await assert.rejects(f.command({...input,impactConfirmed:true}),/Resolve execution/);
 await f.db.query("update operations_movements set status='planned' where id=$1",[f.movement]);
 await f.command({...input,impactConfirmed:true});
 assert.equal((await f.db.query<{status:string}>("select status from operations_jobs where id=$1",[f.job.id])).rows[0].status,"cancelled");
 assert.equal((await f.db.query<{status:string}>("select status from operations_movements where id=$1",[f.movement])).rows[0].status,"cancelled");
 }finally{await f.db.close();}});

test("accepted subcontractor appointments block silent cancellation and scope changes",async()=>{const f=await fixture();try{
 await f.approve();const offer=await f.offerCommand(f.actors.coordinator.member,f.queueInput);
 await f.db.query("update operations_outsourcing_offers set status='accepted',responded_at=now(),responded_name='Partner' where id=$1",[offer.id]);
 await assert.rejects(f.command({action:"cancel",jobId:f.job.id,expectedVersion:await f.version(),reason:"Customer cancellation",impactConfirmed:true}),/Resolve accepted subcontractor/);
 assert.equal((await f.db.query<{status:string}>("select status from operations_outsourcing_offers where id=$1",[offer.id])).rows[0].status,"accepted");
 }finally{await f.db.close();}});

test("assignment endpoints cannot bypass registered vehicle unavailability",async()=>{const f=await fixture();try{
 const vehicle=await f.command({action:"vehicle_register",reference:"DS-SAFE",reason:"Register fleet vehicle"},f.actors.administrator.member);
 const startsAt=new Date(Date.now()-60000).toISOString(),endsAt=new Date(Date.now()+3600000).toISOString();
 await f.command({action:"vehicle_unavailable",vehicleId:vehicle.id,startsAt,endsAt,reason:"Breakdown in depot"},f.actors.administrator.member);
 const user=crypto.randomUUID(),driver=crypto.randomUUID();
 await f.db.query("insert into auth.users(id,email) values($1,'planning-driver@example.test')",[user]);
 await f.db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'driver','Driver')",[driver,f.org,user]);
 const assignment={movementId:f.movement,expectedVersion:await f.version(),assigneeType:"driver",assigneeName:"Driver",driverMembershipId:driver,vehicleReference:"DS-SAFE",operationsContact:"Dispatch",expiresAt:endsAt};
 await assert.rejects(f.db.query("select issue_movement_access($1,$2,$3,$4)",[f.actors.coordinator.member,f.actors.coordinator.user,assignment,"c".repeat(64)]),/Registered vehicle unavailable/);
 assert.equal((await f.db.query<{n:number}>("select count(*)::int n from movement_access")).rows[0].n,0);
 }finally{await f.db.close();}});
