import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { offerFixture } from './support/outsourcing-offer-fixture';
test('an operational Driver assignment is immediately account-visible without granting a new membership',async()=>{
 const f=await offerFixture('20261017211900_workspace_update_email_delivery.sql');
 try{
  await f.db.exec(await readFile('supabase/migrations/20261018060755_workspace_identity_recovery.sql','utf8'));
  const user=crypto.randomUUID(),member=crypto.randomUUID();
  await f.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'driver@example.test',now())",[user]);
  await f.db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'driver','Driver')",[member,f.org,user]);
  const input={movementId:f.movement,expectedVersion:2,assigneeType:'driver',assigneeName:'Driver',driverMembershipId:member,vehicleReference:'TRUCK-1',instructions:'Collect cargo',operationsContact:'Office',expiresAt:new Date(Date.now()+3600000).toISOString()};
  const issued=(await f.db.query<{r:{id:string}}>('select issue_movement_access($1,$2,$3,$4) r',[f.actors.coordinator.member,f.actors.coordinator.user,input,'f'.repeat(64)])).rows[0].r;
  const listed=(await f.db.query<{r:{id:string}[]}>('select list_external_assignments($1) r',[user])).rows[0].r;
  assert.equal(listed.length,1);assert.equal(listed[0].id,issued.id);
  assert.equal((await f.db.query<{n:number}>("select count(*)::int n from private.workspace_email_delivery where kind='driver_assignment' and recipient_user=$1",[user])).rows[0].n,1);
  await assert.rejects(f.db.query('update movement_access set assignee_membership_id=$1 where id=$2',[f.actors.administrator.member,issued.id]),/must match/);
  assert.equal((await f.db.query<{n:number}>("select count(*)::int n from organization_memberships where user_id=$1",[user])).rows[0].n,1);
 }finally{await f.db.close();}
});
