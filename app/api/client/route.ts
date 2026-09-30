import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { getClientScope } from "../../../lib/operations/client-portal";
import { projectClientJob } from "../../../lib/operations/client-projection";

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
  if (origin !== new URL(request.url).origin || Number(request.headers.get("content-length") ?? 0) > 4096)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const scope = await getClientScope();
  if (!scope) return NextResponse.json({ error: "Client access is required." }, { status: 403 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const reference = typeof body?.reference === "string" ? body.reference.trim() : "";
  const details = typeof body?.details === "string" ? body.details.trim() : "";
  if (reference.length < 1 || reference.length > 120 || details.length < 10 || details.length > 2000)
    return NextResponse.json({ error: "Enter a reference and details (10–2000 characters)." }, { status: 400 });
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("client_requests").insert({ operator_organization_id: scope.operatorId,
    client_organization_id: scope.clientId, submitted_by: scope.userId, reference, details })
    .select("id,reference,status,created_at").single();
  if (error) return NextResponse.json({ error: "Request could not be submitted." }, { status: 503 });
  return NextResponse.json({ request: data }, { status: 201 });
}
