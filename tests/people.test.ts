import assert from "node:assert/strict";
import test from "node:test";
import { restorePeopleInvitation, peopleInvitationCommand, peopleQuery, invitationStatus, mergePeoplePages, type PeopleRow } from "../lib/profile/people";
test("directory filters reject forged views, company scopes, PostgREST controls and malformed cursors",()=>{
 for(const query of ["view=administrator", "company=someone-else", "q=foo),id.eq.other", "before=tomorrow|123", "q="+"x".repeat(101)]) assert.throws(()=>peopleQuery(new URLSearchParams(query)));
 assert.equal(peopleQuery(new URLSearchParams("view=clients&q=Smith%40example.com")).view,"clients");
});
test("invitation expiry does not override accepted or revoked records",()=>{
 assert.equal(invitationStatus("pending","2026-01-01T00:00:00Z",Date.parse("2026-10-18T00:00:00Z")),"expired");
 for(const status of ["accepted","revoked"])assert.equal(invitationStatus(status,"2026-01-01T00:00:00Z",Date.now()),status);
});
test("consolidated invitations page across sources with stable timestamp and ID cursor",()=>{
 const row=(id:string,createdAt:string):PeopleRow=>({id,name:"Person",email:"a@example.com",role:"client",company:"Client",status:"pending",createdAt,href:"/operations/tools"});
 const first=mergePeoplePages([[row("00000000-0000-4000-8000-000000000003","2026-10-18T10:00:00.123456+00:00"),row("00000000-0000-4000-8000-000000000001","2026-10-18T10:00:00.123456+00:00")],[row("00000000-0000-4000-8000-000000000002","2026-10-18T10:00:00.123456+00:00")]],2);
 assert.deepEqual(first.items.map(r=>r.id.slice(-1)),["3","2"]);
 assert.equal(first.next,"2026-10-18T10:00:00.123456+00:00|00000000-0000-4000-8000-000000000002");
 assert.equal(peopleQuery(new URLSearchParams({before:first.next!})).cursor?.at,"2026-10-18T10:00:00.123456+00:00");
});

test("five-role invitations use existing authorisation boundaries and stable retry identifiers",()=>{
 const id="00000000-0000-4000-8000-000000000001";
 const draft={email:" Person@Example.com ",name:"Internal Driver",role:"coordinator",companyId:"",companyName:""};
 for(const role of ["administrator","director","coordinator"]) {const command=peopleInvitationCommand({...draft,role},id);assert.equal(command.endpoint,"/api/staff/invitations");assert.equal(command.payload.requestId,id);assert.equal(command.payload.email,"person@example.com");}
 assert.equal(peopleInvitationCommand({...draft,role:"driver"},id).endpoint,"/api/operations/external-access");
 assert.throws(()=>peopleInvitationCommand({...draft,role:"partner"},id));
 assert.throws(()=>peopleInvitationCommand({...draft,role:"client"},id));
 const client=peopleInvitationCommand({...draft,role:"client",companyId:id},id);
 assert.equal(client.endpoint,"/api/operations/client/invitations");assert.equal(client.headers["idempotency-key"],id);assert.equal(client.payload.clientId,id);assert.equal(client.payload.role,"viewer");
 assert.deepEqual(peopleInvitationCommand({...draft,role:"client",companyId:id},id),client);
});

test("restoring an invitation retains exact payload and request ID, never silently starts a new request",()=>{
 const now=Date.parse("2026-10-18T12:00:00Z");
 const intent={id:"00000000-0000-4000-8000-000000000001",draft:{email:"client@example.com",name:"",role:"client",companyId:"00000000-0000-4000-8000-000000000002",companyName:"Company A"},createdAt:now-30000};
 const restored=restorePeopleInvitation(JSON.stringify(intent),now);
 assert.deepEqual(restored,{intent,expired:false});
 assert.deepEqual(peopleInvitationCommand(restored.intent.draft,restored.intent.id),peopleInvitationCommand(intent.draft,intent.id));
 assert.equal(restorePeopleInvitation(JSON.stringify(intent),now+24*60*60*1000).expired,true);
 assert.throws(()=>restorePeopleInvitation(JSON.stringify({...intent,draft:{...intent.draft,role:"partner"}}),now));
 assert.throws(()=>restorePeopleInvitation("{bad json",now));
});
