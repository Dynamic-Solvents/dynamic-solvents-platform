import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { getClientScope } from "../../../lib/operations/client-portal";
import { projectClientJob } from "../../../lib/operations/client-projection";
import { handleSubmission, parseClientRequestSubmission } from "../../../lib/operations/submissions";

export async function GET() {
  const scope = await getClientScope();
  if (!scope) return NextResponse.json({ error: "Client access is required." }, { status: 403 });
  const admin = createSupabaseAdminClient();
  const [requests, jobs] = await Promise.all([
    admin.from("client_requests").select("id,reference,details,status,job_id,created_at")
      .eq("operator_organization_id", scope.operatorId).eq("client_organization_id", scope.clientId)
      .order("created_at", { ascending: false }).limit(100),
    admin.from("operations_jobs").select("id,job_number,customer_reference,service_type,direction,status,created_at")
      .eq("organization_id", scope.operatorId).eq("client_organization_id", scope.clientId)
      .neq("status", "draft").order("created_at", { ascending: false }).limit(100),
  ]);
  if (requests.error || jobs.error) return NextResponse.json({ error: "Client data is temporarily unavailable." }, { status: 503 });
  return NextResponse.json({ requests: requests.data ?? [], jobs: (jobs.data ?? []).map(projectClientJob) },
    { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const scope = await getClientScope();
  if (!scope) return NextResponse.json({ error: "Client access is required." }, { status: 403 });
  return handleSubmission(request, {
    maxBytes: 4096, parse: parseClientRequestSubmission, resultKey: "request", failureMessage: "Request could not be submitted.",
    execute: (input, key) => createSupabaseAdminClient().rpc("submit_client_request", {
      p_user: scope.userId, p_operator: scope.operatorId, p_client: scope.clientId,
      p_submission_id: key, p_reference: input.reference, p_details: input.details,
    }),
  });
}
