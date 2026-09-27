import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { validUuid } from "../../../../lib/operations/client-portal";
import { readBoundedFormData } from "../../../../lib/operations/bounded-form";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_BYTES + 64 * 1024;
const MIME = new Set(["application/pdf","image/jpeg","image/png"]);
function sameOrigin(request: Request) { return request.headers.get("origin") === new URL(request.url).origin; }

export async function GET(request: Request) {
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const jobId = new URL(request.url).searchParams.get("jobId");
  if (jobId && !validUuid(jobId)) return NextResponse.json({ error: "Invalid job." }, { status: 400 });
  const admin = createSupabaseAdminClient();
  let linkedIds: string[] | null = null;
  if (jobId) {
    const { data: links, error: linkError } = await admin.from("operations_job_documents").select("document_id")
      .eq("organization_id", actor.membership.organization_id).eq("job_id", jobId)
      .order("linked_at", { ascending: false }).limit(100);
    if (linkError) return NextResponse.json({ error: "Documents unavailable." }, { status: 503 });
    linkedIds = (links ?? []).map((link) => link.document_id);
    if (!linkedIds.length) return NextResponse.json({ documents: [] });
  }
  let query = admin.from("source_documents")
    .select("id,original_filename,status,scan_status,created_at")
    .eq("organization_id", actor.membership.organization_id).eq("source", "upload");
  if (linkedIds) query = query.in("id", linkedIds);
  const { data, error } = await query.order("created_at", { ascending: false }).limit(100);
  return error ? NextResponse.json({ error: "Documents unavailable." }, { status: 503 }) : NextResponse.json({ documents: data ?? [] });
}
export async function POST(request: Request) {
  if (!sameOrigin(request) || Number(request.headers.get("content-length") ?? 0) > MAX_REQUEST_BYTES)
    return NextResponse.json({ error: "Invalid or oversized upload." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  try {
    const form = await readBoundedFormData(request, MAX_REQUEST_BYTES); const file = form.get("document"); const jobId = form.get("jobId");
    if (!validUuid(jobId)) return NextResponse.json({ error: "Select a job for this document." }, { status: 400 });
    if (!(file instanceof File) || file.size < 8 || file.size > MAX_BYTES || !MIME.has(file.type) || file.name.length > 160)
      return NextResponse.json({ error: "Choose a PDF, JPEG or PNG up to 5 MB." }, { status: 400 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const signature = [...bytes.slice(0, 8)].map((n) => n.toString(16).padStart(2, "0")).join("");
    if ((file.type === "application/pdf" && !signature.startsWith("255044462d")) ||
      (file.type === "image/png" && signature !== "89504e470d0a1a0a") ||
      (file.type === "image/jpeg" && !signature.startsWith("ffd8ff")))
      return NextResponse.json({ error: "File signature does not match its type." }, { status: 400 });
    const org = actor.membership.organization_id, sha = createHash("sha256").update(bytes).digest("hex");
    const admin = createSupabaseAdminClient();
    const existing = await admin.from("source_documents").select("id,status").eq("organization_id", org)
      .eq("idempotency_key", `operations:${sha}`).maybeSingle();
    if (existing.data) {
      const linked = await admin.rpc("link_operations_document", { p_actor: actor.membership.id, p_job: jobId, p_document: existing.data.id });
      if (linked.error) return NextResponse.json({ error: "Document could not be linked to this job." }, { status: 409 });
      return NextResponse.json({ document: existing.data, duplicate: true });
    }
    const path = `${org}/operations/${sha}`, uploaded = await admin.storage.from("shipment-documents")
      .upload(path, bytes, { contentType: file.type, upsert: false });
    if (uploaded.error) {
      const prior = await admin.storage.from("shipment-documents").download(path);
      if (prior.error || !prior.data || createHash("sha256").update(new Uint8Array(await prior.data.arrayBuffer())).digest("hex") !== sha)
        throw uploaded.error;
    }
    const { data, error } = await admin.from("source_documents").insert({ organization_id: org, source: "upload",
      status: "received", scan_status: "quarantined", idempotency_key: `operations:${sha}`,
      storage_bucket: "shipment-documents", storage_path: path, original_filename: file.name.replace(/[\r\n"\\]/g,"_"),
      mime_type: file.type, size_bytes: bytes.byteLength, sha256_hex: sha }).select("id,status").single();
    if (error) throw error;
    const linked = await admin.rpc("link_operations_document", { p_actor: actor.membership.id, p_job: jobId, p_document: data.id });
    if (linked.error) return NextResponse.json({ error: "Document was queued but could not be linked to this job. Contact operations support." }, { status: 409 });
    return NextResponse.json({ document: data }, { status: 201 });
  } catch { return NextResponse.json({ error: "Document could not be queued for scanning." }, { status: 503 }); }
}
export async function PATCH(request: Request) {
  if (!sameOrigin(request) || Number(request.headers.get("content-length") ?? 0) > 1024)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!validUuid(body?.documentId)) return NextResponse.json({ error: "Invalid document." }, { status: 400 });
  const { data, error } = await createSupabaseAdminClient().rpc("verify_operations_document", { p_actor: actor.membership.id,
    p_document: body.documentId });
  return error ? NextResponse.json({ error: "Document must be scanned clean before staff verification." }, { status: 409 }) : NextResponse.json({ id: data });
}
