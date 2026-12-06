import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("source review migration applies and rejects unsupported report facts", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema private; create schema storage;
      create type public.portal_role as enum('administrator','director_manager','portal_admin','operations_controller','coordinator','staff','driver');
      create type public.delivery_status as enum('pending','processing','sent','delivered','failed','dead_letter');
      create type public.alert_severity as enum('info','warning','critical');
      create type public.alert_status as enum('open','acknowledged','resolved');
      create table public.organizations(id uuid primary key);
      create table public.organization_memberships(id uuid primary key,organization_id uuid,user_id uuid,is_active boolean,role public.portal_role,display_name text,unique(organization_id,id));
      create table public.shipments(id uuid primary key,organization_id uuid,primary_owner_membership_id uuid,backup_owner_membership_id uuid,unique(organization_id,id));
      create table public.alerts(id uuid primary key,organization_id uuid,shipment_id uuid,severity public.alert_severity,status public.alert_status default 'open',
        acknowledgement_due_at timestamptz,acknowledged_at timestamptz,acknowledged_by_membership_id uuid,unique(organization_id,id));
      create table public.audit_events(id bigint generated always as identity,organization_id uuid,actor_user_id uuid,actor_membership_id uuid,event_type text,entity_type text,entity_id uuid,metadata jsonb,before_state jsonb,after_state jsonb);
      create table public.source_documents(id uuid primary key,organization_id uuid,source text,status text,scan_status text,
        sha256_hex text,scanned_at timestamptz,verified_at timestamptz,verified_by_membership_id uuid,rejection_reason text,unique(organization_id,id));
      create table public.client_document_shares(id uuid primary key,operator_organization_id uuid,job_id uuid,document_id uuid);
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create function private.touch_updated_at() returns trigger language plpgsql as $$begin new.updated_at=now(); return new; end;$$;
      create function private.has_org_role(uuid,public.portal_role[]) returns boolean language sql as $$select false$$;
      create table public.notification_outbox(id uuid primary key default gen_random_uuid(),organization_id uuid,alert_id uuid,channel text,escalation_level smallint,
        recipient_membership_id uuid,idempotency_key text unique,payload jsonb,status public.delivery_status default 'pending',available_at timestamptz default now(),
        locked_at timestamptz,locked_by text,attempt_count integer default 0,last_error text,delivered_at timestamptz);
      create table public.notification_attempts(organization_id uuid,outbox_id uuid,attempt_number integer,provider text,provider_message_id text,status public.delivery_status,error_code text,primary key(outbox_id,attempt_number));`);
    for (const file of ["202609220001_operations_phase_one.sql","20260922122653_driver_execution.sql",
      "20260922140000_phase_four.sql","20260922160000_phase_six.sql",
      "20260924000400_movement_readiness_stops.sql","20260924000600_source_review.sql","20261006171000_job_readiness_review.sql"])
      await db.exec(await readFile(new URL(`../supabase/migrations/${file}`,import.meta.url),"utf8"));
    const org=crypto.randomUUID(), actor=crypto.randomUUID(), backup=crypto.randomUUID();
    await db.query("insert into organizations values($1)",[org]);
    await db.query("insert into organization_memberships values($1,$2,$3,true,'administrator','Admin'),($4,$2,$5,true,'staff','Backup')",
      [actor,org,crypto.randomUUID(),backup,crypto.randomUUID()]);
    const input={clientName:"Synthetic",serviceType:"containerised",direction:"import",containerReference:"ABCD1234567",cargoSummary:"Cargo",handlingRequirements:[],primaryOwnerId:actor,backupOwnerId:backup,
      stops:[{type:"pickup",name:"Port",address:"Address"},{type:"delivery",name:"Client",address:"Address"}]};
    const job=(await db.query<{j:{id:string}}>("select create_operations_job($1,$2) j",[actor,input])).rows[0].j.id;
    const movement=(await db.query<{id:string}>("select id from operations_movements where job_id=$1",[job])).rows[0].id;
    const report=(await db.query<{id:string}>("select create_source_report($1,$2,$3,'Synthetic Navis') id",
      [actor,"a".repeat(64),`${org}/${"a".repeat(64)}.pdf`])).rows[0].id;
    await assert.rejects(db.query("select record_source_verified_fact($1,$2,null,$3,'deadline',$4,'ABCD1234567','PIER1',null,'V-1','2026-09-30',null,'Africa/Johannesburg','date_only')",
      [actor,report,movement,"Reviewed source deadline"]),/Clean report and planned movement/i);
    await db.query("select stage_source_report($1,$2,true,'clamav:test',$3)",[report,"a".repeat(64),{
      parserVersion:"navis-assigned-v1",complete:true,pages:[1],expectedRows:1,issues:[],
      rows:[{line:1,container:"ABCD1234567",terminal:"PIER1",booking:null,visit:"V-1",status:"Available",lastFree:"2026-09-30",raw:"synthetic report line",fingerprint:"b".repeat(64)}],
    }]);
    await db.query("select add_operations_source_ref($1,$2,'ABCD1234567','PIER1',null,'V-1')",[actor,job]);
    const row=(await db.query<{id:string}>("select id from source_report_rows where report_id=$1",[report])).rows[0].id;
    await db.query("select review_source_report_row($1,$2,$3,'matched','Matched against booking')",[actor,row,job]);
    const factSql="select record_source_verified_fact($1,$2,$3,$4,'deadline',$5,'ABCD1234567','PIER1',null,'V-1','2026-09-30',null,$6,$7) id";
    await assert.rejects(db.query(factSql,[actor,report,row,movement,"Deadline printed on scanned report","Invalid/Timezone","date_only"]),/Deadline requires/i);
    await assert.rejects(db.query(factSql,[actor,report,row,movement,"Deadline printed on scanned report","Africa/Johannesburg","source_printed"]),/Deadline requires/i);
    await assert.rejects(db.query(factSql,[backup,report,row,movement,"Deadline printed on scanned report","Africa/Johannesburg","date_only"]),/Controller or manager required/i);
    const fact=(await db.query<{id:string}>(factSql,[actor,report,row,movement,"Deadline printed on scanned report","Africa/Johannesburg","date_only"])).rows[0].id;
    assert.equal((await db.query<{time:string|null;rule:string}>("select deadline_time time,deadline_time_rule rule from source_verified_facts where id=$1",[fact])).rows[0].time,null);
    const release=(await db.query<{id:string}>(
      "select record_source_verified_fact($1,$2,$3,$4,'carrier_release',$5,'ABCD1234567','PIER1',null,'V-1') id",
      [actor,report,row,movement,"Carrier release shown on scanned report"])).rows[0].id;
    assert.equal((await db.query<{source_fact_id:string}>("select source_fact_id from operations_readiness_facts where movement_id=$1 and code='carrier_release'",[movement])).rows[0].source_fact_id,release);
    const evidence = async () => (await db.query<{ value: { id: string; evidence_current: boolean }[] }>("select get_operations_readiness_review($1,$2) value", [actor,job])).rows[0].value;
    assert.equal((await evidence())[0].evidence_current,true,"review uses current verified source evidence");
    await db.query("update source_report_rows set review_status='rejected' where id=$1",[row]);
    assert.equal((await evidence())[0].evidence_current,false,"rejected report rows cannot appear as ready evidence");
    await db.query("update source_report_rows set review_status='matched' where id=$1",[row]);
    await db.query("update source_report_imports set scan_status='rejected' where id=$1",[report]);
    assert.equal((await evidence())[0].evidence_current,false,"a rejected scan invalidates the readiness checklist");
    await db.query("update source_report_imports set scan_status='clean' where id=$1",[report]);
    assert.equal((await evidence())[0].evidence_current,true);
    await assert.rejects(db.query("select get_operations_readiness_review($1,$2)",[actor,crypto.randomUUID()]),/Job unavailable/i);
    await db.query("select revoke_source_verified_fact($1,$2,'Corrected source superseded this fact')",[actor,release]);
    assert.deepEqual(await evidence(),[],"revoked evidence is absent from the review");
    assert.equal((await db.query<{revoked:boolean}>("select revoked_at is not null revoked from operations_readiness_facts where source_fact_id=$1",[release])).rows[0].revoked,true);
  } finally { await db.close(); }
});
