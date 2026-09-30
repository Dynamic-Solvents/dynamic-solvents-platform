import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("driver SQL enforces scope, one-time links, replay, review, and reassignment", async () => {
  const db=new PGlite();
  try {
    // Minimal Supabase platform and prior-schema collaborators; the Phase 1/2
    // SQL itself is executed unchanged. This is not a hosted Storage/Auth test.
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema private; create schema storage;
      create type public.portal_role as enum('administrator','director_manager','portal_admin','operations_controller','coordinator','staff','driver');
      create table public.organizations(id uuid primary key);
      create table public.organization_memberships(id uuid primary key,organization_id uuid,user_id uuid,is_active boolean,role public.portal_role,display_name text,unique(organization_id,id));
      create table public.shipments(id uuid primary key,organization_id uuid,unique(organization_id,id));
      create table public.audit_events(id bigint generated always as identity,organization_id uuid,actor_user_id uuid,actor_membership_id uuid,event_type text,entity_type text,entity_id uuid,metadata jsonb,before_state jsonb,after_state jsonb);
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create function private.touch_updated_at() returns trigger language plpgsql as $$begin new.updated_at=now(); return new; end;$$;
      create function private.has_org_role(uuid,public.portal_role[]) returns boolean language sql as $$select false$$;
    `);
    for(const file of ["202609220001_operations_phase_one.sql","20260922122653_driver_execution.sql"]) await db.exec(await readFile(new URL(`../supabase/migrations/${file}`,import.meta.url),"utf8"));
    // Supabase's service role owns broad data access; API roles do not.
    await db.exec("grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role; set role service_role");
    const org=crypto.randomUUID(), otherOrg=crypto.randomUUID(), actor=crypto.randomUUID(), user=crypto.randomUUID(), backup=crypto.randomUUID();
    await db.query("insert into organizations values($1),($2)",[org,otherOrg]);
    await db.query("insert into organization_memberships values($1,$2,$3,true,'administrator','Test Admin'),($4,$2,$5,true,'staff','Backup')",[actor,org,user,backup,crypto.randomUUID()]);
    const input={clientName:"Synthetic Client",serviceType:"bulk",direction:"domestic",cargoSummary:"Test cargo",handlingRequirements:[],primaryOwnerId:actor,backupOwnerId:backup,stops:[{type:"pickup",name:"Depot",address:"Test address"},{type:"delivery",name:"Customer",address:"Test address"}]};
    const result=await db.query<{job:{id:string}}>("select create_operations_job($1,$2) as job",[actor,input]);
    const job=result.rows[0].job;
    const movement=(await db.query<{id:string}>("select id from operations_movements where job_id=$1",[job.id])).rows[0].id;
    await db.query("select command_operations_job($1,$2,1,'accept')",[actor,job.id]);
    await assert.rejects(db.query("update operations_jobs set status='closed',closure_evidence_reference='unverified text' where id=$1",[job.id]),/Reviewed completion proof/);
    await assert.rejects(db.query("update operations_jobs set status='completed' where id=$1",[job.id]),/Reviewed completion proof/);
    await assert.rejects(db.query("update operations_jobs set status='dispatched' where id=$1",[job.id]),/Current assignment/);
    const otherActor=crypto.randomUUID(),otherUser=crypto.randomUUID();
    await db.query("insert into organization_memberships values($1,$2,$3,true,'administrator','Other staff')",[otherActor,otherOrg,otherUser]);
    await assert.rejects(db.query("select issue_movement_access($1,$2,$3,$4)",[otherActor,otherUser,{movementId:movement},"f".repeat(64)]),/Movement unavailable/);
    let version=2;
    const issue=async (token:string,overrides:Record<string,unknown>={}) => {
      const a={movementId:movement,expectedVersion:version,assigneeType:"subcontractor",assigneeName:"Test Haulier",vehicleReference:"TEST",operationsContact:"Call dispatch",expiresAt:new Date(Date.now()+3600000).toISOString(),...overrides};
      const r=await db.query<{g:{id:string}}>("select issue_movement_access($1,$2,$3,$4) g",[actor,user,a,token]); version++; return r.rows[0].g.id;
    };
    const token="a".repeat(64), session="b".repeat(64), grant=await issue(token);
    await assert.rejects(db.query("select issue_movement_access($1,$2,$3,$4)",[actor,crypto.randomUUID(),{},"f".repeat(64)]),/Staff access required/);
    await db.query("select redeem_movement_access($1,$2)",[token,session]);
    await assert.rejects(db.query("select redeem_movement_access($1,$2)",[token,"c".repeat(64)]),/Task access unavailable/);
    const task=(await db.query<{t:Record<string,unknown>}>("select read_driver_task($1) t",[session])).rows[0].t;
    assert.equal(task.grantId,grant); assert.ok(!("cargo_summary" in task)); assert.ok(!("primary_owner_membership_id" in task)); assert.ok(!("token_hash" in task));
    const report={id:crypto.randomUUID(),grantId:grant,kind:"problem",occurredAt:new Date().toISOString(),note:"Delay"};
    const submit=(r:object,hash="d".repeat(64),path:string|null=null,sha:string|null=null)=>db.query("select submit_driver_report($1,$2,$3,$4,$5)",[session,r,hash,path,sha]);
    await submit(report); await submit(report);
    assert.equal((await db.query<{n:number}>("select count(*)::int n from driver_reports")).rows[0].n,1);
    await assert.rejects(submit(report,"e".repeat(64)),/Submission conflict/);
    await assert.rejects(submit({...report,id:crypto.randomUUID(),grantId:crypto.randomUUID()}),/Assignment changed/);
    await assert.rejects(submit({...report,id:crypto.randomUUID(),kind:"arrived",stopId:crypto.randomUUID()}),/Stop not assigned/);
    const proof={...report,id:crypto.randomUUID(),kind:"completion"},sha="e".repeat(64);
    await submit(proof,"f".repeat(64),`${grant}/${proof.id}/${sha}`,sha);
    assert.equal((await db.query<{status:string}>("select status from operations_jobs where id=$1",[job.id])).rows[0].status,"accepted");
    await assert.rejects(db.query("select review_driver_report($1,$2,$3,'verified','Proof checked')",[actor,user,proof.id]),/scanning first/);
    await db.query("select record_driver_scan($1,$2,true,'Test scanner attestation')",[proof.id,sha]);
    await db.query("update operations_jobs set service_type='reefer' where id=$1",[job.id]);
    await assert.rejects(db.query("select review_driver_report($1,$2,$3,'verified','Proof checked')",[actor,user,proof.id]),/Verified reefer check/);
    const reefer={...report,id:crypto.randomUUID(),kind:"reefer_check",temperature:0,unit:"C"};
    await submit(reefer,"1".repeat(64));
    await db.query("select review_driver_report($1,$2,$3,'verified','Reading checked')",[actor,user,reefer.id]);
    await db.query("select review_driver_report($1,$2,$3,'verified','Proof checked')",[actor,user,proof.id]);
    await assert.rejects(db.query("select review_driver_report($1,$2,$3,'verified','Wrong company')",[otherActor,otherUser,proof.id]),/Report unavailable/);
    await assert.rejects(db.query("select review_driver_report($1,$2,$3,'verified','Again')",[actor,user,proof.id]),/Already reviewed/);
    await issue("c".repeat(64));
    await assert.rejects(submit(report),/Task access unavailable/);
    await assert.rejects(db.query("select read_driver_task($1)",[session]),/Task access unavailable/);
    await db.query("update movement_access set expires_at=now()-interval '1 second',created_at=now()-interval '1 hour' where token_hash=$1",["c".repeat(64)]);
    await assert.rejects(db.query("select redeem_movement_access($1,$2)",["c".repeat(64),"d".repeat(64)]),/Task access unavailable/);
    const driver=crypto.randomUUID();
    await db.query("insert into organization_memberships values($1,$2,$3,true,'driver','Test Driver')",[driver,org,crypto.randomUUID()]);
    await issue("2".repeat(64),{assigneeType:"driver",driverMembershipId:driver});
    await db.query("select redeem_movement_access($1,$2)",["2".repeat(64),"3".repeat(64)]);
    const another=(await db.query<{j:{id:string}}>("select create_operations_job($1,$2) j",[actor,input])).rows[0].j;
    await db.query("select command_operations_job($1,$2,1,'accept')",[actor,another.id]);
    const anotherMovement=(await db.query<{id:string}>("select id from operations_movements where job_id=$1",[another.id])).rows[0].id;
    await assert.rejects(db.query("select issue_movement_access($1,$2,$3,$4)",[actor,user,{movementId:anotherMovement,expectedVersion:2,assigneeType:"subcontractor",assigneeName:"Other",vehicleReference:"test",operationsContact:"Dispatch",expiresAt:new Date(Date.now()+3600000).toISOString()},"4".repeat(64)]),/already assigned/);
    await db.query("select set_driver_absence($1,$2,$3,now()-interval '1 minute',now()+interval '1 day')",[actor,user,driver]);
    await assert.rejects(db.query("select read_driver_task($1)",["3".repeat(64)]),/Task access unavailable/);
    await assert.rejects(issue("5".repeat(64),{assigneeType:"driver",driverMembershipId:driver}),/Driver unavailable/);
    const absence=(await db.query<{id:string}>("select id from driver_absences where driver_membership_id=$1",[driver])).rows[0].id;
    await db.query("select cancel_driver_absence($1,$2,$3)",[actor,user,absence]);
    await db.query("select read_driver_task($1)",["3".repeat(64)]);
    await db.query("update organization_memberships set is_active=false where id=$1",[driver]);
    await assert.rejects(db.query("select read_driver_task($1)",["3".repeat(64)]),/Task access unavailable/);
    await db.exec("set role authenticated");
    await assert.rejects(db.query("select * from movement_access"),/permission denied/);
    await assert.rejects(db.query("select read_driver_task($1)",[session]),/permission denied/);
    await db.exec("reset role");
    await db.query("update operations_jobs set status='closed',closure_evidence_reference='verified proof' where id=$1",[job.id]);
    assert.equal((await db.query<{status:string}>("select status from operations_jobs where id=$1",[job.id])).rows[0].status,"closed");
  } finally { await db.close(); }
});
