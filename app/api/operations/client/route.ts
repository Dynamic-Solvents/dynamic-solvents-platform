import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { loadStaffClientWorkflow } from "../../../../lib/operations/client-workflow.server";
import { validUuid } from "../../../../lib/operations/client-portal";
import { handleSubmission, parseClientPublicationSubmission } from "../../../../lib/operations/submissions";

export async function GET(request: Request) {
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const jobId = new URL(request.url).searchParams.get("jobId") || undefined;
  if (jobId && !validUuid(jobId)) return NextResponse.json({ error: "Invalid job selection." }, { status: 400 });
  try {
    const result = await loadStaffClientWorkflow(actor.membership.organization_id, ["administrator", "portal_admin"].includes(actor.membership.role), jobId);
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "Client data is temporarily unavailable. Retry shortly." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const client = await createSupabaseServerClient();
  return handleSubmission(request, {
    maxBytes: 4096, parse: parseClientPublicationSubmission, resultKey: "id", successStatus: 200,
    failureMessage: "The publication could not be saved. Check the job, client and document state.",
    execute: (input, key) => client.rpc("submit_client_publication", {
      p_actor: actor.membership.id, p_submission_id: key, p_command: input.command, p_payload: input.payload,
    }),
  });
}
