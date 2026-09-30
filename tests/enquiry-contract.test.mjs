import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), "utf8");

test("public forms submit to the server and expose accessible status", async () => {
  const source = await read("app/enquiry-form.tsx");
  assert.match(source, /fetch\("\/api\/enquiries"/);
  assert.match(source, /role="status"/);
  assert.match(source, /fieldErrors/);
  assert.match(source, /aria-invalid/);
  assert.match(source, /aria-describedby/);
  assert.match(source, /name="website"/);
  assert.match(source, /consent: entries\.consent === "on"/);
  assert.doesNotMatch(source, /Preview only/);
});

test("enquiry endpoint is compatible with Worker Web Crypto", async () => {
  const [source, fingerprint, limitedJson] = await Promise.all([
    read("app/api/enquiries/route.ts"),
    read("lib/enquiries/fingerprint.ts"),
    read("lib/enquiries/read-limited-json.ts"),
  ]);

  assert.match(source, /headers\.get\("origin"\)/);
  assert.match(fingerprint, /crypto\.subtle\.importKey/);
  assert.doesNotMatch(source, /node:crypto|runtime = "nodejs"/);
  assert.match(source, /p_payload_fingerprint/);
  assert.match(source, /IDEMPOTENCY_CONFLICT/);
  assert.match(source, /VALIDATION_ERROR/);
  assert.match(source, /RATE_LIMITED/);
  assert.match(source, /DEPENDENCY_ERROR/);
  assert.match(source, /fieldErrors: parsed\.fieldErrors/);
  assert.match(source, /readLimitedJson\(request, 16_384\)/);
  assert.match(limitedJson, /totalBytes > maxBytes/);
  assert.match(source, /enquiryId: result\.enquiry_id/);
  assert.match(source, /status: "queued"/);
});

test("enquiry migration denies anonymous table access and grants staff read access", async () => {
  const [sql, hardening] = await Promise.all([
    read("supabase/migrations/202609110003_enquiries.sql"),
    read("supabase/migrations/202609120003_security_advisor_hardening.sql"),
  ]);
  assert.match(sql, /alter table public\.enquiries enable row level security/i);
  assert.match(sql, /revoke all on public\.enquiries from anon, authenticated/i);
  assert.match(sql, /for select[\s\S]+organization_memberships/i);
  assert.match(hardening, /membership\.role::text in \('staff', 'portal_admin', 'administrator'\)/i);
  assert.match(sql, /unique \(idempotency_key\)/i);
  assert.match(sql, /payload_fingerprint text not null/i);
  assert.match(sql, /p_payload_fingerprint/i);
  assert.match(sql, /idempotency_conflict/i);
  assert.match(sql, /notification_outbox/i);
  assert.match(hardening, /to_regprocedure\('public\.rls_auto_enable\(\)'\)/i);
});
