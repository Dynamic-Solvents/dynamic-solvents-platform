import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { getClientScope } from "../../../lib/operations/client-portal";
import { projectClientJob } from "../../../lib/operations/client-projection";
import { parseClientListQuery, clientListPages, clientShipmentListQuery, clientBookingListQuery } from "../../../lib/operations/client-list-query";
import { handleSubmission, parseClientRequestSubmission } from "../../../lib/operations/submissions";

export async function GET(request: Request) {
  const scope = await getClientScope();
  const headers = { "Cache-Control": "private, no-store" };
  if (!scope) return NextResponse.json({ error: "Client access is required." }, { status: 403, headers });
  let query;
  try { query = parseClientListQuery(new URL(request.url).searchParams); }
  catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : "Choose valid list filters." }, { status: 400, headers }); }
  const admin = createSupabaseAdminClient();
  const [requests, jobs] = await Promise.all([
    clientBookingListQuery(admin, scope, query), clientShipmentListQuery(admin, scope, query),
  ]);
  if (requests.error || jobs.error) return NextResponse.json({ error: "Client data is temporarily unavailable." }, { status: 503, headers });
  return NextResponse.json({ requests: requests.data ?? [], jobs: (jobs.data ?? []).map(projectClientJob),
    pagination: { page: query.page, pageSize: query.pageSize, search: query.search,
      requests: { total: requests.count ?? 0, pages: clientListPages(requests.count ?? 0, query) },
      jobs: { total: jobs.count ?? 0, pages: clientListPages(jobs.count ?? 0, query) } } }, { headers });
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
