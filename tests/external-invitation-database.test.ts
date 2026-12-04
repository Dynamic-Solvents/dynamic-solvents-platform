import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("external invitation grant and delivery reservation are atomic and retry-stable", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create type public.portal_role as enum ('administrator','staff','driver','subcontractor');
      create table auth.users(id uuid primary key);
      create table public.organizations(id uuid primary key);
      create table public.organization_memberships(id uuid primary key,organization_id uuid,is_active boolean,role public.portal_role);
      create table public.staff_invitations(organization_id uuid,canonical_email text,invited_user_id uuid,status text,
        unique(organization_id,canonical_email));
      create function public.grant_external_membership(uuid,uuid,text,public.portal_role,text,boolean,uuid)
      returns void language plpgsql as $$begin
        insert into public.staff_invitations values(
          (select organization_id from public.organization_memberships where id=$1),$3,$2,
          case when $6 then 'accepted' else 'pending' end);
      end$$;
      create function public.grant_staff_membership(uuid,uuid,text,public.portal_role,boolean,uuid)
      returns void language plpgsql as $$begin
        insert into public.staff_invitations values(
          (select organization_id from public.organization_memberships where id=$1),$3,$2,
          case when $5 then 'accepted' else 'pending' end);
      end$$;`);
    for (const file of ["20260924000700_invitation_delivery.sql", "20260924000800_external_invitation_delivery.sql", "20260924000900_invitation_generation.sql"])
      await db.exec(await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), "utf8"));
    const org=crypto.randomUUID(), actor=crypto.randomUUID(), user=crypto.randomUUID(), requestId=crypto.randomUUID();
    await db.query("insert into organizations values($1)",[org]);
    await db.query("insert into organization_memberships values($1,$2,true,'administrator')",[actor,org]);
    await db.query("insert into auth.users values($1)",[user]);
    const reserve="select reserve_invitation_generation($1,$2,$3::portal_role,$4,$5) value";
    const first=await db.query<{value:{state:string;lease:string}}>(reserve,[actor,"person@example.test","subcontractor","A Person",requestId]);
    assert.equal(first.rows[0].value.state,"acquired");
    assert.equal((await db.query<{value:{state:string}}>(reserve,[actor,"person@example.test","subcontractor","A Person",requestId])).rows[0].value.state,"busy");
    assert.equal((await db.query<{value:{state:string}}>(reserve,[actor,"person@example.test","subcontractor","A Person",crypto.randomUUID()])).rows[0].value.state,"busy");
    const args=[actor,user,"person@example.test","subcontractor","A Person",false,requestId,"private-token","invite"];
    const invoke="select finalize_external_invitation_generation($1,$2,$3,$4::portal_role,$5,$6,$7,$8,$9,$10)";
    await db.query(invoke,[...args,first.rows[0].value.lease]);
    assert.equal((await db.query<{value:{state:string}}>(reserve,[actor,"person@example.test","subcontractor","A Person",requestId])).rows[0].value.state,"queued");
    assert.equal((await db.query<{n:number}>("select count(*)::int n from staff_invitation_delivery")).rows[0].n,1);
    await assert.rejects(db.query(invoke,[...args,crypto.randomUUID()]),/lease expired/i);
    await assert.rejects(db.query(reserve,[actor,"person@example.test","subcontractor","Other Name",requestId]),/conflict/i);
    const claimed=await db.query<{id:string;token_hash:string;lease_token:string}>("select id,token_hash,lease_token from claim_staff_invitation_delivery(1)");
    assert.equal(claimed.rows.length,1);
    assert.equal(claimed.rows[0].token_hash,"private-token");
    await db.query("select finish_staff_invitation_delivery($1,$2,true,'provider-id')",[claimed.rows[0].id,claimed.rows[0].lease_token]);
    assert.equal((await db.query<{status:string;token:string|null}>(
      "select delivery_status status,token_hash token from staff_invitation_delivery where request_id=$1",[requestId])).rows[0].token,null);
    const secondUser=crypto.randomUUID(), secondRequest=crypto.randomUUID();
    await db.query("insert into auth.users values($1)",[secondUser]);
    const second=await db.query<{value:{lease:string}}>(reserve,[actor,"second@example.test","subcontractor","Another Person",secondRequest]);
    await db.query(invoke,[actor,secondUser,"second@example.test","subcontractor","Another Person",false,secondRequest,"other-token","invite",second.rows[0].value.lease]);
    assert.equal((await db.query<{value:{state:string}}>(reserve,[actor,"second@example.test","subcontractor","Another Person",crypto.randomUUID()])).rows[0].value.state,"acquired");
    assert.equal((await db.query<{value:{state:string}}>(reserve,[actor,"second@example.test","subcontractor","Another Person",secondRequest])).rows[0].value.state,"superseded");
    const staffUser=crypto.randomUUID(), staffRequest=crypto.randomUUID();
    await db.query("insert into auth.users values($1)",[staffUser]);
    const staffLease=await db.query<{value:{lease:string}}>(reserve,[actor,"staff@example.test","staff",null,staffRequest]);
    await db.query("select finalize_staff_invitation_generation($1,$2,$3,$4::portal_role,$5,$6,$7,$8,$9)",
      [actor,staffUser,"staff@example.test","staff",false,staffRequest,"staff-token","invite",staffLease.rows[0].value.lease]);
    assert.equal((await db.query<{n:number}>("select count(*)::int n from staff_invitation_delivery where request_id=$1",[staffRequest])).rows[0].n,1);
  } finally { await db.close(); }
});
