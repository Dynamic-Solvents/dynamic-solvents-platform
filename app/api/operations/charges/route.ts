import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { validUuid } from "../../../../lib/operations/client-portal";

export async function GET(request: Request) {
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const jobId = new URL(request.url).searchParams.get("jobId");
  if (!validUuid(jobId)) return NextResponse.json({ error: "Invalid job." }, { status: 400 });
  const { data, error } = await createSupabaseAdminClient().from("operations_internal_charges")
    .select("id,amount_minor,currency,description,source_document_id,supersedes_id,recorded_at")
    .eq("organization_id", actor.membership.organization_id).eq("job_id", jobId)
    .order("recorded_at", { ascending: false }).limit(100);
  if (error) return NextResponse.json({ error: "Charges unavailable." }, { status: 503 });
  return NextResponse.json({ charges: data ?? [] });
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin || Number(request.headers.get("content-length") ?? 0) > 4096)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const currency = typeof body?.currency === "string" ? body.currency.trim().toUpperCase() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  if (!validUuid(body?.jobId) || !validUuid(body?.sourceDocumentId) ||
    (body?.movementId && !validUuid(body.movementId)) || (body?.supersedesId && !validUuid(body.supersedesId)) ||
    !Number.isSafeInteger(body?.amountMinor) || Number(body?.amountMinor) < 0 || !/^[A-Z]{3}$/.test(currency) ||
    description.length < 3 || description.length > 240)
    return NextResponse.json({ error: "Invalid sourced charge." }, { status: 400 });
  const { data, error } = await createSupabaseAdminClient().rpc("record_operations_charge", {
    p_actor: actor.membership.id, p_job: body.jobId, p_movement: body.movementId ?? null,
    p_amount_minor: body.amountMinor, p_currency: currency, p_document: body.sourceDocumentId,
    p_description: description, p_supersedes: body.supersedesId ?? null,
  });
  if (error) return NextResponse.json({ error: "Charge could not be recorded; check the verified source and job." }, { status: 409 });
  return NextResponse.json({ id: data }, { status: 201 });
}
