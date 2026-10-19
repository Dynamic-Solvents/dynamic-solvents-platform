import test from "node:test";
import assert from "node:assert/strict";
import { offerFixture } from "./support/outsourcing-offer-fixture";
import { sourceReviewInput } from "../lib/operations/source-review-input";
import { fileSubmission } from "../lib/operations/file-submission";
const migration="20261018115041_remaining_source_document_recovery.sql";
test("source reference creation and fact recording replay once without duplicate rows; revoked actors cannot replay",async()=>{
 const f=await offerFixture(migration);try{
 await f.db.query("update operations_movements set container_reference='ABCD1234567' where id=$1",[f.movement]);
 const command=async(input:unknown,key=crypto.randomUUID(),actor=f.actors.coordinator.member)=>(await f.db.query<{result:{id:string;replayed:boolean}}>("select submit_source_review($1,$2,$3) result",[actor,key,sourceReviewInput(input)])).rows[0].result;
 const input={action:"add_ref",jobId:f.job.id,container:"ABCD1234567",terminal:"PIER1",visit:"V-1"},key=crypto.randomUUID();const first=await command(input,key);assert.equal((await command(input,key)).id,first.id);assert.equal((await command(input,key)).replayed,true);
 await assert.rejects(command({...input,visit:"Other visit"},key),/Submission input conflict/);
 const report=(await f.db.query<{id:string}>("select create_source_report($1,$2,$3,'Synthetic unsupported report') id",[f.actors.coordinator.member,"c".repeat(64),`${f.org}/${"c".repeat(64)}.pdf`])).rows[0].id;
 await f.db.query("update source_report_imports set scan_status='clean',status='invalid' where id=$1",[report]);
 const fact={action:"verify_fact",reportId:report,movementId:f.movement,code:"deadline",evidence:"Reviewed printed deadline on source",container:"ABCD1234567",terminal:"PIER1",visit:"V-1",deadlineDate:"2026-10-30",timezone:"Africa/Johannesburg",timeRule:"date_only"},factKey=crypto.randomUUID();
 const recorded=await command(fact,factKey);assert.equal((await command(fact,factKey)).id,recorded.id);assert.equal((await f.db.query<{n:number}>("select count(*)::int n from source_verified_facts where report_id=$1",[report])).rows[0].n,1);
 await assert.rejects(command({action:"revoke_fact",factId:recorded.id,reason:"Source corrected"}),/Manager required/);
 await command({action:"revoke_fact",factId:recorded.id,reason:"Source corrected"},crypto.randomUUID(),f.actors.administrator.member);
 await f.db.query("update organization_memberships set is_active=false where id=$1",[f.actors.coordinator.member]);await assert.rejects(command(input,key),/Staff access/);
 }finally{await f.db.close();}
});
test("document upload and verification atomically link once, respect scan quarantine and reject cross-tenant access",async()=>{
 const f=await offerFixture(migration);try{
 const input={action:"upload",jobId:f.job.id,sha:"e".repeat(64),size:100,mime:"application/pdf",name:"instruction.pdf"},key=crypto.randomUUID();
 const command=async(payload:object=input,id=key,actor=f.actors.coordinator.member)=>(await f.db.query<{result:{id:string;replayed:boolean}}>("select submit_operations_document($1,$2,$3) result",[actor,id,payload])).rows[0].result;
 const created=await command();assert.equal((await command()).id,created.id);assert.equal((await command()).replayed,true);
 assert.equal((await f.db.query<{n:number}>("select count(*)::int n from operations_job_documents where job_id=$1 and document_id=$2",[f.job.id,created.id])).rows[0].n,1);
 await command(input,crypto.randomUUID());assert.equal((await f.db.query<{n:number}>("select count(*)::int n from audit_events where event_type='operations_document.linked' and entity_id=$1",[created.id])).rows[0].n,1);
 const verify={action:"verify",documentId:created.id},verifyKey=crypto.randomUUID();await assert.rejects(command(verify,verifyKey),/Clean document/);
 await f.db.query("update source_documents set scan_status='clean',status='needs_review',scanned_at=now() where id=$1",[created.id]);await command(verify,verifyKey);assert.equal((await command(verify,verifyKey)).replayed,true);
 assert.equal((await f.db.query<{n:number}>("select count(*)::int n from audit_events where event_type='operations_document.verified' and entity_id=$1",[created.id])).rows[0].n,1);
 await assert.rejects(command(verify,crypto.randomUUID(),f.actors.outsider.member),/Clean document/);
 await f.db.exec("set role authenticated");await assert.rejects(command(),/permission denied/);
 }finally{await f.db.close();}
});
test("file retry requires the same bytes, metadata and shipment; JSON review input is bounded",()=>{
 const next={jobId:crypto.randomUUID(),sha:"a".repeat(64),name:"source.pdf",size:100,mime:"application/pdf"};const intent=fileSubmission(null,next,1000);assert.equal(fileSubmission(JSON.stringify(intent),next,2000).key,intent.key);
 assert.throws(()=>fileSubmission(JSON.stringify(intent),{...next,sha:"b".repeat(64)},2000));assert.throws(()=>fileSubmission(JSON.stringify(intent),{...next,jobId:crypto.randomUUID()},2000));assert.throws(()=>fileSubmission(JSON.stringify(intent),next,86401001));
 assert.throws(()=>sourceReviewInput({action:"review",rowId:"forged",note:"No"}));assert.throws(()=>sourceReviewInput({action:"add_ref",jobId:next.jobId,container:"a".repeat(100)}));
});
