import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("invitation scheduler provisions once without exposing its token and denies browser invocation", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema vault; create schema private; create schema net;
      create table vault.secrets(name text unique,decrypted_secret text);
      create view vault.decrypted_secrets as select * from vault.secrets;
      create function vault.create_secret(token text,secret_name text,description text) returns void language sql as $$insert into vault.secrets values(secret_name,token)$$;
      create function net.http_post(url text,headers jsonb,body jsonb,timeout_milliseconds integer) returns bigint language sql as $$select 1::bigint$$;`);
    await db.exec(await readFile(new URL("../supabase/migrations/20261006173000_access_invitation_scheduler.sql", import.meta.url), "utf8"));
    const getDigest = async () => (await db.query<{ digest: string }>("select public.provision_access_invitation_worker() digest")).rows[0].digest;
    const first = await getDigest();
    assert.match(first, /^[a-f0-9]{64}$/);
    assert.equal(await getDigest(), first, "repeating setup cannot silently rotate a deployed worker's credential");
    assert.equal((await db.query<{ count: number }>("select count(*)::integer count from vault.secrets")).rows[0].count, 1);
    await db.exec("set role authenticated");
    await assert.rejects(getDigest(), /permission denied/);
    await assert.rejects(db.query("select private.invoke_access_invitation_worker()"), /permission denied/);
    await db.exec("reset role; set role service_role");
    assert.equal(await getDigest(), first);
    await assert.rejects(db.query("select private.invoke_access_invitation_worker()"), /permission denied/);
  } finally { await db.close(); }
});
