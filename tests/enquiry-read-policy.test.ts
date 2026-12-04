import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

// An isolated PostgreSQL role fixture exercises the actual old/new policies and
// the existing MFA helper, including the protected table that caused the failure.
test("enquiry staff/assignment/cover reads work without exposing triage configuration", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema private;
      create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
      create function auth.uid() returns uuid language sql stable as $$ select (auth.jwt()->>'sub')::uuid $$;
      grant usage on schema auth,private to authenticated;
      create type public.portal_role as enum('administrator','portal_admin','director_manager','operations_controller','staff');
      create table organization_memberships(id uuid primary key,organization_id uuid,user_id uuid,role public.portal_role,is_active boolean default true);
      create table enquiry_triage_config(organization_id uuid primary key,cover_membership_id uuid,cover_from timestamptz,cover_until timestamptz);
      create table enquiries(id uuid primary key,organization_id uuid,assigned_membership_id uuid);
      alter table organization_memberships enable row level security;
      alter table enquiries enable row level security;
      alter table enquiry_triage_config enable row level security;
      grant select on organization_memberships,enquiries to authenticated;
      revoke all on enquiry_triage_config from public,anon,authenticated;
      create policy member_own on organization_memberships for select to authenticated using(user_id=auth.uid());`);
    const mfa = await readFile(new URL("../supabase/migrations/20260924000200_privileged_mfa.sql", import.meta.url), "utf8");
    await db.exec(mfa.slice(0,mfa.indexOf("$$;")+3));
    await db.exec("revoke all on function private.has_org_role(uuid,public.portal_role[]) from public; grant execute on function private.has_org_role(uuid,public.portal_role[]) to authenticated;");
    const old = await readFile(new URL("../supabase/migrations/20260924001000_enquiry_triage_settings.sql", import.meta.url), "utf8");
    await db.exec(old.slice(old.indexOf("create policy enquiries_scoped_read")));
    const org=crypto.randomUUID(),otherOrg=crypto.randomUUID();
    const admin=crypto.randomUUID(),assignee=crypto.randomUUID(),cover=crypto.randomUUID(),stranger=crypto.randomUUID();
    const adminMember=crypto.randomUUID(),assignedMember=crypto.randomUUID(),coverMember=crypto.randomUUID();
    const first=crypto.randomUUID(),assigned=crypto.randomUUID(),foreign=crypto.randomUUID();
    await db.query("insert into organization_memberships values($1,$2,$3,'administrator',true),($4,$2,$5,'operations_controller',true),($6,$2,$7,'staff',true)",[adminMember,org,admin,assignedMember,assignee,coverMember,cover]);
    await db.query("insert into enquiries values($1,$2,null),($3,$2,$4),($5,$6,null)",[first,org,assigned,assignedMember,foreign,otherOrg]);
    await db.query("insert into enquiry_triage_config values($1,$2,now()-interval '1 day',now()+interval '1 day')",[org,coverMember]);
    async function readAs(user: string|null, aal: string = "aal2") {
      await db.query("select set_config('request.jwt.claims',$1,false)",[JSON.stringify({sub:user,role:"authenticated",aal})]);
      await db.exec("set role authenticated");
      try { return (await db.query<{id:string}>("select id from enquiries order by id")).rows.map(r=>r.id).sort(); }
      finally {await db.exec("reset role");}
    }
    await assert.rejects(readAs(admin),/permission denied for table enquiry_triage_config/);
    await db.exec(await readFile(new URL("../supabase/migrations/20261003184232_enquiry_cover_read.sql",import.meta.url),"utf8"));
    assert.deepEqual(await readAs(admin),[first,assigned].sort());
    assert.deepEqual(await readAs(admin,"aal1"),[]);
    assert.deepEqual(await readAs(assignee),[assigned]);
    assert.deepEqual(await readAs(cover),[first,assigned].sort());
    assert.deepEqual(await readAs(stranger),[]);
    assert.deepEqual(await readAs(null),[]);
    await db.query("update enquiry_triage_config set cover_until=now()-interval '1 second'");
    assert.deepEqual(await readAs(cover),[]);
    await db.query("update enquiry_triage_config set cover_from=now()+interval '1 day',cover_until=now()+interval '2 days'");
    assert.deepEqual(await readAs(cover),[]);
    await db.query("update enquiry_triage_config set cover_from=now()-interval '1 day',cover_until=now()+interval '1 day'");
    await db.query("update organization_memberships set is_active=false where id=$1",[coverMember]);
    assert.deepEqual(await readAs(cover),[]);
    await db.exec("set role authenticated");
    await assert.rejects(db.query("select * from enquiry_triage_config"),/permission denied/);
    await db.exec("reset role; set role anon");
    await assert.rejects(db.query("select * from enquiries"),/permission denied/);
    await db.exec("reset role");
    const permission=(await db.query<{can_read:boolean;anon_execute:boolean}>("select has_table_privilege('authenticated','public.enquiry_triage_config','select') can_read,has_function_privilege('anon','private.is_current_enquiry_cover(uuid)','execute') anon_execute")).rows[0];
    assert.deepEqual(permission,{can_read:false,anon_execute:false});
  } finally {await db.close();}
});
