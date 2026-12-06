// Lightweight queue check. Runs before installing Node dependencies or ClamAV.
import { appendFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const documentQueues = [
  { name: "driver_scans", table: "driver_reports", filters: { scan_status: "eq.quarantined", proof_path: "not.is.null" } },
  { name: "career_scans", table: "career_applications", filters: { scan_status: "eq.quarantined" } },
  { name: "operations_scans", table: "source_documents", filters: { source: "eq.upload", scan_status: "eq.quarantined", idempotency_key: "like.operations:*" } },
  { name: "instruction_drafts", table: "operations_instruction_drafts", filters: { status: "eq.awaiting_scan" } },
  { name: "source_reports", table: "source_report_imports", filters: { status: "eq.quarantined" } },
];

export async function countRows(baseUrl, key, table, filters, fetcher = fetch) {
  const url = new URL(`/rest/v1/${table}`, baseUrl);
  url.searchParams.set("select", "id");
  for (const [column, value] of Object.entries(filters)) url.searchParams.set(column, value);
  const response = await fetcher(url, {
    method: "HEAD",
    headers: { apikey: key, Authorization: `Bearer ${key}`, Prefer: "count=exact" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Queue count failed: ${table} (${response.status}).`);
  const count = response.headers.get("content-range")?.match(/\/(\d+)$/)?.[1];
  if (count === undefined) throw new Error(`Queue count missing: ${table}.`);
  return Number(count);
}

export async function checkDocumentQueues(baseUrl, key, fetcher = fetch) {
  const counts = {};
  for (const queue of documentQueues) counts[queue.name] = await countRows(baseUrl, key, queue.table, queue.filters, fetcher);
  return { counts, hasWork: Object.values(counts).some((count) => count > 0) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!baseUrl || !key || new URL(baseUrl).protocol !== "https:") throw new Error("Document queue configuration missing or insecure.");
  const result = await checkDocumentQueues(baseUrl, key);
  console.log(JSON.stringify({ queues: result.counts, hasWork: result.hasWork }));
  if (process.env.GITHUB_OUTPUT) await appendFile(process.env.GITHUB_OUTPUT, `has_work=${result.hasWork}\n`);
}
