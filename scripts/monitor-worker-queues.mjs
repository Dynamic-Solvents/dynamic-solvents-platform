// Emits aggregate queue health only; no recipient, enquiry or document content.
import { createClient } from "@supabase/supabase-js";

if (process.argv.includes("--help")) {
  console.log("Check stale worker queues, dead letters and escalation issues. Requires Supabase service credentials.");
} else {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Queue monitor configuration missing.");
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const cutoff = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
  const checks = [
    { name: "enquiry_email", table: "enquiry_notification_outbox", state: "status", time: "created_at", stale: ["pending", "failed", "processing"] },
    { name: "career_email", table: "career_email_outbox", state: "status", time: "created_at", stale: ["pending", "failed", "processing"] },
    { name: "operations_email", table: "notification_outbox", state: "status", time: "created_at", stale: ["pending", "failed", "processing"] },
    { name: "career_scans", table: "career_applications", state: "scan_status", time: "submitted_at", stale: ["quarantined"] },
    { name: "driver_scans", table: "driver_reports", state: "scan_status", time: "received_at", stale: ["quarantined"], filter: ["proof_path", "not_null"] },
    { name: "operations_scans", table: "source_documents", state: "scan_status", time: "created_at", stale: ["quarantined"], filter: ["idempotency_key", "operations:%"] },
    { name: "source_reports", table: "source_report_imports", state: "status", time: "created_at", stale: ["quarantined", "processing"] },
  ];
  let unhealthy = false;
  for (const check of checks) {
    let query = client.from(check.table).select("id", { count: "exact", head: true }).in(check.state, check.stale).lt(check.time, cutoff);
    if (check.filter?.[1] === "not_null") query = query.not(check.filter[0], "is", null);
    else if (check.filter) query = query.like(check.filter[0], check.filter[1]);
    const stale = await query;
    const dead = check.stale.includes("pending") ? await client.from(check.table).select("id", { count: "exact", head: true }).eq(check.state, "dead_letter") : null;
    if (stale.error || dead?.error) throw new Error(`Queue health query failed: ${check.name}`);
    const row = { queue: check.name, stale: stale.count ?? 0, deadLetters: dead?.count ?? 0 };
    console.log(JSON.stringify(row));
    if (row.stale || row.deadLetters) unhealthy = true;
  }
  const issues = await client.from("phase4_escalation_issues").select("id", { count: "exact", head: true }).gte("created_at", cutoff);
  if (issues.error) throw new Error("Escalation health query failed.");
  console.log(JSON.stringify({ queue: "escalation_issues", recent: issues.count ?? 0 }));
  if (issues.count) unhealthy = true;
  if (unhealthy) process.exitCode = 1;
}
