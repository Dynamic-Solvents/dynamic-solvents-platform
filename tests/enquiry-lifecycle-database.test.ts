import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { parseTriageSettings } from "../lib/enquiries/triage-input";

test("triage input rejects invalid or repeated reviewed holiday dates", () => {
  const base = { primaryId: crypto.randomUUID(), backupId: crypto.randomUUID(), coverId: "",
    calendarFrom: "2026-09-24", calendarUntil: "2026-12-31", calendarReviewed: true, enabled: false,
    holidays: [{ date: "2026-12-16", label: "Day of Reconciliation" }] };
  assert.ok(parseTriageSettings(base));
  assert.equal(parseTriageSettings({ ...base, holidays: [...base.holidays, ...base.holidays] }), null);
  assert.equal(parseTriageSettings({ ...base, holidays: [{ date: "2026-02-30", label: "Invalid" }] }), null);
  assert.equal(parseTriageSettings({ ...base, holidays: [{ date: "2027-01-01", label: "Outside coverage" }] }), null);
});

test("enquiry migration applies and two-hour due time respects the reviewed calendar", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create schema private;
      create function auth.uid() returns uuid language sql as $$select null::uuid$$;
      create type public.portal_role as enum('administrator','portal_admin','director_manager','operations_controller','coordinator','staff','driver');
      create type public.enquiry_kind as enum('contact','quote');
      create function private.has_org_role(uuid,public.portal_role[]) returns boolean language sql as $$select false$$;
      create table public.organizations(id uuid primary key,slug text);
      create table public.organization_memberships(id uuid primary key,organization_id uuid,user_id uuid,
        role public.portal_role,is_active boolean,unique(organization_id,id));
      create table public.operations_jobs(id uuid primary key,organization_id uuid,unique(organization_id,id));
      create table public.audit_events(organization_id uuid,actor_user_id uuid,actor_membership_id uuid,
        event_type text,entity_type text,entity_id uuid,after_state jsonb);
      create table public.enquiries(id uuid primary key default gen_random_uuid(),idempotency_key uuid unique,
        kind public.enquiry_kind,name text,email text,company text,phone text,
        subject text,message text,details jsonb,created_at timestamptz default now());
      create table public.enquiry_rate_limit_attempts(ip_hash text,attempted_at timestamptz default now());
      create table public.enquiry_notification_outbox(enquiry_id uuid unique,recipient text,template text,status text default 'pending');
      create function public.submit_public_enquiry(jsonb,text,text,jsonb) returns jsonb language sql as $$select '{}'::jsonb$$;
      create function public.submit_public_enquiry(jsonb,text,jsonb) returns jsonb language sql as $$select '{}'::jsonb$$;
      create function public.create_operations_job(uuid,jsonb) returns jsonb language plpgsql as $$
      declare job_id uuid:=gen_random_uuid(); begin
        insert into public.operations_jobs values(job_id,(select organization_id from public.organization_memberships where id=$1));
        return jsonb_build_object('id',job_id);
      end$$;`);
    await db.exec(await readFile(new URL("../supabase/migrations/20260924000300_enquiry_lifecycle.sql",import.meta.url),"utf8"));
    await db.exec(await readFile(new URL("../supabase/migrations/20260924001000_enquiry_triage_settings.sql",import.meta.url),"utf8"));
    const org=crypto.randomUUID(), primary=crypto.randomUUID(), backup=crypto.randomUUID();
    await db.query("insert into organizations values($1,'dynamic-solvents')",[org]);
    await db.query("insert into organization_memberships values($1,$2,$3,'administrator',true),($4,$2,$5,'director_manager',true)",
      [primary,org,crypto.randomUUID(),backup,crypto.randomUUID()]);
    await db.query(`insert into enquiry_triage_config(organization_id,primary_membership_id,backup_membership_id,enabled,calendar_covered_from,calendar_covered_until)
      values($1,$2,$3,true,'2026-09-24','2026-09-30')`,[org,primary,backup]);
    const due=await db.query<{due:string}>("select enquiry_business_due($1,'2026-09-24 07:00:00+00') due",[org]);
    assert.equal(new Date(due.rows[0].due).toISOString(),"2026-09-24T09:00:00.000Z");
    await db.query("insert into enquiry_public_holidays values($1,'2026-09-25','Reviewed holiday')",[org]);
    const holiday=await db.query<{due:string}>("select enquiry_business_due($1,'2026-09-25 07:00:00+00') due",[org]);
    assert.equal(new Date(holiday.rows[0].due).toISOString(),"2026-09-28T08:00:00.000Z");
    const enquiry=crypto.randomUUID();
    await db.query("insert into enquiries(id,organization_id,kind,name,email,subject,message,details) values($1,$2,'contact','A Person','person@example.test','Question','Message','{}')",[enquiry,org]);
    await db.query(`insert into enquiry_reminder_outbox(enquiry_id,recipient_membership_id,recipient_role,due_at,available_at)
      values($1,$2,'primary',now()-interval '2 minutes',now()-interval '2 minutes')`,[enquiry,primary]);
    const claim=await db.query<{enquiry_id:string;organization_id:string;recipient_membership_id:string;kind:string}>(
      "select enquiry_id,organization_id,recipient_membership_id,kind from claim_enquiry_reminders(1)");
    assert.deepEqual(claim.rows[0],{enquiry_id:enquiry,organization_id:org,recipient_membership_id:primary,kind:"first_response"});
    await db.query(`select configure_enquiry_triage($1,$2,$3,null,null,null,
      (now() at time zone 'Africa/Johannesburg')::date,
      (now() at time zone 'Africa/Johannesburg')::date+60,'[]'::jsonb,true,true)`,[primary,backup,primary]);
    const formerOwner=await db.query<{status:string}>(
      "select status from enquiry_reminder_outbox where enquiry_id=$1 and recipient_membership_id=$2 and recipient_role='primary'",[enquiry,primary]);
    assert.equal(formerOwner.rows[0].status,"cancelled","changing primary owner revokes the old lease");
    await db.query("select * from claim_enquiry_reminders(20)");
    const newOwner=await db.query<{recipient_membership_id:string}>(
      "select recipient_membership_id from enquiry_reminder_outbox where enquiry_id=$1 and recipient_role='primary' and status='pending'",[enquiry]);
    assert.equal(newOwner.rows[0]?.recipient_membership_id,backup,"the new primary gets a separate queued reminder");
    const command="select command_enquiry($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) result";
    const otherOrg=crypto.randomUUID(), otherActor=crypto.randomUUID();
    await db.query("insert into organizations values($1,'other-client')",[otherOrg]);
    await db.query("insert into organization_memberships values($1,$2,$3,'administrator',true)",[otherActor,otherOrg,crypto.randomUUID()]);
    await assert.rejects(db.query(command,[otherActor,enquiry,1,"assign",backup,new Date(Date.now()+86_400_000).toISOString(),"Wrong scope",null,null,null]),/Enquiry not found/i);
    const followup=new Date(Date.now()+86_400_000).toISOString();
    await db.query(command,[primary,enquiry,1,"assign",backup,followup,"Assigned",null,null,null]);
    const followupRows=await db.query<{recipient_membership_id:string;kind:string}>(
      "select recipient_membership_id,kind from claim_enquiry_reminders(20) where kind='follow_up'");
    assert.equal(followupRows.rows.length,0,"future follow-ups stay queued until due");
    await db.query("update enquiries set followup_at=now()-interval '1 minute' where id=$1",[enquiry]);
    const followupClaim=await db.query<{recipient_membership_id:string;kind:string}>(
      "select recipient_membership_id,kind from claim_enquiry_reminders(20) where kind='follow_up'");
    assert.deepEqual(followupClaim.rows,[{recipient_membership_id:backup,kind:"follow_up"}]);
    await db.query("update enquiries set followup_at=$2 where id=$1",[enquiry,followup]);
    await assert.rejects(db.query(command,[primary,enquiry,1,"assign",backup,followup,"Again",null,null,null]),/version conflict/i);
    await db.query(command,[primary,enquiry,2,"close",null,null,"Resolved by staff","resolved",null,null]);
    const reopened=await db.query<{result:{status:string;assigned_membership_id:string}}>(command,
      [primary,enquiry,3,"reopen",backup,new Date(Date.now()+172_800_000).toISOString(),"Customer replied",null,null,null]);
    assert.equal(reopened.rows[0].result.status,"assigned");
    assert.equal(reopened.rows[0].result.assigned_membership_id,backup);
    const conversionKey=crypto.randomUUID();
    const converted=await db.query<{result:{linked_job_id:string}}>(command,
      [primary,enquiry,4,"convert",null,null,"Approved handover",null,conversionKey,{clientName:"Synthetic"}]);
    const retry=await db.query<{result:{linked_job_id:string}}>(command,
      [primary,enquiry,4,"convert",null,null,"Approved handover",null,conversionKey,{clientName:"Synthetic"}]);
    assert.equal(retry.rows[0].result.linked_job_id,converted.rows[0].result.linked_job_id);
    assert.equal((await db.query<{n:number}>("select count(*)::int n from operations_jobs")).rows[0].n,1);
  } finally { await db.close(); }
});
