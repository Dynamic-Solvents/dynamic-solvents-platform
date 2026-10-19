// Aggregate health only. Never log rows, personal data, or error response bodies.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { countRows, documentQueues } from "./check-document-queues.mjs";

const emailQueues = [
  { name: "enquiry_email", table: "enquiry_notification_outbox", time: "created_at" },
  { name: "customer_confirmation_email", table: "enquiry_customer_outbox", time: "created_at" },
  { name: "enquiry_reminder_email", table: "enquiry_reminder_outbox", time: "available_at" },
  { name: "career_email", table: "career_email_outbox", time: "created_at" },
  { name: "operations_email", table: "notification_outbox", time: "created_at" },
];
const documentTimes = { instruction_drafts: "created_at", driver_scans: "received_at", career_scans: "submitted_at", operations_scans: "created_at", source_reports: "created_at" };

export async function monitorQueues(baseUrl, key, now = Date.now(), fetcher = fetch) {
  const cutoff = new Date(now - 2 * 60 * 60 * 1000).toISOString();
  const rows = [];
  for (const queue of documentQueues) {
    const stale = await countRows(baseUrl, key, queue.table, { ...queue.filters, [documentTimes[queue.name]]: `lt.${cutoff}` }, fetcher);
    rows.push({ queue: queue.name, stale, deadLetters: 0 });
  }
  rows.push({ queue: "source_reports_processing", stale: await countRows(baseUrl, key, "source_report_imports", { status: "eq.processing", updated_at: `lt.${cutoff}` }, fetcher), deadLetters: 0 });
  for (const queue of emailQueues) {
    const stale = await countRows(baseUrl, key, queue.table, { status: "in.(pending,failed,processing)", [queue.time]: `lt.${cutoff}` }, fetcher);
    const deadLetters = await countRows(baseUrl, key, queue.table, { status: "eq.dead_letter" }, fetcher);
    rows.push({ queue: queue.name, stale, deadLetters });
  }
  const invitationStale = await countRows(baseUrl, key, "staff_invitation_delivery", { delivery_status: "in.(queued,failed,processing)", available_at: `lt.${cutoff}` }, fetcher);
  const invitationDeadLetters = await countRows(baseUrl, key, "staff_invitation_delivery", { delivery_status: "eq.dead_letter" }, fetcher);
  rows.push({ queue: "staff_invitation_email", stale: invitationStale, deadLetters: invitationDeadLetters });
  const clientInvitationStale = await countRows(baseUrl, key, "client_invitation_delivery", { delivery_status: "in.(queued,failed,processing)", available_at: `lt.${cutoff}` }, fetcher);
  const clientInvitationDeadLetters = await countRows(baseUrl, key, "client_invitation_delivery", { delivery_status: "eq.dead_letter" }, fetcher);
  rows.push({ queue: "client_invitation_email", stale: clientInvitationStale, deadLetters: clientInvitationDeadLetters });
  const privateHealth=await fetcher(new URL("/rest/v1/rpc/workspace_delivery_health",baseUrl),{
    method:"POST",headers:{apikey:key,Authorization:`Bearer ${key}`,"Content-Type":"application/json"},body:"{}",signal:AbortSignal.timeout(15_000),
  });
  if(!privateHealth.ok)throw new Error("Private queue health unavailable.");
  const health=await privateHealth.json();
  if(!Array.isArray(health.rows)||health.rows.length!==2||health.rows.some(row=>!["workspace_update_email","outsourcing_email"].includes(row.queue)||!Number.isSafeInteger(row.stale)||row.stale<0||!Number.isSafeInteger(row.deadLetters)||row.deadLetters<0))throw new Error("Private queue health invalid.");
  rows.push(...health.rows);
  return { rows, unhealthy: rows.some((row) => row.stale > 0 || row.deadLetters > 0) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!baseUrl || !key || new URL(baseUrl).protocol !== "https:") throw new Error("Queue monitor configuration missing or insecure.");
  const result = await monitorQueues(baseUrl, key);
  for (const row of result.rows) console.log(JSON.stringify(row));
  if (result.unhealthy) process.exitCode = 1;
}
