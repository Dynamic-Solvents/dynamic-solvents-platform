import assert from "node:assert/strict";
import test from "node:test";
import {offerFixture} from "./support/outsourcing-offer-fixture";
test("booking instructions remain scoped and quarantined; retry does not duplicate; only reviewed clean files reach clients",async()=>{
 const f=await offerFixture("20261018061025_client_booking_attachments.sql");try{
 const client=crypto.randomUUID(),user=crypto.randomUUID(),booking=crypto.randomUUID();await f.db.query("insert into client_organizations(id,operator_organization_id,display_name) values($1,$2,'Client')",[client,f.org]);
 await f.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'client@example.test',now())",[user]);await f.db.query("insert into client_memberships(operator_organization_id,client_organization_id,user_id) values($1,$2,$3)",[f.org,client,user]);
 await f.db.query("insert into client_requests(id,operator_organization_id,client_organization_id,submitted_by,reference,details,information_requested) values($1,$2,$3,$4,'ATTACH-1','Collect six packages at the depot',true)",[booking,f.org,client,user]);
 const payload={id:booking,expectedVersion:1,sha:"c".repeat(64),name:"instructions.pdf",mime:"application/pdf",size:1024};const key=crypto.randomUUID();
 const attach=async(input:object,key=crypto.randomUUID())=>(await f.db.query<{result:{id:string;replayed:boolean}}>("select attach_client_booking_document($1,$2,$3,$4,$5) result",[user,f.org,client,key,input])).rows[0].result;
 const saved=await attach(payload,key);assert.deepEqual(await attach(payload,key),{...saved,replayed:true});const natural=await attach(payload);assert.equal(natural.id,saved.id);
 const source=(await f.db.query<{id:string;scan_status:string;status:string;storage_path:string}>("select * from source_documents where idempotency_key=$1",[`operations:booking:${booking}:${payload.sha}`])).rows[0];assert.equal(source.scan_status,"quarantined");assert.equal(source.status,"received");assert.equal(source.storage_path,`${f.org}/bookings/${booking}/${payload.sha}`);
 const file=async(staff:string|null=null,actor=user,scope=client)=>(await f.db.query<{result:object}>("select client_booking_attachment_file($1,$2,$3,$4,$5,false) result",[actor,f.org,scope,staff,saved.id])).rows[0].result;
 await assert.rejects(file(),/Clean verified/);await assert.rejects(file(f.actors.coordinator.member,f.actors.coordinator.user),/Clean verified/);
 await f.db.query("select record_operations_document_scan($1,$2,true,'isolated-test')",[source.id,payload.sha]);
 await assert.rejects(file(),/Clean verified/);assert.equal("path" in await file(f.actors.coordinator.member,f.actors.coordinator.user),true);
 await assert.rejects(file(f.actors.director.member,f.actors.director.user),/review access/);
 await f.db.query("select client_booking_attachment_file($1,$2,null,$3,$4,true)",[f.actors.coordinator.user,f.org,f.actors.coordinator.member,saved.id]);assert.equal("path" in await file(),true);
 const conversation=(await f.db.query<{result:{attachments:object[]}}>("select client_booking_conversation($1,$2,$3,$4) result",[user,f.org,client,booking])).rows[0].result;assert.equal(conversation.attachments.length,1);assert.equal("storage_path" in conversation.attachments[0],false);
 const rejected=await attach({...payload,expectedVersion:2,sha:"d".repeat(64),name:"rejected.pdf"});const rejectedSource=(await f.db.query<{id:string}>("select document_id id from private.client_booking_attachments where id=$1",[rejected.id])).rows[0];
 await assert.rejects(f.db.query("select record_operations_document_scan($1,$2,false,'isolated-test')",[rejectedSource.id,"e".repeat(64)]),/Scan target changed/);
 await f.db.query("select record_operations_document_scan($1,$2,false,'isolated-test')",[rejectedSource.id,"d".repeat(64)]);assert.equal((await f.db.query<{scan_status:string}>("select scan_status from source_documents where id=$1",[rejectedSource.id])).rows[0].scan_status,"rejected");
 await assert.rejects(f.db.query("select client_booking_attachment_file($1,$2,null,$3,$4,true)",[f.actors.coordinator.user,f.org,f.actors.coordinator.member,rejected.id]),/Clean document/);
 await f.db.query("update client_memberships set is_active=false,revoked_at=now() where user_id=$1",[user]);await assert.rejects(file(),/Client access/);
 await f.db.exec("set role authenticated");await assert.rejects(f.db.query("select * from private.client_booking_attachments"),/permission denied/);await f.db.exec("reset role");
 }finally{await f.db.close();}
});
