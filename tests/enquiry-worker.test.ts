import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("enquiry outbox claims once, recovers expired leases, retries, and dead letters", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create table public.enquiries(id uuid primary key, kind text, subject text, created_at timestamptz);
      create table public.enquiry_notification_outbox(
        id uuid primary key, enquiry_id uuid not null references public.enquiries(id), recipient text not null,
        template text not null, status text not null default 'pending', attempts integer not null default 0,
        available_at timestamptz not null default now(), last_error text, created_at timestamptz not null default now(), sent_at timestamptz
      );`);
    await db.exec(await readFile(new URL("../supabase/migrations/20260923020000_enquiry_workers.sql", import.meta.url), "utf8"));
    const id = crypto.randomUUID(), enquiry = crypto.randomUUID();
    await db.query("insert into enquiries values($1,'contact','Test subject',now())", [enquiry]);
    await db.query("insert into enquiry_notification_outbox(id,enquiry_id,recipient,template) values($1,$2,'info@dynamicsolvents.co.za','new-public-enquiry')", [id, enquiry]);
    const claims = await Promise.all([
      db.query<{ id: string; lease_token: string }>("select * from claim_enquiry_notifications(20)"),
      db.query<{ id: string; lease_token: string }>("select * from claim_enquiry_notifications(20)"),
    ]);
    assert.equal(claims.reduce((count, claim) => count + claim.rows.length, 0), 1);
    const first = claims.find(claim => claim.rows.length === 1)!;
    assert.equal((await db.query("select * from claim_enquiry_notifications(20)")).rows.length, 0);
    await assert.rejects(db.query("select finish_enquiry_notification($1,$2,false)", [id, crypto.randomUUID()]), /lease expired/);
    await db.query("update enquiry_notification_outbox set lease_until=now()-interval '1 second' where id=$1", [id]);
    const recovered = await db.query<{ lease_token: string }>("select lease_token from claim_enquiry_notifications(20)");
    assert.equal(recovered.rows.length, 1);
    assert.notEqual(recovered.rows[0].lease_token, first.rows[0].lease_token);
    await db.query("select finish_enquiry_notification($1,$2,false)", [id, recovered.rows[0].lease_token]);
    assert.equal((await db.query<{ status: string }>("select status from enquiry_notification_outbox where id=$1", [id])).rows[0].status, "failed");
    await db.query("update enquiry_notification_outbox set attempts=7,available_at=now()-interval '1 second' where id=$1", [id]);
    const last = await db.query<{ lease_token: string }>("select lease_token from claim_enquiry_notifications(20)");
    await db.query("select finish_enquiry_notification($1,$2,false)", [id, last.rows[0].lease_token]);
    assert.equal((await db.query<{ status: string }>("select status from enquiry_notification_outbox where id=$1", [id])).rows[0].status, "dead_letter");
    const sentId = crypto.randomUUID(), sentEnquiry = crypto.randomUUID();
    await db.query("insert into enquiries values($1,'quote','Second subject',now())", [sentEnquiry]);
    await db.query("insert into enquiry_notification_outbox(id,enquiry_id,recipient,template) values($1,$2,'info@dynamicsolvents.co.za','new-public-enquiry')", [sentId, sentEnquiry]);
    const sentClaim = await db.query<{ lease_token: string }>("select lease_token from claim_enquiry_notifications(20)");
    await db.query("select finish_enquiry_notification($1,$2,true)", [sentId, sentClaim.rows[0].lease_token]);
    assert.equal((await db.query<{ status: string }>("select status from enquiry_notification_outbox where id=$1", [sentId])).rows[0].status, "sent");
    assert.equal((await db.query("select * from claim_enquiry_notifications(20)")).rows.length, 0);
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from enquiry_notification_outbox"), /permission denied/);
    await assert.rejects(db.query("select * from claim_enquiry_notifications(20)"), /permission denied/);
  } finally { await db.close(); }
});

test("customer confirmation is atomic, unique, new-only and privately leased with retries", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create table enquiries(id uuid primary key, kind text, subject text, email text);
      insert into enquiries values(gen_random_uuid(),'contact','Historical','old@example.test');`);
    await db.exec(await readFile(new URL("../supabase/migrations/20261004010000_customer_enquiry_confirmations.sql", import.meta.url), "utf8"));
    assert.equal((await db.query("select * from enquiry_customer_outbox")).rows.length, 0);
    const enquiry = crypto.randomUUID();
    await db.query("insert into enquiries values($1,'quote','Private','customer@example.test') on conflict do nothing", [enquiry]);
    await db.query("insert into enquiries values($1,'quote','Private','customer@example.test') on conflict do nothing", [enquiry]);
    assert.equal((await db.query("select * from enquiry_customer_outbox")).rows.length, 1);
    const claim = (await db.query<{id:string;lease_token:string;recipient:string}>("select * from claim_customer_enquiry_confirmations(4)")).rows[0];
    assert.equal(claim.recipient, "customer@example.test");
    assert.equal((await db.query("select * from claim_customer_enquiry_confirmations(4)")).rows.length, 0);
    await assert.rejects(db.query("select finish_customer_enquiry_confirmation($1,$2,true)", [claim.id, crypto.randomUUID()]), /lease expired/);
    await db.query("select finish_customer_enquiry_confirmation($1,$2,false)", [claim.id, claim.lease_token]);
    assert.equal((await db.query<{status:string}>("select status from enquiry_customer_outbox")).rows[0].status, "failed");
    await db.exec("update enquiry_customer_outbox set available_at=now()-interval '1 second'");
    const retry = (await db.query<{id:string;lease_token:string}>("select * from claim_customer_enquiry_confirmations(4)")).rows[0];
    await db.query("select finish_customer_enquiry_confirmation($1,$2,true)", [retry.id,retry.lease_token]);
    assert.equal((await db.query("select * from claim_customer_enquiry_confirmations(4)")).rows.length, 0);
    await db.exec("begin");
    await db.query("insert into enquiries values($1,'contact','Rollback','rollback@example.test')", [crypto.randomUUID()]);
    await db.exec("rollback");
    assert.equal((await db.query("select * from enquiry_customer_outbox")).rows.length, 1);
    await db.exec("set role anon");
    await assert.rejects(db.query("select * from enquiry_customer_outbox"), /permission denied/);
    await assert.rejects(db.query("select * from claim_customer_enquiry_confirmations(4)"), /permission denied/);
  } finally { await db.close(); }
});
