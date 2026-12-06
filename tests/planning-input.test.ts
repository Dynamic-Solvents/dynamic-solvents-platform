import test from "node:test";
import assert from "node:assert/strict";
import { parsePlanningCommand } from "../lib/operations/planning-input";
const jobId=crypto.randomUUID(),movementId=crypto.randomUUID(),reason="Reviewed dispatch plan",expectedVersion=3;
test("planning input validates human decisions, explicit reefer parameters and complete timezones",()=>{
 assert.throws(()=>parsePlanningCommand({action:"cancel",jobId,expectedVersion,reason}),/Review and confirm/);
 assert.equal(parsePlanningCommand({action:"cancel",jobId,expectedVersion,reason,impactConfirmed:true}).action,"cancel");
 assert.throws(()=>parsePlanningCommand({action:"commitments",jobId,expectedVersion,reason,committedPickupAt:"2026-11-01T10:00",committedDeliveryAt:null}),/timezone/);
 assert.throws(()=>parsePlanningCommand({action:"commitments",jobId,expectedVersion,reason,committedPickupAt:"2026-11-01T10:00Z",committedDeliveryAt:"2026-10-01T10:00Z"}),/precede/);
 assert.throws(()=>parsePlanningCommand({action:"handling",jobId,movementId,expectedVersion,reason,reeferEnabled:true}),/explicit Celsius/);
 assert.equal(parsePlanningCommand({action:"handling",jobId,movementId,expectedVersion,reason,reeferEnabled:true,setpointC:-18,toleranceC:2,checkIntervalMinutes:60,instructions:"Use shipper specification"}).action,"handling");
 assert.throws(()=>parsePlanningCommand({action:"allocation",jobId,movementId,expectedVersion,reason,stopId:crypto.randomUUID(),cargoIndex:0,expected:1.0001}),/three decimal/);
});
test("untracked registry is allowed and fleet windows are bounded",()=>{
 const vehicle=parsePlanningCommand({action:"vehicle_register",reason,reference:"DS 01"});assert.equal("trackerIdentifier" in vehicle?vehicle.trackerIdentifier:"wrong",null);
 assert.throws(()=>parsePlanningCommand({action:"vehicle_unavailable",reason,vehicleId:crypto.randomUUID(),startsAt:"2026-11-01T12:00Z",endsAt:"2026-11-01T10:00Z"}),/end after/);
 assert.throws(()=>parsePlanningCommand({action:"handover",jobId,expectedVersion,reason,primaryOwnerId:jobId,backupOwnerId:jobId}),/must differ/);
});
