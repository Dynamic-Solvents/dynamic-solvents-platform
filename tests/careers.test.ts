import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { parseApplicant, parseVacancy, parseCv } from "../lib/careers/validation";

test("careers input and PDF validation", async () => {
  assert.throws(() => parseVacancy({ title: "X" }), /required fields/);
  assert.throws(() => parseApplicant({ name: "Test", email: "bad", phone: "12345", consent: true }), /email/);
  assert.throws(() => parseApplicant({ name: "Test", email: "test@example.test", phone: "12345", consent: false }), /privacy/);
  await assert.rejects(parseCv(new File(["not a PDF"], "cv.pdf", { type: "application/pdf" })), /valid PDF/);
  assert.equal((await parseCv(new File(["%PDF-1.7\n"], "cv.pdf", { type: "application/pdf" }))).length, 9);
});

test("careers SQL keeps applicants private and serialises closure with submission", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create schema private; create schema storage;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table public.organization_memberships(id uuid primary key,user_id uuid,is_active boolean,role text);`);
    await db.exec(await readFile(new URL("../supabase/migrations/20260922130000_careers.sql", import.meta.url), "utf8"));
    const actor = crypto.randomUUID(), member = crypto.randomUUID(), vacancy = crypto.randomUUID();
    await db.query("insert into organization_memberships values($1,$2,true,'administrator')", [member, actor]);
    const payload = { title: "Fleet coordinator", location: "Durban", employmentType: "Full time", description: "Coordinate safe movement and handovers.", requirements: "Transport experience", closingDate: null };
    const created = await db.query<{ id: string }>("select command_career_vacancy($1,null,null,'create',$2) id", [actor, payload]);
    const id = created.rows[0].id;
    await db.query("select command_career_vacancy($1,$2,1,'publish','{}')", [actor, id]);
    await db.exec("set role anon");
    const publicVacancies = await db.query<{ title: string }>("select title from published_career_vacancies");
    assert.equal(publicVacancies.rows[0].title, "Fleet coordinator");
    await assert.rejects(db.query("select * from career_applications"), /permission denied/);
    await db.exec("reset role");
    await assert.rejects(db.query("select command_career_vacancy($1,$2,1,'close','{}')", [actor, id]), /vacancy changed/);
    const application = await db.query<{ id: string }>("select submit_career_application($1,'Test Applicant','test@example.test','123456789',null,$2,$3) id", [id, `${id}/${vacancy}.pdf`, "a".repeat(64)]);
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from career_email_outbox")).rows[0].n, 1);
    const claimed = await db.query<{ id: string; lease_token: string }>("select id,lease_token from claim_career_acknowledgements(2)");
    assert.equal(claimed.rows.length, 1);
    assert.equal((await db.query("select * from claim_career_acknowledgements(2)")).rows.length, 0);
    await assert.rejects(db.query("select finish_career_acknowledgement($1,$2,true)", [claimed.rows[0].id, crypto.randomUUID()]), /lease expired/);
    await db.query("select finish_career_acknowledgement($1,$2,true)", [claimed.rows[0].id, claimed.rows[0].lease_token]);
    await assert.rejects(db.query("select update_career_application_stage($1,$2,'hired')", [crypto.randomUUID(), application.rows[0].id]), /admin required/);
    await assert.rejects(db.query("select record_career_cv_scan($1,$2,true,'scanner')", [application.rows[0].id, "b".repeat(64)]), /scan target missing/);
    await db.query("select record_career_cv_scan($1,$2,true,'scanner')", [application.rows[0].id, "a".repeat(64)]);
    await db.query("select command_career_vacancy($1,$2,2,'close','{}')", [actor, id]);
    await assert.rejects(db.query("select submit_career_application($1,'New Applicant','new@example.test','123456789',null,$2,$3)", [id, `${id}/${crypto.randomUUID()}.pdf`, "a".repeat(64)]), /vacancy closed/);
    await db.exec("set role anon");
    assert.equal((await db.query<{ n: number }>("select count(*)::int n from published_career_vacancies")).rows[0].n, 0);
    await assert.rejects(db.query("select * from career_applications"), /permission denied/);
    await assert.rejects(db.query("select * from career_email_outbox"), /permission denied/);
  } finally { await db.close(); }
});
