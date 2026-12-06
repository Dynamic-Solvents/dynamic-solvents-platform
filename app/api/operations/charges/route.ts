import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { validUuid } from "../../../../lib/operations/client-portal";
import { handleSubmission, parseChargeSubmission } from "../../../../lib/operations/submissions";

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
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  return handleSubmission(request, {
    maxBytes: 4096, parse: parseChargeSubmission, resultKey: "id",
    failureMessage: "Charge could not be recorded; check the verified source and job.",
    execute: (input, key) => createSupabaseAdminClient().rpc("submit_operations_charge", {
      p_actor: actor.membership.id, p_submission_id: key, p_job: input.jobId, p_movement: input.movementId,
      p_amount_minor: input.amountMinor, p_currency: input.currency, p_document: input.sourceDocumentId,
      p_description: input.description, p_supersedes: input.supersedesId,
    }),
  });
}
