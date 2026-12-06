import assert from "node:assert/strict";
import test from "node:test";
import { offerFixture } from "./support/outsourcing-offer-fixture";
const migration="20261017204112_workspace_notification_inbox.sql";
type Item={key:string;title:string;occurredAt:string;href:string;readAt:string|null};
type Inbox={items:Item[];unreadCount:number;hasMore:boolean;windowDays:number};
async function fixture(){
 const f=await offerFixture(migration);
 const read=async(user:string,kind="staff",org=f.org,client:string|null=null,before:Item|null=null,unread=false)=>(await f.db.query<{result:Inbox}>("select read_workspace_notifications($1,$2,$3,$4,$5,$6,$7) result",[user,kind,org,client,before?.occurredAt??null,before?.key??null,unread])).rows[0].result;
 const mark=async(user:string,key:string,kind="staff",client:string|null=null)=>(await f.db.query<{result:{key:string;readAt:string}}>("select mark_workspace_notification_read($1,$2,$3,$4,$5) result",[user,kind,f.org,client,key])).rows[0].result;
 return {...f,read,mark};
}
test("staff notifications follow current role and tenant without exposing audit metadata",async()=>{
 const f=await fixture();try{
  const director=await f.read(f.actors.director.user);assert.equal(director.items.length,1);assert.equal(director.items[0].title,"Outsourcing proposal submitted");assert.equal(director.items[0].href,"/operations/approvals");
  assert.equal((await f.read(f.actors.coordinator.user)).items.length,0);
  await f.approve();const coordinator=await f.read(f.actors.coordinator.user);assert.equal(coordinator.items.length,1);assert.equal(coordinator.items[0].title,"Director approved a proposal");
  assert.ok(!JSON.stringify(coordinator).includes("480000"));assert.ok(!JSON.stringify(coordinator).includes("token"));
  await assert.rejects(f.read(f.actors.outsider.user),/Workspace access/);
  await assert.rejects(f.mark(f.actors.coordinator.user,director.items[0].key),/unavailable/);
  await f.db.query("update organization_memberships set is_active=false where id=$1",[f.actors.director.member]);
  await assert.rejects(f.read(f.actors.director.user),/Workspace access/);
 }finally{await f.db.close();}
});
test("client company feeds share only published resources while each user's read state remains personal",async()=>{
 const f=await fixture();try{
  const client=crypto.randomUUID(),otherClient=crypto.randomUUID(),u1=crypto.randomUUID(),u2=crypto.randomUUID(),update=crypto.randomUUID();
  await f.db.query("insert into auth.users(id,email) values($1,'one@example.test'),($2,'two@example.test')",[u1,u2]);
  await f.db.query("insert into client_organizations(id,operator_organization_id,display_name) values($1,$2,'Client company'),($3,$2,'Other company')",[client,f.org,otherClient]);
  await f.db.query("insert into client_memberships(operator_organization_id,client_organization_id,user_id) values($1,$2,$3),($1,$2,$4)",[f.org,client,u1,u2]);
  await f.db.query("update operations_jobs set client_organization_id=$1 where id=$2",[client,f.job.id]);
  await f.db.query("insert into client_job_updates(id,operator_organization_id,client_organization_id,job_id,label,created_by) values($1,$2,$3,$4,'Confirmed collection',$5)",[update,f.org,client,f.job.id,f.actors.administrator.member]);
  const share=crypto.randomUUID();await f.db.query("insert into client_document_shares(id,operator_organization_id,client_organization_id,job_id,document_id,display_name,shared_by) values($1,$2,$3,$4,$5,'Shared delivery document',$6)",[share,f.org,client,f.job.id,f.document,f.actors.administrator.member]);
  const first=await f.read(u1,"client",f.org,client);assert.equal(first.items.length,2);assert.deepEqual(first,await f.read(u2,"client",f.org,client));
  const receipt=await f.mark(u1,first.items[0].key,"client",client);assert.deepEqual(await f.mark(u1,first.items[0].key,"client",client),receipt);
  assert.equal((await f.read(u1,"client",f.org,client)).unreadCount,1);assert.equal((await f.read(u2,"client",f.org,client)).unreadCount,2);
  await assert.rejects(f.read(u1,"client",f.org,otherClient),/Client access/);
  await assert.rejects(f.mark(u1,"staff:"+update,"client",client),/unavailable/);
  await f.db.query("update client_document_shares set revoked_at=now() where id=$1",[share]);
  assert.equal((await f.read(u1,"client",f.org,client)).items.length,1);
  await f.db.query("update operations_jobs set client_organization_id=$1 where id=$2",[otherClient,f.job.id]);
  assert.equal((await f.read(u1,"client",f.org,client)).items.length,0);
  await assert.rejects(f.mark(u1,"client-update:"+update,"client",client),/unavailable/);
  await f.db.query("update client_memberships set is_active=false,revoked_at=now() where user_id=$1",[u1]);
  await assert.rejects(f.read(u1,"client",f.org,client),/Client access/);
 }finally{await f.db.close();}
});
test("driver notifications require a current assignment to the user's own active driver account",async()=>{
 const f=await fixture();try{
  const user=crypto.randomUUID(),member=crypto.randomUUID(),unassigned=crypto.randomUUID(),otherMember=crypto.randomUUID();
  await f.db.query("insert into auth.users(id,email) values($1,'driver@example.test'),($2,'unassigned@example.test')",[user,unassigned]);
  await f.db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'driver','Assigned driver'),($4,$2,$5,'driver','Other driver')",[member,f.org,user,otherMember,unassigned]);
  const grant=(await f.db.query<{result:{id:string}}>("select issue_movement_access($1,$2,$3,$4) result",[f.actors.administrator.member,f.actors.administrator.user,{movementId:f.movement,expectedVersion:2,assigneeType:"driver",assigneeName:"Assigned driver",driverMembershipId:member,vehicleReference:"INBOX-1",instructions:"",operationsContact:"Operations",expiresAt:new Date(Date.now()+86400000).toISOString()},"e".repeat(64)])).rows[0].result;
  await f.db.query("select assign_external_membership($1,$2,$3,$4)",[f.actors.administrator.member,grant.id,member,crypto.randomUUID()]);
  assert.equal((await f.read(unassigned,"driver")).items.length,0);
  const inbox=await f.read(user,"driver");assert.equal(inbox.items.length,1);assert.equal(inbox.items[0].href,"/assignments");
  await assert.rejects(f.mark(unassigned,inbox.items[0].key,"driver"),/unavailable/);
  await assert.rejects(f.read(user,"staff"),/Workspace access/);
  await f.db.query("update movement_access set revoked_at=now(),session_hash=null where id=$1",[grant.id]);
  assert.equal((await f.read(user,"driver")).items.length,0);
  await assert.rejects(f.mark(user,inbox.items[0].key,"driver"),/unavailable/);
 }finally{await f.db.close();}
});
test("inbox pagination is stable at equal timestamps and read status does not acknowledge business events",async()=>{
 const f=await fixture();try{
  await f.db.query("insert into audit_events(organization_id,event_type,entity_type,entity_id,metadata) select $1,'outsourcing.partner_accepted','outsourcing_offer',gen_random_uuid(),'{\"secret\":\"internal cost\"}'::jsonb from generate_series(1,105)",[f.org]);
  const first=await f.read(f.actors.coordinator.user);assert.equal(first.items.length,100);assert.equal(first.unreadCount,105);assert.equal(first.hasMore,true);assert.equal(first.windowDays,90);
  const next=await f.read(f.actors.coordinator.user,"staff",f.org,null,first.items.at(-1)!);assert.equal(next.items.length,5);assert.equal(next.hasMore,false);
  assert.equal(new Set([...first.items,...next.items].map(i=>i.key)).size,105);
  const auditCount=(await f.db.query<{n:number}>("select count(*)::int n from audit_events")).rows[0].n;
  await f.mark(f.actors.coordinator.user,first.items[0].key);
  const unread=await f.read(f.actors.coordinator.user,"staff",f.org,null,null,true);assert.equal(unread.unreadCount,104);assert.ok(unread.items.every(i=>i.readAt===null));
  assert.equal((await f.db.query<{n:number}>("select count(*)::int n from audit_events")).rows[0].n,auditCount);
  await f.db.exec("set role authenticated");
  await assert.rejects(f.db.query("select * from private.workspace_notification_reads"),/permission denied/);
  await assert.rejects(f.read(f.actors.coordinator.user),/permission denied/);
  await f.db.exec("reset role");
 }finally{await f.db.close();}
});
