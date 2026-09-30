import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { getClientScope, validUuid } from "../../../../../lib/operations/client-portal";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const scope = await getClientScope();
  if (!scope) return NextResponse.json({ error: "Client access is required." }, { status: 403 });
  const { id } = await context.params;
  if (!validUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const admin = createSupabaseAdminClient();
  const { data: job, error } = await admin.from("operations_jobs")
    .select("id,job_number,customer_reference,service_type,direction,status,created_at")
    .eq("id", id).eq("organization_id", scope.operatorId).eq("client_organization_id", scope.clientId)
    .neq("status", "draft").maybeSingle();
  if (error) return NextResponse.json({ error: "Job data is unavailable." }, { status: 503 });
  if (!job) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const [updates, shares] = await Promise.all([
    admin.from("client_job_updates").select("id,label,occurred_at,confirmed_eta_at,created_at")
      .eq("operator_organization_id", scope.operatorId).eq("client_organization_id", scope.clientId)
      .eq("job_id", id).order("created_at"),
    admin.from("client_document_shares").select("id,display_name,shared_at")
      .eq("operator_organization_id", scope.operatorId).eq("client_organization_id", scope.clientId)
      .eq("job_id", id).is("revoked_at", null).order("shared_at"),
  ]);
  if (updates.error || shares.error) return NextResponse.json({ error: "Job data is unavailable." }, { status: 503 });
  return NextResponse.json({ job: { id: job.id, reference: job.job_number, customerReference: job.customer_reference,
    service: job.service_type, direction: job.direction, status: job.status, createdAt: job.created_at },
    updates: updates.data ?? [], documents: shares.data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}
