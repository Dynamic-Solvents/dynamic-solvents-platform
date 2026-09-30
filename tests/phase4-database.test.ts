import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("Phase 4 migration stages reports, guards matching and deduplicates fleet observations", async () => {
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
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create function private.touch_updated_at() returns trigger language plpgsql as $$begin new.updated_at=now(); return new; end;$$;
      create function private.has_org_role(uuid,public.portal_role[]) returns boolean language sql as $$select false$$;
      create table public.notification_outbox(id uuid primary key default gen_random_uuid(),organization_id uuid,alert_id uuid,channel text,escalation_level smallint,
        recipient_membership_id uuid,idempotency_key text unique,payload jsonb,status public.delivery_status default 'pending',available_at timestamptz default now(),
        locked_at timestamptz,locked_by text,attempt_count integer default 0,last_error text,delivered_at timestamptz);
      create table public.notification_attempts(organization_id uuid,outbox_id uuid,attempt_number integer,provider text,provider_message_id text,status public.delivery_status,error_code text,primary key(outbox_id,attempt_number));`);
    for (const file of ["202609220001_operations_phase_one.sql", "20260922122653_driver_execution.sql", "20260922140000_phase_four.sql"]) await db.exec(await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), "utf8"));
    const org = crypto.randomUUID(), actor = crypto.randomUUID(), user = crypto.randomUUID(), backup = crypto.randomUUID();
    await db.query("insert into organizations values($1)", [org]);
    await db.query("insert into organization_memberships values($1,$2,$3,true,'administrator','Admin'),($4,$2,$5,true,'staff','Backup')", [actor, org, user, backup, crypto.randomUUID()]);
    const input = { clientName: "Synthetic", serviceType: "containerised", direction: "import", cargoSummary: "Cargo", handlingRequirements: [], primaryOwnerId: actor, backupOwnerId: backup,
      stops: [{ type: "pickup", name: "Port", address: "Address" }, { type: "delivery", name: "Client", address: "Address" }] };
    const job = (await db.query<{ j: { id: string } }>("select create_operations_job($1,$2) j", [actor, input])).rows[0].j.id;
    const reportId = (await db.query<{ id: string }>("select create_source_report($1,$2,$3,'Synthetic Navis') id", [actor, "a".repeat(64), `${org}/${"a".repeat(64)}.pdf`])).rows[0].id;
    const duplicate = (await db.query<{ id: string }>("select create_source_report($1,$2,$3,'Synthetic Navis') id", [actor, "a".repeat(64), `${org}/${"a".repeat(64)}.pdf`])).rows[0].id;
    assert.equal(duplicate, reportId);
    const row = { line: 11, container: "ABCD1234567", terminal: "PIER1", booking: null, visit: "V-1", status: "Yard", lastFree: "2026-Sep-13!", raw: "synthetic", fingerprint: "b".repeat(64) };
    await db.query("select stage_source_report($1,$2,true,'clamav:test',$3)", [reportId, "a".repeat(64), { parserVersion: "navis-assigned-v1", complete: true, rows: [row], pages: [1], expectedRows: 1, issues: [] }]);
    const rowId = (await db.query<{ id: string }>("select id from source_report_rows where report_id=$1", [reportId])).rows[0].id;
    await assert.rejects(db.query("select review_source_report_row($1,$2,$3,'matched','verified')", [actor, rowId, job]), /context/);
    await db.query("select add_operations_source_ref($1,$2,'ABCD1234567','PIER1',null,'V-1')", [actor, job]);
    await db.query("select review_source_report_row($1,$2,$3,'matched','verified')", [actor, rowId, job]);
    await assert.rejects(db.query("select review_source_report_row($1,$2,$3,'matched','again')", [actor, rowId, job]), /unavailable/);
    const correctionReport = (await db.query<{ id: string }>("select create_source_report($1,$2,$3,'Synthetic correction') id", [actor, "e".repeat(64), `${org}/${"e".repeat(64)}.pdf`])).rows[0].id;
    await db.query("select stage_source_report($1,$2,true,'clamav:test',$3)", [correctionReport, "e".repeat(64), { parserVersion: "navis-assigned-v1", complete: true,
      rows: [{ ...row, line: 12, status: "Departed", raw: "corrected synthetic", fingerprint: "f".repeat(64) }], pages: [1], expectedRows: 1, issues: [] }]);
    const correctedRow = (await db.query<{ id: string }>("select id from source_report_rows where report_id=$1", [correctionReport])).rows[0].id;
    assert.equal((await db.query<{ status: string }>("select review_status status from source_report_rows where id=$1", [correctedRow])).rows[0].status, "conflict");
    await assert.rejects(db.query("select review_source_report_row($1,$2,$3,'matched','corrected observation')", [actor, correctedRow, job]), /correction reference/);
    await db.query("select review_source_report_row($1,$2,$3,'matched','Staff confirmed corrected source observation',$4)", [actor, correctedRow, job, rowId]);
    assert.equal((await db.query<{ id: string }>("select id from current_verified_source_rows where job_id=$1", [job])).rows[0].id, correctedRow);
    const vehicle = (await db.query<{ id: string }>("select register_fleet_vehicle($1,'TRUCK-1','DEVICE-1') id", [actor])).rows[0].id;
    assert.ok(vehicle);
    await assert.rejects(db.query("select record_fleet_observation($1,'UNKNOWN','obs-1',now(),-29.0,31.0,$2)", [org, "c".repeat(64)]), /unregistered/);
    const observation = (await db.query<{ id: string }>("select record_fleet_observation($1,'DEVICE-1','obs-1',now(),-29.0,31.0,$2) id", [org, "c".repeat(64)])).rows[0].id;
    assert.equal((await db.query<{ id: string }>("select record_fleet_observation($1,'DEVICE-1','obs-1',now(),-29.0,31.0,$2) id", [org, "c".repeat(64)])).rows[0].id, observation);
    await assert.rejects(db.query("select record_fleet_observation($1,'DEVICE-1','obs-1',now(),-29.0,31.0,$2)", [org, "d".repeat(64)]), /replay conflict/);
    const shipment = crypto.randomUUID(), alert = crypto.randomUUID();
    await db.query("insert into shipments values($1,$2,$3,$4)", [shipment, org, actor, backup]);
    await db.query("insert into alerts(id,organization_id,shipment_id,severity,acknowledgement_due_at) values($1,$2,$3,'critical',now()-interval '1 minute')", [alert, org, shipment]);
    await db.query("select schedule_phase4_duty($1,$1,now()-interval '1 hour',now()+interval '1 day')", [actor]);
    await db.query("select record_phase4_absence($1,$2,now()-interval '1 hour',now()+interval '1 hour')", [actor, backup]);
    assert.equal((await db.query<{ n: number }>("select escalate_due_critical_alerts(20) n")).rows[0].n, 1);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from phase4_escalation_issues where alert_id=$1", [alert])).rows[0].n, 1);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from notification_outbox where alert_id=$1", [alert])).rows[0].n, 0);
    await db.query("update alerts set next_escalation_at=now()-interval '1 minute' where id=$1", [alert]);
    assert.equal((await db.query<{ n: number }>("select escalate_due_critical_alerts(20) n")).rows[0].n, 1);
    const claimed = await db.query<{ id: string; lease_token: string }>("select id,lease_token from claim_operations_notifications(20)");
    assert.equal(claimed.rows.length, 1);
    assert.equal((await db.query("select * from claim_operations_notifications(20)")).rows.length, 0);
    await assert.rejects(db.query("select finish_operations_notification($1,$2,true,'provider-1')", [claimed.rows[0].id, crypto.randomUUID()]), /lease expired/);
    await db.query("update notification_outbox set lease_until=now()-interval '1 minute' where id=$1", [claimed.rows[0].id]);
    const reclaimed = await db.query<{ id: string; lease_token: string }>("select id,lease_token from claim_operations_notifications(20)");
    assert.equal(reclaimed.rows[0].id, claimed.rows[0].id);
    await db.query("select finish_operations_notification($1,$2,true,'provider-1')", [reclaimed.rows[0].id, reclaimed.rows[0].lease_token]);
    assert.equal((await db.query<{ status: string; delivered_at: string | null }>("select status,delivered_at from notification_outbox where id=$1", [reclaimed.rows[0].id])).rows[0].status, "sent");
    assert.equal((await db.query<{ delivered_at: string | null }>("select delivered_at from notification_outbox where id=$1", [reclaimed.rows[0].id])).rows[0].delivered_at, null);
    const retryId = crypto.randomUUID();
    await db.query("insert into notification_outbox(id,organization_id,alert_id,channel,recipient_membership_id,idempotency_key,payload) values($1,$2,$3,'email',$4,'retry-synthetic','{}')", [retryId, org, alert, actor]);
    const retryClaim = await db.query<{ lease_token: string }>("select lease_token from claim_operations_notifications(20) where id=$1", [retryId]);
    await db.query("select finish_operations_notification($1,$2,false,null)", [retryId, retryClaim.rows[0].lease_token]);
    assert.equal((await db.query<{ status: string }>("select status from notification_outbox where id=$1", [retryId])).rows[0].status, "failed");
    assert.equal((await db.query("select * from claim_operations_notifications(20)")).rows.length, 0);
    await db.query("select acknowledge_phase4_alert($1,$2)", [actor, alert]);
    assert.equal((await db.query<{ status: string }>("select status from alerts where id=$1", [alert])).rows[0].status, "acknowledged");
    assert.equal((await db.query<{ n: number }>("select escalate_due_critical_alerts(20) n")).rows[0].n, 0);
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from source_report_rows"), /permission denied/);
    await assert.rejects(db.query("select * from fleet_observations"), /permission denied/);
  } finally { await db.close(); }
});
