import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("direct privileged reads and publication RPC require an AAL2 JWT", async () => {
  const db = new PGlite();
  const org = crypto.randomUUID(), admin = crypto.randomUUID(), staff = crypto.randomUUID();
  try {
    await db.exec(`
      create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema private;
      create type public.portal_role as enum ('administrator','portal_admin','director_manager','staff');
      create table public.organization_memberships(id uuid, organization_id uuid, user_id uuid, is_active boolean, role public.portal_role);
      create table public.operations_jobs(organization_id uuid, label text);
      alter table public.operations_jobs enable row level security;
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('aal',current_setting('request.jwt.claim.aal',true))$$;
      create function private.has_org_role(uuid,public.portal_role[]) returns boolean language sql as $$select false$$;
      create function public.command_client_publication(uuid,text,jsonb) returns uuid language sql security definer as $$select $1$$;
      grant usage on schema auth, private to authenticated;
      grant select on public.operations_jobs to authenticated;
      grant execute on function public.command_client_publication(uuid,text,jsonb) to authenticated;
      create policy jobs_staff_read on public.operations_jobs to authenticated using (
        private.has_org_role(organization_id,array['administrator','staff']::public.portal_role[])
      );
    `);
    await db.exec(await readFile(new URL("../supabase/migrations/20260924000200_privileged_mfa.sql", import.meta.url), "utf8"));
    const adminMembership = crypto.randomUUID(), staffMembership = crypto.randomUUID();
    await db.query("insert into public.organization_memberships values($1,$2,$3,true,'administrator'),($4,$2,$5,true,'staff')", [adminMembership, org, admin, staffMembership, staff]);
    await db.query("insert into public.operations_jobs values($1,'visible only after MFA')", [org]);
    await db.exec("set role authenticated");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [admin]);
    await db.exec("select set_config('request.jwt.claim.aal','aal1',false)");
    assert.equal((await db.query("select * from public.operations_jobs")).rows.length, 0);
    await assert.rejects(db.query("select public.command_client_publication($1,'link_job','{}')", [adminMembership]), /Authenticator required/);
    await db.exec("select set_config('request.jwt.claim.aal','aal2',false)");
    assert.equal((await db.query("select * from public.operations_jobs")).rows.length, 1);
    assert.equal((await db.query<{ id: string }>("select public.command_client_publication($1,'link_job','{}') as id", [adminMembership])).rows[0].id, adminMembership);
    await assert.rejects(db.query("select public.command_client_publication($1,'link_job','{}')", [staffMembership]), /Staff access required/);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [staff]);
    await db.exec("select set_config('request.jwt.claim.aal','aal1',false)");
    assert.equal((await db.query("select * from public.operations_jobs")).rows.length, 1);
    assert.equal((await db.query<{ id: string }>("select public.command_client_publication($1,'link_job','{}') as id", [staffMembership])).rows[0].id, staffMembership);
  } finally { await db.close(); }
});
