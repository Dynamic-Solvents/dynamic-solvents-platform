import assert from "node:assert/strict";
import test from "node:test";
import { actionBoardQuery } from "../lib/operations/action-board";
import { offerFixture } from "./support/outsourcing-offer-fixture";
const migration="20261018061142_operations_action_board.sql";
test("action board filters reject untrusted scopes and cursor structures while preserving microseconds",()=>{
 for(const params of ["view=client","owner=other","q=foo),other.eq.yes","before=notjson","before=%7B%7D"])assert.throws(()=>actionBoardQuery(new URLSearchParams(params)));
 const cursor={priority:2,at:"2026-10-18T10:00:00.123456+00:00",key:"job:00000000-0000-4000-8000-000000000001"};
 assert.deepEqual(actionBoardQuery(new URLSearchParams({before:JSON.stringify(cursor)})).cursor,cursor);
});
test("database action board is tenant scoped, role aware, and reports specific readiness gaps",async()=>{
 const f=await offerFixture(migration);try{
 const read=async(actor:string,view="needs_action",search="")=>(await f.db.query<{result:{items:Record<string,unknown>[];next:unknown}}>("select read_operations_action_board($1,$2,$3) result",[actor,view,search])).rows[0].result;
 const data=await read(f.actors.coordinator.member);
 assert.ok(data.items.some(row=>row.kind==="readiness"&&Array.isArray(row.missing)&&row.missing.includes("cargo_checked")));
 const proposal=data.items.find(row=>row.kind==="outsourcing");assert.equal(proposal?.action,"Await Director decision");assert.equal(proposal?.href,"/operations/outsourcing");
 const director=await read(f.actors.director.member);assert.equal(director.items.find(row=>row.kind==="outsourcing")?.action,"Decide exact outsourcing revision");
 assert.equal((await read(f.actors.outsider.member,"all")).items.length,0);
 await f.db.query("update organization_memberships set is_active=false where id=$1",[f.actors.coordinator.member]);await assert.rejects(read(f.actors.coordinator.member),/Current staff required/);
 await f.db.exec("set role authenticated");await assert.rejects(read(f.actors.director.member),/permission denied/);await f.db.exec("reset role");
 }finally{await f.db.close();}
});

test("action board retains older actionable history across union pages and filters before limits",async()=>{
 const f=await offerFixture(migration);try{
 const read=async(search="",cursor:{priority:number;at:string;key:string}|null=null)=>(await f.db.query<{result:{items:{key:string;title:string;priority:number;at:string}[];next:{priority:number;at:string;key:string}|null}}>("select read_operations_action_board($1,'all',$2,null,$3,$4,$5) result",[f.actors.coordinator.member,search,cursor?.priority??null,cursor?.at??null,cursor?.key??null])).rows[0].result;
 // Same timestamp forces key tie-breaks; the old source must survive 30 newer jobs/documents.
 for(let i=0;i<31;i++)await f.db.query(`insert into source_documents(organization_id,source,idempotency_key,size_bytes,original_filename,mime_type,storage_path,sha256_hex,created_at,updated_at)
 values($1,'manual',$2,100,$3,'application/pdf',$2,$4,'2020-01-01','2020-01-01')`,[f.org,crypto.randomUUID(),"Archive document "+i,"b".repeat(64)]);
 const seen=new Set<string>();let cursor:null|{priority:number;at:string;key:string}=null;let pages=0;
 do{const page=await read("",cursor);for(const row of page.items){assert.equal(seen.has(row.key),false);seen.add(row.key);}cursor=page.next;pages++;}while(cursor&&pages<10);
 assert.ok(pages>=2);assert.ok(seen.size>=34);assert.equal((await read("Archive document 30")).items.length,1);
 const first=await read();assert.ok(first.items.every((row,index)=>index===0||first.items[index-1].priority>=row.priority));
 }finally{await f.db.close();}
});
test("readiness context stops counting evidence after its clean linked provenance is withdrawn",async()=>{
 const f=await offerFixture(migration);try{
 const gaps=async()=>(await f.db.query<{missing:string[]}>("select private.action_board_missing_readiness(m,j) missing from operations_movements m join operations_jobs j on j.id=m.job_id where m.id=$1",[f.movement])).rows[0].missing;
 assert.deepEqual(await gaps(),["cargo_checked"]);
 await f.db.query("select record_operations_readiness($1,$2,'cargo_checked',$3,'Verified cargo instruction')",[f.actors.coordinator.member,f.movement,f.document]);
 assert.deepEqual(await gaps(),[]);
 await f.db.query("delete from operations_job_documents where organization_id=$1 and job_id=$2 and document_id=$3",[f.org,f.job.id,f.document]);
 assert.deepEqual(await gaps(),["cargo_checked"]);
 await f.db.query("update operations_jobs set service_type='containerised',direction='import',trade_process='import' where id=$1",[f.job.id]);
 await f.db.query("update operations_movements set service_type='containerised',direction='import',trade_process='import',handling_requirements=array['dangerous_goods'] where id=$1",[f.movement]);
 assert.deepEqual(await gaps(),["cargo_checked","carrier_release","customs_cleared","terminal_available","dangerous_goods_docs"]);
 }finally{await f.db.close();}
});

test("Today uses South African midnight and includes scheduled commitments rather than a UTC date",async()=>{
 const f=await offerFixture(migration);try{
 const midnight=(await f.db.query<{start:string}>("select (date_trunc('day',now() at time zone 'Africa/Johannesburg') at time zone 'Africa/Johannesburg')::text start")).rows[0].start;
 for(const [name,offset]of [["Today boundary",1],["Yesterday boundary",-1]] as const)await f.db.query(`insert into source_documents(organization_id,source,idempotency_key,size_bytes,original_filename,mime_type,storage_path,sha256_hex,updated_at)
 values($1,'manual',$2,100,$3,'application/pdf',$2,$4,$5::timestamptz+($6::integer*interval '1 minute'))`,[f.org,crypto.randomUUID(),name,"c".repeat(64),midnight,offset]);
 const read=async(search:string)=>(await f.db.query<{result:{items:unknown[]}}>("select read_operations_action_board($1,'today',$2) result",[f.actors.coordinator.member,search])).rows[0].result;
 assert.equal((await read("Today boundary")).items.length,1);assert.equal((await read("Yesterday boundary")).items.length,0);
 await f.db.query("update operations_jobs set committed_pickup_at=$1::timestamptz+interval '1 hour',committed_delivery_at=$1::timestamptz+interval '1 day' where id=$2",[midnight,f.job.id]);
 const scheduled=(await f.db.query<{result:{items:{kind:string}[]}}>("select read_operations_action_board($1,'today','Client') result",[f.actors.coordinator.member])).rows[0].result;
 assert.ok(scheduled.items.some(item=>item.kind==="schedule"));
 }finally{await f.db.close();}
});
