import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

export const canonicalPlatformSql = `create role anon; create role authenticated; create role service_role bypassrls;
      create schema auth; create schema storage; create schema extensions;
      create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz, encrypted_password text);
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
      create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('aal',current_setting('request.jwt.claim.aal',true))$$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid primary key,bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant usage on schema auth,storage to authenticated,service_role;`;

// Execute current access migrations over the historical schema. Hosted Auth/Storage/cron are represented by
// the minimum platform schema; no live database is contacted by this test.
export async function canonicalRoleDatabase({ applyCanonical = true, through = "20261017120100_canonical_workspace_access.sql" } = {}) {
  const db = new PGlite();
  try {
    await db.exec(canonicalPlatformSql);
    const root = new URL("../../supabase/migrations/", import.meta.url);
    for (const file of (await readdir(root)).sort()) {
      if (!file.endsWith(".sql") || file > through || /scheduler|schedule|sender_verif/.test(file)) continue;
      if (!applyCanonical && file === "20261017120100_canonical_workspace_access.sql") continue;
      let sql = (await readFile(new URL(file, root), "utf8")).replace("create extension if not exists pgcrypto with schema extensions;", "");
      // Existing history declares this column twice. Reconcile the historical
      // fixture only; the canonical migrations themselves execute unchanged.
      if (file === "20260924000300_enquiry_lifecycle.sql") sql = sql.replace("add column payload_fingerprint text", "add column if not exists payload_fingerprint text");
      try { await db.exec(sql); } catch (cause) { throw new Error(`Migration ${file} failed`, { cause }); }
    }
    return db;
  } catch (error) { await db.close(); throw error; }
}

