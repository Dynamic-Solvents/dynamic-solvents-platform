import assert from "node:assert/strict";
import {readdir,readFile} from "node:fs/promises";
import {PGlite} from "@electric-sql/pglite";
import {pgcrypto} from "@electric-sql/pglite/contrib/pgcrypto";

const migrations=new URL("../../../supabase/migrations/", import.meta.url);
const db=new PGlite({extensions:{pgcrypto}});
const noProvider=/^20261004(?:004900|005250|010117|011250)_/;
try {
  await db.exec(`-- Synthetic local interfaces only. Not an Auth/Storage/server configuration.
create role anon; create role authenticated; create role service_role bypassrls;
 create schema extensions; create schema auth; create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,encrypted_password text,raw_user_meta_data jsonb,raw_app_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
 create schema storage; create function storage.foldername(text) returns text[] language sql as $$select string_to_array($1,'/')$$;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,owner uuid,owner_id text);
 grant usage on schema auth to authenticated;
 alter default privileges in schema public grant all on tables to anon,authenticated,service_role;
 alter default privileges in schema public grant usage on sequences to service_role;
`);
  for (const file of (await readdir(migrations)).sort().filter(file=>!noProvider.test(file))) {
    await db.exec(await readFile(new URL(file,migrations),"utf8"));
  }
  await db.exec(`
    create role synthetic_marketing_intake nologin noinherit nobypassrls;
    grant usage on schema public to synthetic_marketing_intake;
    grant execute on function public.submit_public_enquiry(jsonb,text,text,jsonb) to synthetic_marketing_intake;
  `);
  const tables=await db.query(`select n.nspname||'.'||c.relname name
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('public','private','auth','storage') and c.relkind in ('r','p','v','m','f')
      and has_schema_privilege('synthetic_marketing_intake',n.oid,'USAGE')
      and has_table_privilege('synthetic_marketing_intake',c.oid,'SELECT, INSERT, UPDATE, DELETE')
    order by name`);
  const routines=await db.query(`select n.nspname||'.'||p.proname name,
      p.prosecdef security_definer
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname in ('public','private','auth','storage') and p.prokind in ('f','p')
      and has_schema_privilege('synthetic_marketing_intake',n.oid,'USAGE')
      and has_function_privilege('synthetic_marketing_intake',p.oid,'EXECUTE')
    order by name`);
  const outside=routines.rows.filter(r=>r.name!=="public.submit_public_enquiry");
  const bypass=await db.query("select rolbypassrls from pg_roles where rolname='synthetic_marketing_intake'");
  assert.equal(bypass.rows[0].rolbypassrls,false);
  assert.equal(routines.rows.filter(r=>r.name==="public.submit_public_enquiry").length,1);
  assert.deepEqual(tables.rows,[]);
  assert.deepEqual(outside,[]);
  const enquiry={idempotencyKey:crypto.randomUUID(),kind:"contact",name:"Synthetic Reporter",email:"person@example.invalid",subject:"Synthetic test",message:"Public permission fixture only.",details:{}};
  await db.exec("set role synthetic_marketing_intake");
  let receipt;
  try {
    receipt=(await db.query("select public.submit_public_enquiry($1,$2,$3,$4) submitted",
      [enquiry,"c".repeat(64),"d".repeat(64),{to:"info@dynamicsolvents.co.za",template:"new-public-enquiry"}])).rows[0].submitted;
  } finally { await db.exec("reset role"); }
  assert.equal(receipt.status,"queued");
  const stored=await db.query("select count(*)::int n from public.enquiries where id=$1",[receipt.enquiry_id]);
  assert.equal(stored.rows[0].n,1);
  console.log("One approved public submission persisted and queued notifications with a non-login NOINHERIT, NOBYPASSRLS role. No provider called.");
  console.log(JSON.stringify({usableTables:tables.rows,otherCallableApplicationRoutines:outside,
    otherCallableSecurityDefiner:outside.filter(x=>x.security_definer).length},null,2));
  console.log("Metadata only: no unrelated routines invoked and no hosted connection.");
} finally {
  await db.close();
}
