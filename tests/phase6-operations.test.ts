import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("Phase 6 keeps sibling movements independent and rejects stale versions", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema private; create schema storage;
      create type public.portal_role as enum('administrator','director_manager','portal_admin','operations_controller','coordinator','staff','driver');
      create table public.organizations(id uuid primary key);
      create table public.organization_memberships(id uuid primary key,organization_id uuid,user_id uuid,is_active boolean,role public.portal_role,display_name text,unique(organization_id,id));
      create table public.shipments(id uuid primary key,organization_id uuid,unique(organization_id,id));
      create table public.source_documents(id uuid primary key,organization_id uuid,source text,status text,scan_status text,
        sha256_hex text,scanned_at timestamptz,verified_at timestamptz,verified_by_membership_id uuid,rejection_reason text,unique(organization_id,id));
      create table public.client_document_shares(id uuid primary key,operator_organization_id uuid,job_id uuid,document_id uuid);
      create table public.audit_events(id bigint generated always as identity,organization_id uuid,actor_user_id uuid,actor_membership_id uuid,event_type text,entity_type text,entity_id uuid,metadata jsonb,before_state jsonb,after_state jsonb);
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create function private.touch_updated_at() returns trigger language plpgsql as $$begin new.updated_at=now(); return new; end;$$;
      create function private.has_org_role(uuid,public.portal_role[]) returns boolean language sql as $$select false$$;`);
    for (const file of ["202609220001_operations_phase_one.sql", "20260922122653_driver_execution.sql", "20260922160000_phase_six.sql", "20260924000400_movement_readiness_stops.sql"])
      await db.exec(await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), "utf8"));
    await db.exec("grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role; set role service_role");
    const org=crypto.randomUUID(), actor=crypto.randomUUID(), user=crypto.randomUUID(), backup=crypto.randomUUID();
    await db.query("insert into organizations values($1)",[org]);
    await db.query("insert into organization_memberships values($1,$2,$3,true,'administrator','Admin'),($4,$2,$5,true,'staff','Backup')",[actor,org,user,backup,crypto.randomUUID()]);
    const input={clientName:"Synthetic",serviceType:"bulk",direction:"domestic",cargoSummary:"Cargo",handlingRequirements:[],primaryOwnerId:actor,backupOwnerId:backup,
      stops:[{type:"pickup",name:"Depot",address:"Address"},{type:"delivery",name:"Site",address:"Address"}]};
    const job=(await db.query<{j:{id:string}}>("select create_operations_job($1,$2) j",[actor,input])).rows[0].j.id;
    const second=(await db.query<{m:{id:string}}>("select add_operations_movement($1,$2,$3,$4) m",[actor,job,1,{stops:input.stops}])).rows[0].m.id;
    assert.equal((await db.query<{n:number}>("select count(*)::int n from operations_movements where job_id=$1",[job])).rows[0].n,2);
    await assert.rejects(db.query("select add_operations_movement($1,$2,$3,$4)",[actor,job,1,{stops:input.stops}]),/version conflict/i);
    await db.query("select command_operations_job($1,$2,2,'accept')",[actor,job]);
    await db.query("select command_operations_job($1,$2,3,'plan')",[actor,job]);
    await assert.rejects(db.query("select command_operations_movement($1,$2,$3,$4,$5)",[actor,second,1,4,"mark_ready"]),/readiness/i);
    const sibling=(await db.query<{id:string}>("select id from operations_movements where job_id=$1 and id<>$2",[job,second])).rows[0].id;
    const states=(await db.query<{id:string,status:string}>("select id,status from operations_movements where job_id=$1",[job])).rows;
    assert.deepEqual(new Set(states.map(r=>r.id)),new Set([second,sibling]));
    assert.ok(states.every(r=>r.status==="planned"));
    await db.query("select record_operations_readiness($1,$2,'cargo_checked',null,'Cargo reviewed')",[actor,sibling]);
    await db.query("select command_operations_movement($1,$2,1,4,'mark_ready')",[actor,sibling]);
    const accessId=crypto.randomUUID();
    await db.query(`insert into movement_access(id,organization_id,movement_id,assignee_type,assignee_name,vehicle_reference,instructions,operations_contact,token_hash,expires_at)
      values($1,$2,$3,'subcontractor','Test','TRUCK','Route','Operations',$4,now()+interval '1 day')`,[accessId,org,sibling,"a".repeat(64)]);
    await db.query("select command_operations_movement($1,$2,2,5,'dispatch')",[actor,sibling]);
    await db.query("insert into operations_stops(organization_id,movement_id,sequence_number,stop_type,name,address_text) values($1,$2,3,'terminal','Final terminal','Address')",[org,sibling]);
    const stops=(await db.query<{id:string;stop_type:string}>("select id,stop_type from operations_stops where movement_id=$1 order by sequence_number",[sibling])).rows;
    const pickupReport=crypto.randomUUID(), deliveryReport=crypto.randomUUID(), terminalReport=crypto.randomUUID();
    await db.query(`insert into driver_reports(id,organization_id,access_id,kind,observed_at,payload,payload_hash,scan_status,scanned_at,review_status,reviewed_by,reviewed_at)
      values($1,$2,$3,'collected',now(),$4,$5,'quarantined',null,'verified',$6,now())`,
      [pickupReport,org,accessId,JSON.stringify({stopId:stops[0].id}),"a".repeat(64),actor]);
    await db.query(`insert into driver_reports(id,organization_id,access_id,kind,observed_at,payload,payload_hash,proof_path,proof_sha256,scan_status,scanned_at,review_status,reviewed_by,reviewed_at)
      values($1,$2,$3,'completion',now(),$4,$5,'synthetic-proof.pdf',$6,'clean',now(),'verified',$7,now())`,
      [deliveryReport,org,accessId,JSON.stringify({}),"b".repeat(64),"c".repeat(64),actor]);
    await db.query(`insert into driver_reports(id,organization_id,access_id,kind,observed_at,payload,payload_hash,scan_status,review_status,reviewed_by,reviewed_at)
      values($1,$2,$3,'arrived',now(),$4,$5,'quarantined','verified',$6,now())`,
      [terminalReport,org,accessId,JSON.stringify({stopId:stops[2].id}),"d".repeat(64),actor]);
    await assert.rejects(db.query("select command_operations_movement($1,$2,3,6,'complete')",[actor,sibling]),/stop/i);
    await assert.rejects(db.query("select command_operations_stop($1,$2,$3,3,6,'complete',$4)",[actor,sibling,stops[1].id,deliveryReport]),/Earlier stop incomplete/i);
    await db.query("select command_operations_stop($1,$2,$3,3,6,'complete',$4)",[actor,sibling,stops[0].id,pickupReport]);
    await assert.rejects(db.query("select command_operations_stop($1,$2,$3,3,6,'complete',$4)",[actor,sibling,stops[1].id,deliveryReport]),/Version conflict/i);
    await assert.rejects(db.query("select command_operations_stop($1,$2,$3,4,7,'complete',$4)",[actor,sibling,stops[1].id,pickupReport]),/Report already used/i);
    await db.query("select command_operations_stop($1,$2,$3,4,7,'complete',$4)",[actor,sibling,stops[1].id,deliveryReport]);
    await assert.rejects(db.query("select command_operations_movement($1,$2,5,8,'complete')",[actor,sibling]),/All stops/i);
    await db.query("select command_operations_stop($1,$2,$3,5,8,'complete',$4)",[actor,sibling,stops[2].id,terminalReport]);
    await db.query("select command_operations_movement($1,$2,6,9,'complete')",[actor,sibling]);
    const status=(await db.query<{status:string}>("select status from operations_jobs where id=$1",[job])).rows[0].status;
    assert.equal(status,"partially_completed");
    assert.equal((await db.query<{status:string}>("select status from operations_movements where id=$1",[second])).rows[0].status,"planned");
    await assert.rejects(db.query("select command_operations_job($1,$2,10,'close','proof')",[actor,job]),/not allowed/i);
    const sourceId=crypto.randomUUID();
    await db.query("insert into source_documents(id,organization_id,source,status,scan_status) values($1,$2,'manual','verified','clean')",[sourceId,org]);
    const quarantine=crypto.randomUUID(), quarantineSha="d".repeat(64);
    await db.query("insert into source_documents(id,organization_id,source,status,scan_status,sha256_hex) values($1,$2,'upload','received','quarantined',$3)",[quarantine,org,quarantineSha]);
    await assert.rejects(db.query("select verify_operations_document($1,$2)",[actor,quarantine]),/clean document/i);
    await db.query("select record_operations_document_scan($1,$2,true,'synthetic-scanner')",[quarantine,quarantineSha]);
    await db.query("select verify_operations_document($1,$2)",[actor,quarantine]);
    await db.query("select link_operations_document($1,$2,$3)",[actor,job,sourceId]);
    const charge=(await db.query<{id:string}>("select record_operations_charge($1,$2,null,1250,'ZAR',$3,'Synthetic sourced charge') id",[actor,job,sourceId])).rows[0].id;
    assert.ok(charge);
    await db.exec("set role authenticated");
    await assert.rejects(db.query("select * from operations_internal_charges"),/permission denied/);
    await db.exec("set role service_role");

    const importInput={...input,serviceType:"containerised",direction:"import"};
    const importJob=(await db.query<{j:{id:string}}>("select create_operations_job($1,$2) j",[actor,importInput])).rows[0].j.id;
    await db.query("select command_operations_job($1,$2,1,'accept')",[actor,importJob]);
    await db.query("select command_operations_job($1,$2,2,'plan')",[actor,importJob]);
    const importMovement=(await db.query<{id:string}>("select id from operations_movements where job_id=$1",[importJob])).rows[0].id;
    await assert.rejects(db.query("select record_operations_readiness($1,$2,'carrier_release',$3,'Unlinked document')",[actor,importMovement,sourceId]),/verified clean source document/i);
    await db.query("select link_operations_document($1,$2,$3)",[actor,importJob,sourceId]);
    await db.query("select record_operations_readiness($1,$2,'cargo_checked',null,'Reviewed cargo')",[actor,importMovement]);
    await assert.rejects(db.query("select command_operations_movement($1,$2,1,3,'mark_ready')",[actor,importMovement]),/readiness/i);
    for (const code of ["carrier_release","customs_cleared","terminal_available"])
      await db.query("select record_operations_readiness($1,$2,$3,$4,'Verified synthetic document')",[actor,importMovement,code,sourceId]);
    await db.query("select command_operations_movement($1,$2,1,3,'mark_ready')",[actor,importMovement]);

    const roadInput={...input,handlingRequirements:["dangerous_goods"]};
    const roadJob=(await db.query<{j:{id:string}}>("select create_operations_job($1,$2) j",[actor,roadInput])).rows[0].j.id;
    await db.query("select command_operations_job($1,$2,1,'accept')",[actor,roadJob]);
    await db.query("select command_operations_job($1,$2,2,'plan')",[actor,roadJob]);
    const roadMovement=(await db.query<{id:string}>("select id from operations_movements where job_id=$1",[roadJob])).rows[0].id;
    await db.query("select link_operations_document($1,$2,$3)",[actor,roadJob,sourceId]);
    await db.query("select record_operations_readiness($1,$2,'cargo_checked',null,'Reviewed cargo')",[actor,roadMovement]);
    await assert.rejects(db.query("select command_operations_movement($1,$2,1,3,'mark_ready')",[actor,roadMovement]),/readiness/i);
    await db.query("select record_operations_readiness($1,$2,'dangerous_goods_docs',$3,'Verified DG paper')",[actor,roadMovement,sourceId]);
    await db.query("select command_operations_movement($1,$2,1,3,'mark_ready')",[actor,roadMovement]);

    const mixedJob=(await db.query<{j:{id:string}}>("select create_operations_job($1,$2) j",[actor,input])).rows[0].j.id;
    const exportMovement=(await db.query<{m:{id:string}}>("select add_operations_movement($1,$2,1,$3) m",[actor,mixedJob,
      {stops:input.stops,serviceType:"reefer",direction:"export",handlingRequirements:[]}])).rows[0].m.id;
    const inherited=(await db.query<{service_type:string;direction:string}>("select service_type,direction from operations_movements where job_id=$1 and sequence_number=1",[mixedJob])).rows[0];
    assert.deepEqual(inherited,{service_type:"bulk",direction:"domestic"});
    await db.query("select command_operations_job($1,$2,2,'accept')",[actor,mixedJob]);
    await db.query("select command_operations_job($1,$2,3,'plan')",[actor,mixedJob]);
    const bulkMovement=(await db.query<{id:string}>("select id from operations_movements where job_id=$1 and sequence_number=1",[mixedJob])).rows[0].id;
    await db.query("select record_operations_readiness($1,$2,'cargo_checked',null,'Bulk cargo checked')",[actor,bulkMovement]);
    await db.query("select command_operations_movement($1,$2,1,4,'mark_ready')",[actor,bulkMovement]);
    await db.query("select link_operations_document($1,$2,$3)",[actor,mixedJob,sourceId]);
    await db.query("select record_operations_readiness($1,$2,'cargo_checked',null,'Reefer cargo checked')",[actor,exportMovement]);
    await assert.rejects(db.query("select command_operations_movement($1,$2,1,5,'mark_ready')",[actor,exportMovement]),/readiness/i);
    for(const code of ["empty_container_collected","customs_cleared","vgm_cutoff","terminal_acceptance","reefer_setpoint"])
      await db.query("select record_operations_readiness($1,$2,$3,$4,'Verified export source')",[actor,exportMovement,code,sourceId]);
    await db.query("select command_operations_movement($1,$2,1,5,'mark_ready')",[actor,exportMovement]);
    await db.query(`insert into movement_access(id,organization_id,movement_id,assignee_type,assignee_name,vehicle_reference,instructions,operations_contact,token_hash,expires_at)
      values($1,$2,$3,'subcontractor','Test','EXPORT-1','Route','Operations',$4,now()+interval '1 day')`,
      [crypto.randomUUID(),org,exportMovement,"f".repeat(64)]);
    await db.query("update source_documents set status='received' where id=$1",[sourceId]);
    await assert.rejects(db.query("select command_operations_movement($1,$2,2,6,'dispatch')",[actor,exportMovement]),/source changed/i);
    await db.query("update source_documents set status='verified' where id=$1",[sourceId]);
    await assert.rejects(db.query("select command_operations_movement($1,$2,2,5,'dispatch')",[actor,exportMovement]),/version conflict/i);
    await db.query("select command_operations_movement($1,$2,2,6,'dispatch')",[actor,exportMovement]);
    await db.query("insert into operations_stops(organization_id,movement_id,sequence_number,stop_type,name,address_text) values($1,$2,3,'delivery','Second delivery','Address')",[org,exportMovement]);
    const exportStops=(await db.query<{id:string}>("select id from operations_stops where movement_id=$1 order by sequence_number",[exportMovement])).rows;
    await assert.rejects(db.query("select command_operations_stop($1,$2,$3,3,7,'complete',null,$4)",
      [backup,exportMovement,exportStops[0].id,"Customer signed a paper collection exception"]),/Manager exception/i);
    await db.query("select command_operations_stop($1,$2,$3,3,7,'complete',null,$4)",
      [actor,exportMovement,exportStops[0].id,"Customer signed a paper collection exception"]);
    const ambiguousReport=crypto.randomUUID();
    const exportAccess=(await db.query<{id:string}>("select id from movement_access where movement_id=$1",[exportMovement])).rows[0].id;
    await db.query(`insert into driver_reports(id,organization_id,access_id,kind,observed_at,payload,payload_hash,proof_path,proof_sha256,scan_status,review_status,reviewed_by,reviewed_at)
      values($1,$2,$3,'completion',now(),'{}'::jsonb,$4,'synthetic-proof.pdf',$5,'clean','verified',$6,now())`,
      [ambiguousReport,org,exportAccess,"e".repeat(64),"f".repeat(64),actor]);
    await assert.rejects(db.query("select command_operations_stop($1,$2,$3,4,8,'complete',$4)",
      [actor,exportMovement,exportStops[1].id,ambiguousReport]),/Completion report must match stop type/i);
  } finally { await db.close(); }
});
