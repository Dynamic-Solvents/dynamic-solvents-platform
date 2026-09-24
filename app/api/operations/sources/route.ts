import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { adapterState } from "../../../../lib/phase4/health";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";

const privateHeaders = { "cache-control": "private, no-store" };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sameOrigin = (request: Request) => request.headers.get("origin") === new URL(request.url).origin;

export async function GET() {
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access is required." }, { status: 403, headers: privateHeaders });
  try {
    const admin = createSupabaseAdminClient(), org = actor.membership.organization_id;
    const [reports, refs, jobs, verifiedRows, navis, movements, facts] = await Promise.all([
      admin.from("source_report_imports").select("id,source_name,status,scan_status,parser_version,reported_at,reported_at_raw,expected_rows,extracted_rows,issues,warnings,created_at").eq("organization_id", org).order("created_at", { ascending: false }).limit(30),
      admin.from("operations_source_refs").select("id,job_id,container_number,terminal_code,booking_reference,visit_reference,active").eq("organization_id", org).eq("active", true).limit(500),
      admin.from("operations_jobs").select("id,job_number,client_name,container_reference,status").eq("organization_id", org).limit(200),
      admin.from("current_verified_source_rows").select("id,job_id,container_number,terminal_code").eq("organization_id", org).limit(1000),
      admin.from("phase4_adapter_controls").select("enabled,last_success_at,last_attempt_at,last_error,expected_interval_minutes").eq("organization_id", org).eq("provider", "navis").maybeSingle(),
      admin.from("operations_movements").select("id,job_id,container_reference,status,sequence_number").eq("organization_id", org).in("status", ["planned", "ready"]).limit(500),
      admin.from("source_verified_facts").select("id,report_id,row_id,movement_id,code,evidence_text,deadline_date,deadline_time,deadline_timezone,deadline_time_rule,revoked_at").eq("organization_id", org).order("verified_at", { ascending: false }).limit(100),
    ]);
    if (reports.error || refs.error || jobs.error || verifiedRows.error || navis.error || movements.error || facts.error) throw new Error("query failed");
    const recentIds = (reports.data ?? []).slice(0, 5).map((report) => report.id);
    const rows = recentIds.length ? await admin.from("source_report_rows").select("id,report_id,container_number,terminal_code,booking_reference,visit_reference,raw_status,raw_hold,raw_last_free,review_status,job_id,supersedes_row_id,review_note").eq("organization_id", org).in("report_id", recentIds).order("line_number").limit(1000) : { data: [], error: null };
    if (rows.error) throw new Error("row query failed");
    return NextResponse.json({ reports: reports.data, rows: rows.data, refs: refs.data, jobs: jobs.data, verifiedRows: verifiedRows.data, movements: movements.data, facts: facts.data,
      navisHealth: adapterState(navis.data, new Date().toISOString()), lastAutomaticSuccessAt: navis.data?.last_success_at ?? null }, { headers: privateHeaders });
  } catch { return NextResponse.json({ error: "Source data is unavailable." }, { status: 503, headers: privateHeaders }); }
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers: privateHeaders });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access is required." }, { status: 403, headers: privateHeaders });
  if (Number(request.headers.get("content-length") ?? 0) > 10_600_000) return NextResponse.json({ error: "Report exceeds 10 MB." }, { status: 413, headers: privateHeaders });
  try {
    const reader = request.body?.getReader(); if (!reader) throw new Error("Missing report.");
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > 10_600_000) { await reader.cancel(); return NextResponse.json({ error: "Report exceeds 10 MB." }, { status: 413, headers: privateHeaders }); } chunks.push(value); }
    const body = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    const form = await new Request(request.url, { method: "POST", headers: { "content-type": request.headers.get("content-type") ?? "" }, body }).formData();
    const file = form.get("report"); const sourceName = String(form.get("sourceName") ?? "").trim();
    if (!(file instanceof File) || file.size > 10 * 1024 * 1024 || file.size < 100 || file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf") || sourceName.length < 2 || sourceName.length > 120) throw new Error("Choose a PDF report and enter its source name.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") throw new Error("The report is not a PDF.");
    const sha = createHash("sha256").update(bytes).digest("hex"), org = actor.membership.organization_id;
    if (!uuid.test(org)) throw new Error("Invalid organization.");
    const path = `${org}/${sha}.pdf`, admin = createSupabaseAdminClient();
    const existing = await admin.from("source_report_imports").select("id").eq("organization_id", org).eq("sha256", sha).maybeSingle();
    if (existing.data) return NextResponse.json({ id: existing.data.id, duplicate: true }, { headers: privateHeaders });
    const uploaded = await admin.storage.from("source-reports").upload(path, bytes, { contentType: "application/pdf", upsert: false });
    if (uploaded.error) {
      const prior = await admin.storage.from("source-reports").download(path);
      if (prior.error || !prior.data || createHash("sha256").update(new Uint8Array(await prior.data.arrayBuffer())).digest("hex") !== sha) throw uploaded.error;
    }
    const created = await admin.rpc("create_source_report", { p_actor: actor.membership.id, p_sha: sha, p_path: path, p_name: sourceName });
    if (created.error) throw created.error;
    return NextResponse.json({ id: created.data, status: "quarantined" }, { status: 201, headers: privateHeaders });
  } catch {
    return NextResponse.json({ error: "The report could not be queued. Check the PDF and try again." }, { status: 400, headers: privateHeaders });
  }
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers: privateHeaders });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access is required." }, { status: 403, headers: privateHeaders });
  const body = await readLimitedJson(request, 8192);
  if (!body.ok) return NextResponse.json({ error: "Invalid source command." }, { status: body.reason === "too_large" ? 413 : 400, headers: privateHeaders });
  if (!body.value || typeof body.value !== "object" || Array.isArray(body.value))
    return NextResponse.json({ error: "Invalid source command." }, { status: 400, headers: privateHeaders });
  try {
    const value = body.value as Record<string, unknown>;
    const admin = createSupabaseAdminClient(); let response;
    if (value.action === "add_ref") {
      if (!uuid.test(String(value.jobId))) throw new Error("Invalid job.");
      response = await admin.rpc("add_operations_source_ref", { p_actor: actor.membership.id, p_job: value.jobId,
        p_container: String(value.container ?? "").trim().toUpperCase(), p_terminal: String(value.terminal ?? "").trim(),
        p_booking: String(value.booking ?? "").trim(), p_visit: String(value.visit ?? "").trim() });
    } else if (value.action === "review") {
      if (!uuid.test(String(value.rowId)) || (value.jobId && !uuid.test(String(value.jobId))) || (value.supersedesRowId && !uuid.test(String(value.supersedesRowId))) || !["matched", "rejected", "duplicate"].includes(String(value.decision))) throw new Error("Invalid review.");
      response = await admin.rpc("review_source_report_row", { p_actor: actor.membership.id, p_row: value.rowId,
        p_job: value.jobId || null, p_decision: value.decision, p_note: String(value.note ?? "").slice(0, 1000), p_supersedes: value.supersedesRowId || null });
    } else if (value.action === "verify_fact") {
      if (![value.reportId, value.movementId].every((id) => uuid.test(String(id))) || (value.rowId && !uuid.test(String(value.rowId))) ||
        !["carrier_release", "terminal_available", "deadline"].includes(String(value.code))) throw new Error("Invalid fact.");
      response = await admin.rpc("record_source_verified_fact", { p_actor: actor.membership.id, p_report: value.reportId,
        p_row: value.rowId || null, p_movement: value.movementId, p_code: value.code,
        p_evidence: String(value.evidence ?? "").slice(0, 500), p_container: String(value.container ?? "").trim().toUpperCase(),
        p_terminal: String(value.terminal ?? "").trim().toUpperCase(), p_booking: String(value.booking ?? "").trim() || null,
        p_visit: String(value.visit ?? "").trim() || null, p_deadline_date: value.deadlineDate || null,
        p_deadline_time: value.deadlineTime || null, p_timezone: String(value.timezone ?? "").trim() || null,
        p_time_rule: String(value.timeRule ?? "").trim() || null });
    } else if (value.action === "revoke_fact") {
      if (!uuid.test(String(value.factId))) throw new Error("Invalid fact.");
      response = await admin.rpc("revoke_source_verified_fact", { p_actor: actor.membership.id, p_fact: value.factId,
        p_reason: String(value.reason ?? "").slice(0, 500) });
    } else throw new Error("Invalid action.");
    if (response.error) throw response.error;
    return NextResponse.json({ ok: true, id: response.data }, { headers: privateHeaders });
  } catch { return NextResponse.json({ error: "The source record could not be updated. Check matching context or reload." }, { status: 409, headers: privateHeaders }); }
}
