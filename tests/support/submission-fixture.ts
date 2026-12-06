import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

export const submissionBootstrapSql = `
create role anon; create role authenticated; create role service_role bypassrls;
create schema private; create schema storage; create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('aal',current_setting('request.jwt.claim.aal',true))$$;
create type public.portal_role as enum('administrator','director_manager','portal_admin','operations_controller','coordinator','staff','driver');
create table public.organizations(id uuid primary key);
create table public.organization_memberships(id uuid primary key,organization_id uuid,user_id uuid,is_active boolean,role public.portal_role,display_name text,unique(organization_id,id));
create table public.shipments(id uuid primary key,organization_id uuid,unique(organization_id,id));
create table public.source_documents(id uuid primary key,organization_id uuid,source text,status text,scan_status text,
  sha256_hex text,scanned_at timestamptz,verified_at timestamptz,verified_by_membership_id uuid,rejection_reason text,unique(organization_id,id));
create table public.client_document_shares(id uuid primary key,operator_organization_id uuid,job_id uuid,document_id uuid);
create table public.audit_events(id bigint generated always as identity,organization_id uuid,actor_user_id uuid,actor_membership_id uuid,event_type text,entity_type text,entity_id uuid,metadata jsonb,before_state jsonb,after_state jsonb);
create table public.client_organizations(id uuid primary key,operator_organization_id uuid,is_active boolean,unique(operator_organization_id,id));
create table public.client_memberships(id uuid primary key,operator_organization_id uuid,client_organization_id uuid,user_id uuid,is_active boolean,revoked_at timestamptz);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create function private.touch_updated_at() returns trigger language plpgsql as $$begin new.updated_at=now(); return new; end;$$;
create function private.has_org_role(uuid,public.portal_role[]) returns boolean language sql as $$select false$$;
`;

export const submissionMigrationFiles = [
  "202609220001_operations_phase_one.sql", "20260922122653_driver_execution.sql",
  "20260922150000_client_portal_reporting.sql", "20260922160000_phase_six.sql",
  "20260924000200_privileged_mfa.sql", "20261006170000_submission_receipts.sql",
];

export async function submissionSchemaSql() {
  const migrations = await Promise.all(submissionMigrationFiles.map(file =>
    readFile(new URL(`../../supabase/migrations/${file}`, import.meta.url), "utf8")));
  return submissionBootstrapSql + migrations.join("\n");
}

export async function submissionFixture() {
  const db = new PGlite();
  try {
    await db.exec(await submissionSchemaSql());
    const org = crypto.randomUUID(), otherOrg = crypto.randomUUID(), user = crypto.randomUUID();
    const backupUser = crypto.randomUUID(), clientUser = crypto.randomUUID();
    const actor = crypto.randomUUID(), backup = crypto.randomUUID(), client = crypto.randomUUID(), member = crypto.randomUUID();
    await db.query("insert into auth.users values($1),($2),($3)", [user, backupUser, clientUser]);
    await db.query("insert into public.organizations values($1),($2)", [org, otherOrg]);
    await db.query("insert into public.organization_memberships values($1,$2,$3,true,'administrator','Admin'),($4,$2,$5,true,'staff','Backup')", [actor, org, user, backup, backupUser]);
    await db.query("insert into public.client_organizations values($1,$2,true)", [client, org]);
    await db.query("insert into public.client_memberships values($1,$2,$3,$4,true,null)", [member, org, client, clientUser]);
    const input = { clientName: "Synthetic", serviceType: "bulk", direction: "domestic", cargoSummary: "Cargo",
      handlingRequirements: ["bonded", "reefer"], primaryOwnerId: actor, backupOwnerId: backup,
      stops: [{ type: "pickup", name: "Depot", address: "Address" }, { type: "delivery", name: "Site", address: "Address" }] };
    return { db, org, otherOrg, user, backupUser, clientUser, actor, backup, client, member, input };
  } catch (error) { await db.close(); throw error; }
}
