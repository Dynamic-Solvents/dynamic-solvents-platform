import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import test from "node:test";
import { submissionSchemaSql } from "./support/submission-fixture";
import { clientInvitationSchemaSql } from "./support/client-invitation-fixture";

const container = process.env.SUBMISSION_POSTGRES_CONTAINER;

function query(sql: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const process = spawn("docker", ["exec", "-i", container!, "psql", "-U", "postgres", "-X", "-qAt", "-v", "ON_ERROR_STOP=1"]);
    let output = "", error = "";
    process.stdout.on("data", chunk => { output += String(chunk); });
    process.stderr.on("data", chunk => { error += String(chunk); });
    process.on("error", reject);
    process.on("close", code => code === 0 ? resolve(output.trim()) : reject(new Error(error || `psql exited ${code}`)));
    process.stdin.end(sql);
  });
}

function literal(value: unknown): string { return `'${String(value).replaceAll("'", "''")}'`; }
function jsonResult(output: string) {
  return JSON.parse(output.split("\n").find(line => line.startsWith("{"))!) as { replayed: boolean; job: { id: string } };
}
async function observe(sql: string) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (await query(sql) === "t") return;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error("Concurrent PostgreSQL request did not reach the expected lock state");
}

test("real PostgreSQL coordinates concurrent retries, waits for rollback, and commits one complete job", {
  skip: !container && "Set SUBMISSION_POSTGRES_CONTAINER to an empty isolated PostgreSQL Docker container",
}, async () => {
  await query(await submissionSchemaSql());
  const org = crypto.randomUUID(), user = crypto.randomUUID(), backupUser = crypto.randomUUID();
  const actor = crypto.randomUUID(), backup = crypto.randomUUID();
  await query(`insert into auth.users values(${literal(user)}),(${literal(backupUser)});
    insert into organizations values(${literal(org)});
    insert into organization_memberships values(${literal(actor)},${literal(org)},${literal(user)},true,'administrator','Admin'),
      (${literal(backup)},${literal(org)},${literal(backupUser)},true,'staff','Backup');`);
  const input = { clientName: "Concurrent test", serviceType: "bulk", direction: "domestic", cargoSummary: "Cargo",
    handlingRequirements: [], primaryOwnerId: actor, backupOwnerId: backup,
    stops: [{ type: "pickup", name: "Depot", address: "Address" }, { type: "delivery", name: "Site", address: "Address" }] };
  const submit = (key: string, payload = input) => `select submit_operations_job(${literal(actor)},${literal(key)},${literal(JSON.stringify(payload))}::jsonb);`;
  const lockHeld = "select exists(select 1 from pg_locks l join pg_stat_activity a on a.pid=l.pid where l.locktype='advisory' and l.granted and a.application_name='receipt-winner');";
  const retryWaiting = "select exists(select 1 from pg_stat_activity where application_name='receipt-retry' and wait_event='advisory');";
  const key = crypto.randomUUID();
  const winner = query(`set application_name='receipt-winner'; begin; ${submit(key)} select pg_sleep(2); commit;`);
  await observe(lockHeld);
  const retry = query(`set application_name='receipt-retry'; ${submit(key)}`);
  await observe(retryWaiting);
  const [first, replay] = (await Promise.all([winner, retry])).map(jsonResult);
  assert.equal(first.replayed, false); assert.equal(replay.replayed, true); assert.equal(first.job.id, replay.job.id);
  await assert.rejects(query(submit(key, { ...input, cargoSummary: "Different cargo" })), /Submission input conflict/);
  assert.deepEqual(JSON.parse(await query(`select jsonb_build_object('jobs',(select count(*) from operations_jobs),
    'movements',(select count(*) from operations_movements),'stops',(select count(*) from operations_stops),
    'audits',(select count(*) from audit_events),'receipts',(select count(*) from private.submission_receipts));`)),
    { jobs: 1, movements: 1, stops: 2, audits: 1, receipts: 1 });
  const rolledBackKey = crypto.randomUUID();
  const rolledBack = query(`set application_name='receipt-winner'; begin; ${submit(rolledBackKey)} select pg_sleep(2); rollback;`);
  await observe(lockHeld);
  const recovered = query(`set application_name='receipt-retry'; ${submit(rolledBackKey)}`);
  await observe(retryWaiting);
  const [, replacement] = await Promise.all([rolledBack, recovered]);
  assert.equal(jsonResult(replacement).replayed, false, "an aborted winner must not leave a completed receipt");
  assert.equal(await query("select count(*) from private.submission_receipts;"), "2");
  assert.equal(await query("select count(*) from operations_jobs;"), "2");

  // Use the actual invitation migration in the same isolated engine, including
  // its foundation constraints and concurrent cross-request finalization.
  await query(await clientInvitationSchemaSql());
  const client = crypto.randomUUID(), invitedUser = crypto.randomUUID(), invitationKey = crypto.randomUUID();
  await query(`insert into client_organizations values(${literal(client)},${literal(org)},true);
    insert into auth.users(id,email) values(${literal(invitedUser)},'new@example.test');`);
  const reservation = JSON.parse(await query(`select reserve_client_invitation_generation(${literal(actor)},${literal(invitationKey)},${literal(client)},'new@example.test','viewer');`)) as { lease: string };
  const finalize = `select finalize_client_invitation_generation(${literal(actor)},${literal(invitationKey)},${literal(client)},'new@example.test','viewer',${literal(invitedUser)},false,'hash','invite',${literal(reservation.lease)});`;
  const finalizer = query(`set application_name='receipt-winner'; begin; ${finalize} select pg_sleep(1); commit;`);
  await observe(lockHeld);
  const finalizerRetry = query(`set application_name='receipt-retry'; ${finalize}`);
  await observe("select exists(select 1 from pg_stat_activity where application_name='receipt-retry' and wait_event_type='Lock');");
  const invitationResults = (await Promise.all([finalizer, finalizerRetry])).map(output =>
    JSON.parse(output.split("\n").find(line => line.startsWith("{"))!) as { replayed: boolean; id: string });
  assert.equal(invitationResults[0].replayed, false); assert.equal(invitationResults[1].replayed, true);
  assert.equal(invitationResults[0].id, invitationResults[1].id);
  assert.equal(await query("select count(*) from client_invitation_delivery;"), "1");
  assert.equal(await query("select count(*) from client_invitations;"), "1");
  assert.equal(await query(`select count(*) from client_memberships where user_id=${literal(invitedUser)};`), "1");
  assert.equal(await query("select count(*) from audit_events where event_type='client.invitation_queued';"), "1");
  const delivery = JSON.parse(await query("select row_to_json(d) from claim_client_invitation_delivery() d;")) as { id: string; lease_token: string };
  await query(`update client_memberships set is_active=false,revoked_at=now() where user_id=${literal(invitedUser)};`);
  assert.equal(await query(`select validate_client_invitation_delivery(${literal(delivery.id)},${literal(delivery.lease_token)});`), "f");
  assert.equal(await query(`select finish_client_invitation_delivery(${literal(delivery.id)},${literal(delivery.lease_token)},true,'provider');`), "f");
  await query(finalize);
  assert.equal(await query(`select is_active from client_memberships where user_id=${literal(invitedUser)};`), "f");
});
