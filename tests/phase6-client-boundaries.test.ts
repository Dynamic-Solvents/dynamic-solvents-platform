import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("client publication rejects cross-organisation links and private tables deny direct reads", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema private; create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create type public.portal_role as enum('administrator','director_manager','portal_admin','operations_controller','coordinator','staff','driver');
      create table public.organizations(id uuid primary key);
      create table public.organization_memberships(id uuid primary key,organization_id uuid,user_id uuid,is_active boolean,role public.portal_role,display_name text,unique(organization_id,id));
      create table public.shipments(id uuid primary key,organization_id uuid,unique(organization_id,id));
      create table public.source_documents(id uuid primary key,organization_id uuid,status text,scan_status text,unique(organization_id,id));
      create table public.audit_events(id bigint generated always as identity,organization_id uuid,actor_user_id uuid,actor_membership_id uuid,event_type text,entity_type text,entity_id uuid,metadata jsonb,before_state jsonb,after_state jsonb);
      create table public.client_organizations(id uuid primary key,operator_organization_id uuid,is_active boolean,unique(operator_organization_id,id));
      create table public.client_document_shares(id uuid primary key);
      insert into public.client_document_shares values('11111111-1111-4111-8111-111111111111');
      create function private.touch_updated_at() returns trigger language plpgsql as $$begin new.updated_at=now(); return new; end;$$;
      create function private.has_org_role(uuid,public.portal_role[]) returns boolean language sql as $$select false$$;`);
    for (const file of ["202609220001_operations_phase_one.sql","20260922150000_client_portal_reporting.sql"])
      await db.exec(await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), "utf8"));
    assert.equal((await db.query<{ total: number }>("select count(*)::int as total from private.client_document_shares")).rows[0].total, 1);
    await db.exec("grant all on all tables in schema public to service_role; grant all on all sequences in schema public to service_role; grant usage on schema auth to service_role; grant select,insert on auth.users to service_role; set role service_role");
    const orgA=crypto.randomUUID(),orgB=crypto.randomUUID(),clientA=crypto.randomUUID(),clientB=crypto.randomUUID();
    const actor=crypto.randomUUID(),actorUser=crypto.randomUUID(),backup=crypto.randomUUID();
    await db.query("insert into auth.users values($1),($2)",[actorUser,crypto.randomUUID()]);
    await db.query("insert into organizations values($1),($2)",[orgA,orgB]);
    await db.query("insert into organization_memberships values($1,$2,$3,true,'administrator','Admin'),($4,$2,$5,true,'staff','Backup')",
      [actor,orgA,actorUser,backup,crypto.randomUUID()]);
    await db.query("insert into client_organizations values($1,$2,true),($3,$4,true)",[clientA,orgA,clientB,orgB]);
    const input={clientName:"Synthetic",serviceType:"bulk",direction:"domestic",cargoSummary:"Cargo",handlingRequirements:[],primaryOwnerId:actor,backupOwnerId:backup,
      stops:[{type:"pickup",name:"Depot",address:"Address"},{type:"delivery",name:"Site",address:"Address"}]};
    const job=(await db.query<{j:{id:string}}>("select create_operations_job($1,$2) j",[actor,input])).rows[0].j.id;
    await db.query("select command_operations_job($1,$2,1,'accept')",[actor,job]);
    await db.exec("grant usage on schema auth to authenticated; set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)",[actorUser]);
    await assert.rejects(db.query("select * from client_requests"),/permission denied/);
    await assert.rejects(db.query("select * from client_document_shares"),/permission denied/);
    await assert.rejects(db.query("select command_client_publication($1,'link_job',$2)",[actor,{jobId:job,clientId:clientB}]),/Client unavailable/);
    await db.query("select command_client_publication($1,'link_job',$2)",[actor,{jobId:job,clientId:clientA}]);
    await db.exec("set role service_role");
    assert.equal((await db.query<{client_organization_id:string}>("select client_organization_id from operations_jobs where id=$1",[job])).rows[0].client_organization_id,clientA);
  } finally { await db.close(); }
});
