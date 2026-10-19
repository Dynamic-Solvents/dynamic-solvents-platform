import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("phase-one migration keeps operational writes behind transactional commands", async () => {
  const sql = await readFile(new URL("supabase/migrations/202609220001_operations_phase_one.sql", root), "utf8");
  assert.match(sql, /create table public\.operations_jobs/i);
  assert.match(sql, /create table public\.operations_movements/i);
  assert.match(sql, /create table public\.operations_stops/i);
  assert.match(sql, /create or replace function public\.create_operations_job/i);
  assert.match(sql, /create or replace function public\.command_operations_job/i);
  assert.match(sql, /expected_version/i);
  assert.match(sql, /enable row level security/i);
  assert.match(sql, /grant execute[^;]+service_role/is);
  assert.doesNotMatch(sql, /grant (insert|update|delete)[^;]+authenticated/is);
});

test("operations API verifies staff and uses bounded service commands", async () => {
  const route = await readFile(new URL("app/api/operations/jobs/route.ts", root), "utf8");
  assert.match(route, /getStaffMembership/);
  assert.match(route, /parseCreateJobInput/);
  assert.match(route, /parseJobCommand/);
  assert.match(route, /submit_operations_job/);
  assert.match(route, /handleSubmission/);
  assert.match(route, /p_actor: identity.membership.id, p_submission_id: key/);
  assert.match(route, /submit_workspace_command/);
  assert.match(route, /submissionKey\(request\)/);
  const commands=await readFile(new URL("supabase/migrations/20261018061431_recoverable_workspace_commands.sql",root),"utf8");
  assert.match(commands,/public\.command_operations_job/);
  assert.match(commands,/private\.replay_submission/);
  assert.doesNotMatch(route, /SUPABASE_SERVICE_ROLE_KEY/);
});
