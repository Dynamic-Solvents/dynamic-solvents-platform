import test from "node:test";
import assert from "node:assert/strict";
import { offerFixture } from "./support/outsourcing-offer-fixture";
import type { DirectorReport } from "../lib/operations/director-report";
test("Director aggregates all scoped records, flags missing dates, and does not treat quarantined proof as verified",async()=>{
 const f=await offerFixture("20261018101741_workspace_director_reporting.sql");try{
 const read=async(actor=f.actors.director.member)=>(await f.db.query<{result:DirectorReport}>("select read_director_workspace($1) result",[actor])).rows[0].result;
 await assert.rejects(read(f.actors.coordinator.member),/Leadership access/);
 let report=await read();assert.equal(report.openJobs,1);assert.equal(report.missingCommitments,1);assert.equal(report.pendingDirectorDecisions,1);assert.equal((await read(f.actors.outsider.member).catch(()=>null)),null);
 await f.db.query("update operations_jobs set committed_delivery_at=now()-interval '1 day' where id=$1",[f.job.id]);
 await f.db.query("update operations_movements set status='completed' where id=$1",[f.movement]);
 report=await read();assert.equal(report.overdueCount,1);assert.equal(report.missingCommitments,0);assert.equal(report.evidenceGapCount,1);assert.equal(report.overdue[0].id,f.job.id);
 await f.db.query("update operations_movements set status='planned' where id=$1",[f.movement]);
 await f.approve();await f.offerCommand(f.actors.coordinator.member,f.queueInput);
 // Accepted offers are frozen commercial records; no client payment relationship exists.
 await f.db.query("update operations_outsourcing_offers set status='accepted' where organization_id=$1",[f.org]);
 report=await read();assert.deepEqual(report.partnerCommitments,[{currency:"ZAR",amountMinor:"480000"}]);
 const health=(await f.db.query<{result:{rows:{queue:string;stale:number;deadLetters:number}[]}}>("select workspace_delivery_health() result")).rows[0].result;assert.equal(health.rows.length,2);assert.ok(health.rows.every(row=>Object.keys(row).sort().join(",")==="deadLetters,queue,stale"));
 await f.db.exec("set role authenticated");await assert.rejects(read(),/permission denied/);await assert.rejects(f.db.query("select workspace_delivery_health()"),/permission denied/);
 }finally{await f.db.close();}
});
