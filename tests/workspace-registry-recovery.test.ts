import test from 'node:test';
import assert from 'node:assert/strict';
import {offerFixture} from './support/outsourcing-offer-fixture';
test('Fleet, duty, absence and legacy acknowledgement receipts replay atomically and revalidate current authority',async()=>{
 const f=await offerFixture('20261018115425_recoverable_fleet_and_duty_commands.sql');try{
 const send=async(kind:string,input:object,key=crypto.randomUUID(),actor=f.actors.administrator.member)=>(await f.db.query<{result:{id:string;replayed:boolean}}>('select submit_workspace_registry($1,$2,$3,$4) result',[actor,key,kind,input])).rows[0].result;
 const fleet={reference:'LOCAL-1',trackerIdentifier:null},fleetKey=crypto.randomUUID();const vehicle=await send('fleet',fleet,fleetKey);assert.equal(vehicle.replayed,false);assert.deepEqual(await send('fleet',fleet,fleetKey),{...vehicle,replayed:true});
 assert.equal((await f.db.query<{count:number}>('select count(*)::int count from fleet_vehicles where organization_id=$1',[f.org])).rows[0].count,1);
 await assert.rejects(send('fleet',{...fleet,reference:'LOCAL-2'},fleetKey),/different|conflict/i);
 await assert.rejects(send('fleet',fleet,crypto.randomUUID(),f.actors.director.member),/Administrator required/);
 await f.db.query("update organization_memberships set role='coordinator' where id=$1",[f.actors.administrator.member]);await assert.rejects(send('fleet',fleet,fleetKey),/Administrator required/);
 await f.db.query("update organization_memberships set role='administrator' where id=$1",[f.actors.administrator.member]);
 const duty={action:'duty',memberId:f.actors.director.member,startsAt:new Date(Date.now()-3600000).toISOString(),endsAt:new Date(Date.now()+86400000).toISOString()},dutyKey=crypto.randomUUID();
 const absence={...duty,action:'absence',memberId:f.actors.coordinator.member},absenceKey=crypto.randomUUID();
 const absenceResult=await send('absence',absence,absenceKey);assert.equal((await send('absence',absence,absenceKey)).id,absenceResult.id);assert.equal((await f.db.query<{count:number}>('select count(*)::int count from phase4_staff_absences where organization_id=$1',[f.org])).rows[0].count,1);
 await assert.rejects(send('duty',{...duty,memberId:f.actors.outsider.member}),/active director required/);
 const shipment=crypto.randomUUID(),alert=crypto.randomUUID();await f.db.query("insert into shipments(id,organization_id,direction,reference_number,primary_owner_membership_id,backup_owner_membership_id) values($1,$2,'import','LEGACY-1',$3,$4)",[shipment,f.org,f.actors.coordinator.member,f.actors.administrator.member]);
 await f.db.query("insert into alerts(id,organization_id,shipment_id,severity,alert_type,title,acknowledgement_due_at,escalation_level,next_escalation_at) values($1,$2,$3,'critical','test','Local test',now()-interval '1 minute',1,now()-interval '1 minute')",[alert,f.org,shipment]);
 await f.db.query('select escalate_due_critical_alerts(20)');assert.equal((await f.db.query<{count:number}>('select count(*)::int count from phase4_escalation_issues where alert_id=$1 and escalation_level=2',[alert])).rows[0].count,1);assert.equal((await f.db.query<{count:number}>('select count(*)::int count from notification_outbox where alert_id=$1',[alert])).rows[0].count,0);
 const scheduled=await send('duty',duty,dutyKey);assert.equal((await send('duty',duty,dutyKey)).id,scheduled.id);assert.equal((await f.db.query<{count:number}>('select count(*)::int count from phase4_duty_roster where organization_id=$1',[f.org])).rows[0].count,1);
 await f.db.query("update alerts set escalation_level=1,next_escalation_at=now()-interval '1 minute' where id=$1",[alert]);await f.db.query('select escalate_due_critical_alerts(20)');assert.equal((await f.db.query<{count:number}>('select count(*)::int count from notification_outbox where alert_id=$1',[alert])).rows[0].count,1);
 const ackKey=crypto.randomUUID();assert.deepEqual(await send('acknowledge',{alertId:alert},ackKey,f.actors.coordinator.member),{id:alert,replayed:false});assert.deepEqual(await send('acknowledge',{alertId:alert},ackKey,f.actors.coordinator.member),{id:alert,replayed:true});
 await f.db.query('update shipments set primary_owner_membership_id=$1,backup_owner_membership_id=null where id=$2',[f.actors.administrator.member,shipment]);await assert.rejects(send('acknowledge',{alertId:alert},ackKey,f.actors.coordinator.member),/Current alert authority/);
 await assert.rejects(send('acknowledge',{alertId:alert},crypto.randomUUID(),f.actors.outsider.member),/Current alert authority/);
 await f.db.query('update organization_memberships set is_active=false where id=$1',[f.actors.administrator.member]);await assert.rejects(send('fleet',fleet,fleetKey),/staff|access/i);
 await f.db.exec('set role authenticated');await assert.rejects(send('fleet',fleet,fleetKey),/permission denied/);
 }finally{await f.db.close();}
});
