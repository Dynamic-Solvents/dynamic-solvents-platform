import test from "node:test";
import assert from "node:assert/strict";
import { parseInstructionPages } from "../lib/operations/intake-parser";
import { parseInstructionReview } from "../lib/operations/intake-input";
import { offerFixture } from "./support/outsourcing-offer-fixture";
test("work-order candidates retain ambiguity and never import rates or zero temperatures as instructions",()=>{
 const result=parseInstructionPages(["TRANSPORTATION WORK ORDER\nCPT8006642\nClient: Test client\nCargo: Food\nContainer: ABCD1234567\nTemperature: 0°C / 0°F\nOrigin: Durban\nDelivery: Johannesburg\nRate: R 5000"]);
 assert.equal(result.supported,true);assert.equal(result.sourceReference,"CPT8006642");assert.equal(result.fields.clientName,"Test client");assert.ok(result.issues.some(issue=>issue.includes("not equivalent")));assert.ok(result.issues.some(issue=>issue.includes("full address")));assert.equal(result.fields.rate,undefined);assert.equal(result.fields.setpointC,undefined);
 assert.deepEqual(parseInstructionPages(["Other layout\nClient: Untrusted"]).fields,{});
 assert.throws(()=>parseInstructionPages([42]));assert.throws(()=>parseInstructionReview({}));
});
test("intake is scanned, role scoped, reviewed and creates exactly one source-linked draft per original intent",async()=>{
 const f=await offerFixture("20261018061431_recoverable_workspace_commands.sql");try{
 const source=crypto.randomUUID();await f.db.query(`insert into source_documents(id,organization_id,source,idempotency_key,size_bytes,original_filename,mime_type,storage_bucket,storage_path,sha256_hex,status,scan_status) values($1::uuid,$2,'upload',$1::text,100,'instruction.pdf','application/pdf','shipment-documents',$1::text,$3,'received','quarantined')`,[source,f.org,"c".repeat(64)]);
 const queue=async(actor=f.actors.coordinator.member)=>(await f.db.query<{result:{id:string;replayed:boolean}}>("select queue_instruction_draft($1,$2) result",[actor,source])).rows[0].result;
 await assert.rejects(queue(f.actors.director.member),/preparation access/);const draft=await queue();assert.equal((await queue()).id,draft.id);
 const extraction=parseInstructionPages(["TRANSPORTATION WORK ORDER CPT8006642"]);
 await assert.rejects(f.db.query("select stage_instruction_draft($1,$2,$3)",[draft.id,"c".repeat(64),extraction]),/Clean fingerprint/);
 await f.db.query("update source_documents set scan_status='clean',status='needs_review',scanned_at=now() where id=$1",[source]);
 await f.db.query("select stage_instruction_draft($1,$2,$3)",[draft.id,"c".repeat(64),extraction]);
 const key=crypto.randomUUID(),input=parseInstructionReview({draftId:draft.id,expectedVersion:2,action:"accept",reason:"Verified source and identity",reviewConfirmed:true,jobInput:{clientName:"Test client",serviceType:"bulk",direction:"domestic",cargoSummary:"Ten boxes",primaryOwnerId:f.actors.coordinator.member,backupOwnerId:f.actors.administrator.member,handlingRequirements:[],stops:[{type:"pickup",name:"Origin",address:"Address one"},{type:"delivery",name:"Destination",address:"Address two"}]}});
 const review=async(payload=input,actor=f.actors.coordinator.member)=>(await f.db.query<{result:{id:string;jobId:string;replayed:boolean}}>("select review_instruction_draft($1,$2,$3) result",[actor,key,payload])).rows[0].result;
 await assert.rejects(review(input,f.actors.outsider.member),/Instruction unavailable/);
 const result=await review();assert.equal((await review()).replayed,true);assert.ok(result.jobId);
 await assert.rejects(review({...input,reason:"Different intent"}),/Submission input conflict/);
 assert.equal((await f.db.query<{n:number}>("select count(*)::int n from operations_job_documents where job_id=$1 and document_id=$2",[result.jobId,source])).rows[0].n,1);
 await f.db.exec("set role authenticated");await assert.rejects(queue(),/permission denied/);
 }finally{await f.db.close();}
});
