import assert from "node:assert/strict";
import test from "node:test";
import {offerFixture} from "./support/outsourcing-offer-fixture";
const migration="20261018060500_client_booking_conversation.sql";
async function fixture(){const f=await offerFixture(migration);const client=crypto.randomUUID(),other=crypto.randomUUID(),user=crypto.randomUUID(),colleague=crypto.randomUUID();
 await f.db.query("insert into client_organizations(id,operator_organization_id,display_name) values($1,$3,'Company'),($2,$3,'Other company')",[client,other,f.org]);
 for(const id of [user,colleague]){await f.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())",[id,id+"@example.test"]);await f.db.query("insert into client_memberships(operator_organization_id,client_organization_id,user_id) values($1,$2,$3)",[f.org,client,id]);}
 const booking=crypto.randomUUID();await f.db.query("insert into client_requests(id,operator_organization_id,client_organization_id,submitted_by,reference,details) values($1,$2,$3,$4,'BOOK-1','Collect the cargo at the depot')",[booking,f.org,client,user]);
 const send=async(who:string,staff:string|null,input:object,key=crypto.randomUUID(),scope=client)=>(await f.db.query<{result:{id:string;replayed:boolean}}>("select submit_client_booking_message($1,$2,$3,$4,$5,$6) result",[who,f.org,scope,staff,key,input])).rows[0].result;
 const read=async(who=user,staff:string|null=null,scope=client)=>(await f.db.query<{result:{version:number;informationRequested:boolean;messages:{id:string;body:string;author:string}[]}}>("select client_booking_conversation($1,$2,$3,$4,$5) result",[who,f.org,scope,booking,staff])).rows[0].result;
 return {...f,client,other,user,colleague,booking,send,read};}
test("clarification is company-scoped, exact-version, audited, and retry-safe",async()=>{const f=await fixture();try{
 const request={id:f.booking,expectedVersion:1,body:"Please confirm the pickup window and package count."};const key=crypto.randomUUID();
 const saved=await f.send(f.actors.coordinator.user,f.actors.coordinator.member,request,key);assert.deepEqual(await f.send(f.actors.coordinator.user,f.actors.coordinator.member,request,key),{...saved,replayed:true});
 const thread=await f.read(f.colleague);assert.equal(thread.version,2);assert.equal(thread.informationRequested,true);assert.equal(thread.messages[0].body,request.body);assert.deepEqual(Object.keys(thread.messages[0]).sort(),["author","body","createdAt","id"]);
 await assert.rejects(f.send(f.actors.coordinator.user,f.actors.coordinator.member,{...request,body:"Changed payload"},key),/different|changed|used|conflict/i);
 await assert.rejects(f.send(f.user,null,{id:f.booking,expectedVersion:1,body:"Stale client response"}),/Booking changed/);
 const reply={id:f.booking,expectedVersion:2,body:"Pickup 09:00 to 10:00; twelve packages."};await f.send(f.colleague,null,reply);
 const updated=await f.read();assert.equal(updated.version,3);assert.equal(updated.informationRequested,false);assert.equal(updated.messages.length,2);
 await assert.rejects(f.send(f.user,null,{...reply,expectedVersion:3}),/No outstanding/);
 assert.equal((await f.db.query<{n:number}>("select count(*)::int n from audit_events where event_type like 'client.booking_information_%'")).rows[0].n,2);
 }finally{await f.db.close();}});
test("outsiders, revoked clients, final bookings and direct roles cannot bypass conversation boundaries",async()=>{const f=await fixture();try{
 const input={id:f.booking,expectedVersion:1,body:"Please confirm the delivery location."};
 await assert.rejects(f.send(f.actors.director.user,f.actors.director.member,input),/review access/);
 await assert.rejects(f.read(f.actors.outsider.user,f.actors.outsider.member),/review access/);
 await assert.rejects(f.read(f.user,null,f.other),/Client access/);
 await f.send(f.actors.coordinator.user,f.actors.coordinator.member,input);
 await assert.rejects(f.db.query("update client_requests set status='accepted' where id=$1",[f.booking]),/information is still outstanding/);
 await f.db.query("update client_memberships set is_active=false,revoked_at=now() where user_id=$1",[f.user]);await assert.rejects(f.read(),/Client access/);
 await f.db.query("update client_requests set status='declined' where id=$1",[f.booking]);
 await assert.rejects(f.send(f.colleague,null,{...input,expectedVersion:3}),/Booking changed/);
 await f.db.exec("set role authenticated");await assert.rejects(f.db.query("select * from private.client_booking_messages"),/permission denied/);await assert.rejects(f.db.query("select client_booking_conversation($1,$2,$3,$4,null)",[f.user,f.org,f.client,f.booking]),/permission denied/);await f.db.exec("reset role");
 }finally{await f.db.close();}});
test("conversation history uses timestamp-and-ID cursors without losing simultaneous messages",async()=>{const f=await fixture();try{
 await f.db.query("insert into private.client_booking_messages(organization_id,booking_id,author_user_id,author_kind,body,created_at) select $1,$2,$3,'operations','Requested detail '||s::text,'2026-10-18T08:00:00.123456Z' from generate_series(1,55) s",[f.org,f.booking,f.actors.coordinator.user]);
 const first=(await f.db.query<{result:{messages:{id:string;createdAt:string}[];hasOlder:boolean}}>("select client_booking_conversation($1,$2,$3,$4) result",[f.user,f.org,f.client,f.booking])).rows[0].result;
 assert.equal(first.messages.length,50);assert.equal(first.hasOlder,true);const cursor=first.messages[0];assert.match(cursor.createdAt,/123456/);
 const last=(await f.db.query<{result:{messages:{id:string}[];hasOlder:boolean}}>("select client_booking_conversation($1,$2,$3,$4,null,$5,$6) result",[f.user,f.org,f.client,f.booking,cursor.createdAt,cursor.id])).rows[0].result;assert.equal(last.messages.length,5);assert.equal(last.hasOlder,false);assert.equal(new Set([...first.messages,...last.messages].map(m=>m.id)).size,55);
 }finally{await f.db.close();}});
