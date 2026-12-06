import assert from "node:assert/strict";
import test from "node:test";
import {offerFixture} from "./support/outsourcing-offer-fixture";
import {parseProgressPublication,publishedProgress} from "../lib/operations/client-conversation-progress";
import {parseBookingMessage} from "../lib/operations/client-conversation";
import {parseClientListQuery,clientListHref} from "../lib/operations/client-list-query";
const id="10000000-0000-4000-8000-000000000001";
test("published progress whitelists fields and validates quantities instead of leaking raw operational payloads",()=>{
 const snapshot={routeFrom:"Durban",routeTo:"Johannesburg",jobVersion:2,movements:[{id,label:"First load",status:"partially_completed",plannedQuantity:12,completedQuantity:6,unit:"pallets",privateRate:5000}],privateContact:"Hidden"};
 const safe=publishedProgress(snapshot)!;assert.equal("privateContact" in safe,false);assert.equal("privateRate" in safe.movements[0],false);assert.equal(safe.movements[0].completedQuantity,6);
 assert.equal(publishedProgress({...snapshot,movements:[{...snapshot.movements[0],completedQuantity:13}]}),null);
 const payload={id,expectedVersion:2,routeFrom:"Durban",routeTo:"Johannesburg",confirmed:true,movements:[{id,expectedVersion:3,label:"Load 1",plannedQuantity:12,completedQuantity:6,unit:"pallets"}]};
 assert.equal(parseProgressPublication(payload).movements.length,1);for(const v of [{...payload,confirmed:false},{...payload,movements:[payload.movements[0],payload.movements[0]]},{...payload,movements:[{...payload.movements[0],completedQuantity:-1}]}])assert.throws(()=>parseProgressPublication(v));
 assert.throws(()=>parseBookingMessage({id,expectedVersion:1,body:" "}));assert.equal(parseBookingMessage({id,expectedVersion:1,body:"  Please confirm  "}).body,"Please confirm");
 const query=parseClientListQuery(new URLSearchParams("status=active"));assert.equal(query.status,"active");assert.match(clientListHref("/client",query,2),/status=active/);assert.throws(()=>parseClientListQuery(new URLSearchParams("status=draft")));
});
test("structured client progress is explicit, version guarded, audience scoped and exactly once",async()=>{const f=await offerFixture("20261018060642_client_published_progress.sql");try{
 const client=crypto.randomUUID();await f.db.query("insert into client_organizations(id,operator_organization_id,display_name) values($1,$2,'Client')",[client,f.org]);await f.db.query("update operations_jobs set client_organization_id=$1 where id=$2",[client,f.job.id]);
 const job=(await f.db.query<{version:number}>("select version from operations_jobs where id=$1",[f.job.id])).rows[0];const movement=(await f.db.query<{version:number}>("select version from operations_movements where id=$1",[f.movement])).rows[0];
 const input={id:f.job.id,expectedVersion:job.version,routeFrom:"Durban",routeTo:"Johannesburg",confirmed:true,movements:[{id:f.movement,expectedVersion:movement.version,label:"Primary load",plannedQuantity:12,completedQuantity:6,unit:"pallets"}]};
 const command=async(actor:string,input:object,key=crypto.randomUUID())=>(await f.db.query<{result:object}>("select publish_client_progress($1,$2,$3) result",[actor,key,input])).rows[0].result;
 await assert.rejects(command(f.actors.director.member,input),/publication access/);await assert.rejects(command(f.actors.outsider.member,input),/published job/);await assert.rejects(command(f.actors.coordinator.member,{...input,expectedVersion:999}),/Job changed/);
 const key=crypto.randomUUID(),saved=await command(f.actors.coordinator.member,input,key);assert.deepEqual(await command(f.actors.coordinator.member,input,key),{...saved,replayed:true});
 const updates=await f.db.query<{progress_snapshot:unknown}>("select progress_snapshot from client_job_updates");assert.equal(updates.rows.length,1);assert.equal(publishedProgress(updates.rows[0].progress_snapshot)?.routeFrom,"Durban");
 await f.db.query("update operations_movements set version=version+1 where id=$1",[f.movement]);await assert.rejects(command(f.actors.coordinator.member,input),/Movement changed/);
 }finally{await f.db.close();}});
test("attachment recovery accepts only the original bounded file identity and content hash",async()=>{const {attachmentIntent,matchesAttachment}=await import("../lib/operations/client-conversation-upload");const candidate={key:id,version:2,sha:"c".repeat(64),name:"instructions.pdf",size:1024,mime:"application/pdf"};const intent=attachmentIntent(candidate)!;assert.equal(matchesAttachment(intent,{name:candidate.name,size:1024,type:candidate.mime},candidate.sha),true);assert.equal(matchesAttachment(intent,{name:candidate.name,size:1024,type:candidate.mime},"d".repeat(64)),false);assert.equal(matchesAttachment(intent,{name:"renamed.pdf",size:1024,type:candidate.mime},candidate.sha),false);assert.equal(attachmentIntent({...candidate,size:6*1024*1024}),null);assert.equal(attachmentIntent({...candidate,version:0}),null);});
