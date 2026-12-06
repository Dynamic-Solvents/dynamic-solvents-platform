import test from 'node:test';
import assert from 'node:assert/strict';
import {offerFixture} from './support/outsourcing-offer-fixture';
import {directorReportRange,type DirectorTimeliness} from '../lib/operations/director-report';
test('Director date ranges reject normalization and use explicit exclusive SAST boundaries',()=>{
 assert.deepEqual(directorReportRange(undefined,undefined,new Date('2026-01-31T23:00:00Z')),{from:'2026-01-03',until:'2026-02-02'});
 for(const values of [['2026-02-30','2026-03-10'],['2026-01-02','2026-01-02'],['2024-01-01','2026-01-01']])assert.throws(()=>directorReportRange(values[0],values[1]));
});
test('Timeliness uses immutable pre-dispatch commitment and exact reviewed delivery evidence, preserves sibling independence and scope',async()=>{
 const f=await offerFixture('20261018115026_historical_director_timeliness.sql');try{
 const read=async(actor=f.actors.director.member,from='2026-01-01',until='2026-02-01')=>(await f.db.query<{result:DirectorTimeliness}>('select read_director_timeliness($1,$2,$3) result',[actor,from,until])).rows[0].result;
 await assert.rejects(read(f.actors.coordinator.member),/Leadership access/);await assert.rejects(read(f.actors.director.member,'2026-01-01','2028-01-01'),/366/);
 await f.db.query("update operations_jobs set committed_delivery_at='2026-01-20T10:00Z' where id=$1",[f.job.id]);
 const audit=async(type:string,entity:string,time:string,state:object)=>f.db.query("insert into audit_events(organization_id,event_type,entity_type,entity_id,occurred_at,after_state) values($1,$2,'operations_job',$3,$4,$5)",[f.org,type,entity,time,state]);
 await audit('operations.planning.commitments',f.job.id,'2026-01-01T00:00Z',{committed_delivery_at:'2026-01-20T10:00Z'});
 await audit('operations_movement.dispatch',f.movement,'2026-01-02T00:00Z',{});
 await f.db.query("update operations_movements set status='completed' where id=$1",[f.movement]);
 let result=await read();assert.equal(result.missingCompletionEvidence,1);assert.equal(result.onTime,0);
 const access=crypto.randomUUID(),report=crypto.randomUUID(),driver=crypto.randomUUID(),driverUser=crypto.randomUUID();
 await f.db.query("insert into auth.users(id,email) values($1,'driver-report@example.test')",[driverUser]);await f.db.query("insert into organization_memberships(id,organization_id,user_id,role,display_name) values($1,$2,$3,'driver','Driver')",[driver,f.org,driverUser]);
 await f.db.query("insert into movement_access(id,organization_id,movement_id,assignee_type,assignee_name,driver_membership_id,vehicle_reference,operations_contact,token_hash,expires_at) values($1,$2,$3,'driver','Test',$5,'TRUCK','Operations',$4,now()+interval '1 day')",[access,f.org,f.movement,'c'.repeat(64),driver]);
 await f.db.query("insert into driver_reports(id,organization_id,access_id,kind,observed_at,payload,payload_hash,proof_path,scan_status,review_status,reviewed_by,reviewed_at) values($1,$2,$3,'completion','2026-01-20T09:00Z','{}',$4,'proof.pdf','clean','verified',$5,now())",[report,f.org,access,'d'.repeat(64),f.actors.administrator.member]);
 await f.db.query("update operations_stops set progress_status='completed',progress_report_id=$1 where movement_id=$2 and stop_type='delivery'",[report,f.movement]);
 result=await read();assert.equal(result.onTime,1);assert.equal(result.late,0);assert.equal(result.cohortCount,1);
 // A later edit or later commitment must never improve a completed movement's result.
 await audit('operations.planning.commitments',f.job.id,'2026-01-25T00:00Z',{committed_delivery_at:'2026-01-30T10:00Z'});
 await f.db.query("update operations_jobs set committed_delivery_at='2026-01-30T10:00Z',updated_at=now() where id=$1",[f.job.id]);
 await f.db.query("update driver_reports set observed_at='2026-01-20T11:00Z' where id=$1",[report]);
 result=await read();assert.equal(result.late,1);assert.match(result.items[0].due_at,/2026-01-20/);
 await f.db.query("update driver_reports set review_status='pending' where id=$1",[report]);assert.equal((await read()).missingCompletionEvidence,1);
 await f.db.query("update driver_reports set review_status='verified' where id=$1",[report]);
 const sibling=crypto.randomUUID();await f.db.query("insert into operations_movements(id,organization_id,job_id,sequence_number,status,service_type,direction) select $1,organization_id,job_id,2,'planned',service_type,direction from operations_movements where id=$2",[sibling,f.movement]);
 result=await read();assert.equal(result.unfinished,1);assert.equal(result.late,0);
 await f.db.query("update operations_movements set status='cancelled' where id=$1",[sibling]);assert.equal((await read()).late,1);
 await assert.rejects(f.db.query("delete from audit_events where organization_id=$1 and event_type='operations.planning.commitments'",[f.org]),/append-only/);
 const legacy=(await f.db.query<{result:{id:string}}>("select create_operations_job($1,$2) result",[f.actors.coordinator.member,{clientName:"Legacy",serviceType:"bulk",direction:"domestic",cargoSummary:"Cargo",handlingRequirements:[],primaryOwnerId:f.actors.coordinator.member,backupOwnerId:f.actors.administrator.member,stops:[{type:"pickup",name:"Depot",address:"Depot"},{type:"delivery",name:"Destination",address:"Destination"}]}])).rows[0].result.id;
 await f.db.query("update operations_jobs set committed_delivery_at='2026-01-10T10:00Z' where id=$1",[legacy]);await f.db.query("update operations_movements set status='completed' where job_id=$1",[legacy]);
 result=await read();assert.equal(result.missingCommitmentHistory,1);assert.equal(result.late,1);
 assert.equal((await read(f.actors.administrator.member)).cohortCount,2);
 // Other organisation leadership sees no records, even with exact date knowledge.
 await f.db.query("update organization_memberships set role='director' where id=$1",[f.actors.outsider.member]);assert.equal((await read(f.actors.outsider.member)).cohortCount,0);
 assert.equal((await read(f.actors.director.member,'2026-01-30','2026-01-31')).cohortCount,0);
 assert.equal((await read(f.actors.director.member,'2026-01-01','2026-01-30')).cohortCount,2);
 assert.deepEqual(result.deadlineExposure,{status:'requires_verified_rate_and_time_rules',amount:null});
 await f.db.exec('set role authenticated');await assert.rejects(read(),/permission denied/);
 }finally{await f.db.close();}
});
