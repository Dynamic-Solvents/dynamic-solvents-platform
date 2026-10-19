import assert from "node:assert/strict";
import { test } from "node:test";
import { checkDocumentQueues, countRows } from "../scripts/check-document-queues.mjs";
import { monitorQueues } from "../scripts/monitor-worker-queues.mjs";
import { jobs, runWorkerCycle } from "../scripts/run-worker-cycle.mjs";

const endpoint = "https://project.supabase.co";

test("empty document queues skip scanner work and query all four queues", async () => {
  const seen = [];
  const fetcher = async (url, options) => {
    seen.push({ url: new URL(url), options });
    return { ok: true, headers: new Headers({ "content-range": "*/0" }) };
  };
  const result = await checkDocumentQueues(endpoint, "secret", fetcher);
  assert.equal(result.hasWork, false);
  assert.equal(seen.length, 5);
  assert.ok(seen.every(({ options }) => options.method === "HEAD" && options.headers.Prefer === "count=exact"));
  assert.equal(seen[2].url.searchParams.get("idempotency_key"), "like.operations:*");
  assert.equal(seen[0].url.searchParams.get("proof_path"), "not.is.null");
});

test("one quarantined report enables work and count failures fail closed", async () => {
  const fetcher = async (url) => ({ ok: true, headers: new Headers({ "content-range": url.pathname.endsWith("source_report_imports") ? "0-0/1" : "*/0" }) });
  assert.equal((await checkDocumentQueues(endpoint, "secret", fetcher)).hasWork, true);
  await assert.rejects(countRows(endpoint, "secret", "driver_reports", {}, async () => ({ ok: false, status: 503 })), /Queue count failed/);
  await assert.rejects(countRows(endpoint, "secret", "driver_reports", {}, async () => ({ ok: true, headers: new Headers() })), /Queue count missing/);
});

test("document cycle excludes email jobs and continues after a failed scanner", () => {
  const called = [];
  const failures = runWorkerCycle((command, args, options) => {
    called.push({ command, args, options });
    return { status: called.length === 2 ? 1 : 0 };
  });
  assert.equal(failures, 1);
  assert.equal(called.length, 5);
  assert.deepEqual(jobs.map((job) => job.name), ["driver_scans", "career_scans", "operations_scans", "instruction_drafts", "source_reports"]);
  assert.ok(called.every(({ options }) => options.shell === false && options.timeout <= 420_000));
  assert.ok(called[3].args.includes("tsx"));
});

test("monitor reports stale documents and email dead letters in aggregate", async () => {
  const fetcher = async (url) => {
    const query = new URL(url);
    if(query.pathname.includes("/rpc/"))return {ok:true,json:async()=>({rows:[{queue:"workspace_update_email",stale:0,deadLetters:1},{queue:"outsourcing_email",stale:0,deadLetters:0}]})};
    const count = query.pathname.endsWith("career_email_outbox") && query.searchParams.get("status") === "eq.dead_letter" ? 2 : 0;
    return { ok: true, headers: new Headers({ "content-range": `*/${count}` }) };
  };
  const result = await monitorQueues(endpoint, "secret", Date.parse("2026-09-24T12:00:00Z"), fetcher);
  assert.equal(result.unhealthy, true);
  assert.deepEqual(result.rows.find((row) => row.queue === "career_email"), { queue: "career_email", stale: 0, deadLetters: 2 });
  assert.ok(result.rows.some((row) => row.queue === "source_reports_processing"));
  assert.equal(result.rows.find(row=>row.queue==="workspace_update_email").deadLetters,1);
});
