import test from 'node:test';
import assert from 'node:assert/strict';
import {offerFixture} from './support/outsourcing-offer-fixture';
test('Legacy management preserves receipts, current authority, later decisions and last administrator guard',async()=>{
 const f=await offerFixture('20261018120450_recoverable_legacy_access_commands.sql');try{
 const send=async(kind:string,input:object,key=crypto.randomUUID(),actor=f.actors.administrator.member)=>(await f.db.query<{result:{id:string;replayed:boolean;client?:{id:string;display_name:string};revoked?:boolean}}>('select submit_legacy_access($1,$2,$3,$4) result',[actor,key,kind,input])).rows[0].result;
 const create={action:'create',name:'Client local'},key=crypto.randomUUID(),client=await send('client.create',create,key);assert.equal(client.replayed,false);assert.equal((await send('client.create',create,key)).id,client.id);assert.equal((await f.db.query<{count:number}>('select count(*)::int count from client_organizations where operator_organization_id=$1',[f.org])).rows[0].count,1);
 await assert.rejects(send('client.create',{...create,name:'Other'},key),/different|conflict/i);await assert.rejects(send('client.create',create,crypto.randomUUID(),f.actors.director.member),/Administrator required/);
 await assert.rejects(send('staff.revoke',{action:'revoke',membershipId:f.actors.administrator.member}),/last administrator/);
 const roleKey=crypto.randomUUID(),roleInput={action:'role',membershipId:f.actors.coordinator.member,role:'director'};await send('staff.role',roleInput,roleKey);assert.equal((await send('staff.role',roleInput,roleKey)).replayed,true);
 await f.db.query("update organization_memberships set role='coordinator' where id=$1",[f.actors.coordinator.member]);await assert.rejects(send('staff.role',roleInput,roleKey),/Account changed/);assert.equal((await f.db.query<{role:string}>('select role::text role from organization_memberships where id=$1',[f.actors.coordinator.member])).rows[0].role,'coordinator');
 await assert.rejects(send('staff.role',{...roleInput,membershipId:f.actors.outsider.member}),/unavailable/);
 const revokeKey=crypto.randomUUID();await send('staff.revoke',{action:'revoke',membershipId:f.actors.director.member},revokeKey);assert.equal((await send('staff.revoke',{action:'revoke',membershipId:f.actors.director.member},revokeKey)).replayed,true);
 await f.db.query('update organization_memberships set is_active=true where id=$1',[f.actors.director.member]);await assert.rejects(send('staff.revoke',{action:'revoke',membershipId:f.actors.director.member},revokeKey),/Account changed/);
 const user=crypto.randomUUID(),driver=crypto.randomUUID();await f.db.query("insert into auth.users(id,email,email_confirmed_at) values($1,'local-driver@example.test',now())",[user]);await f.db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'driver','Driver')",[driver,f.org,user]);
 const access=(await f.db.query<{result:{id:string}}>('select issue_movement_access($1,$2,$3,$4) result',[f.actors.coordinator.member,f.actors.coordinator.user,{movementId:f.movement,expectedVersion:2,assigneeType:'driver',assigneeName:'Driver',driverMembershipId:driver,vehicleReference:'TRUCK',instructions:'Reviewed instructions',operationsContact:'Office',expiresAt:new Date(Date.now()+86400000).toISOString()},'e'.repeat(64)])).rows[0].result.id;
 const link={action:'link',accessId:access,membershipId:driver},linkKey=crypto.randomUUID();await send('external.link',link,linkKey);assert.equal((await send('external.link',link,linkKey)).replayed,true);
 const extRevoke={action:'revoke',membershipId:driver},extKey=crypto.randomUUID();await send('external.revoke',extRevoke,extKey);assert.equal((await send('external.revoke',extRevoke,extKey)).replayed,true);await assert.rejects(send('external.link',link,linkKey),/Assignment changed/);
 await f.db.query('update organization_memberships set is_active=true where id=$1',[driver]);await assert.rejects(send('external.revoke',extRevoke,extKey),/Account changed/);
 await f.db.query('update organization_memberships set is_active=false where id=$1',[f.actors.administrator.member]);await assert.rejects(send('client.create',create,key),/staff|access/i);
 await f.db.exec('set role authenticated');await assert.rejects(send('client.create',create,key),/permission denied/);
 }finally{await f.db.close();}
});
test('Client revocation receipts also supersede in-flight generation and pending delivery without reinstating later access',async()=>{
 const f=await offerFixture('20261018120450_recoverable_legacy_access_commands.sql');try{
 const user=crypto.randomUUID(),client=crypto.randomUUID(),member=crypto.randomUUID(),generationKey=crypto.randomUUID();
 await f.db.query("insert into auth.users(id,email) values($1,'client-revoke@example.test')",[user]);await f.db.query("insert into client_organizations(id,operator_organization_id,display_name) values($1,$2,'Client')",[client,f.org]);await f.db.query('insert into client_memberships(id,operator_organization_id,client_organization_id,user_id) values($1,$2,$3,$4)',[member,f.org,client,user]);
 let reservation=(await f.db.query<{result:{lease:string}}>("select reserve_client_invitation_generation($1,$2,$3,'client-revoke@example.test','viewer') result",[f.actors.administrator.member,generationKey,client])).rows[0].result;
 await f.db.query("select finalize_client_invitation_generation($1,$2,$3,'client-revoke@example.test','viewer',$4,false,'token','invite',$5)",[f.actors.administrator.member,generationKey,client,user,reservation.lease]);
 const inFlightKey=crypto.randomUUID();reservation=(await f.db.query<{result:{lease:string}}>("select reserve_client_invitation_generation($1,$2,$3,'client-revoke@example.test','viewer') result",[f.actors.administrator.member,inFlightKey,client])).rows[0].result;
 const key=crypto.randomUUID(),input={action:'revoke_member',membershipId:member};const send=async()=>(await f.db.query<{result:{id:string;revoked:boolean;replayed:boolean}}>("select submit_legacy_access($1,$2,'client.revoke',$3) result",[f.actors.administrator.member,key,input])).rows[0].result;
 assert.deepEqual(await send(),{id:member,revoked:true,replayed:false});assert.deepEqual(await send(),{id:member,revoked:true,replayed:true});
 assert.equal((await f.db.query<{status:string}>("select delivery_status status from client_invitation_delivery where organization_id=$1 and submission_id=$2",[f.org,generationKey])).rows[0].status,'superseded');
 assert.equal((await f.db.query<{count:number}>("select count(*)::int count from client_invitations where client_organization_id=$1 and status='pending'",[client])).rows[0].count,0);
 await assert.rejects(f.db.query("select finalize_client_invitation_generation($1,$2,$3,'client-revoke@example.test','viewer',$4,false,'token','invite',$5)",[f.actors.administrator.member,inFlightKey,client,user,reservation.lease]),/lease expired/);
 await f.db.query('update client_memberships set is_active=true,revoked_at=null where id=$1',[member]);await assert.rejects(send(),/Client access changed/);assert.equal((await f.db.query<{active:boolean}>('select is_active active from client_memberships where id=$1',[member])).rows[0].active,true);
 }finally{await f.db.close();}
});
