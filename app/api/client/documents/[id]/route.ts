import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { createSupabaseServerClient } from "../../../../../lib/supabase/server";
import { getClientScope, validUuid } from "../../../../../lib/operations/client-portal";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const scope = await getClientScope();
  if (!scope) return NextResponse.json({ error: "Client access is required." }, { status: 403 });
  const { id } = await context.params;
  if (!validUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const admin = createSupabaseAdminClient();
  const client = await createSupabaseServerClient();
  const { data: share } = await client.from("client_document_share_projection")
    .select("document_id,job_id").eq("id", id).eq("operator_organization_id", scope.operatorId)
    .eq("client_organization_id", scope.clientId).maybeSingle();
  if (!share) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const [job, document, link] = await Promise.all([
    admin.from("operations_jobs").select("id").eq("id", share.job_id).eq("organization_id", scope.operatorId)
      .eq("client_organization_id", scope.clientId).neq("status", "draft").maybeSingle(),
    admin.from("source_documents").select("storage_bucket,storage_path,original_filename")
      .eq("id", share.document_id).eq("organization_id", scope.operatorId)
      .eq("status", "verified").eq("scan_status", "clean").maybeSingle(),
    admin.from("operations_job_documents").select("document_id")
      .eq("organization_id", scope.operatorId).eq("job_id", share.job_id)
      .eq("document_id", share.document_id).maybeSingle(),
  ]);
  if (!job.data || !document.data || !link.data) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const { data } = await admin.storage.from(document.data.storage_bucket).download(document.data.storage_path);
  if (!data) return NextResponse.json({ error: "Document unavailable." }, { status: 503 });
  return new NextResponse(data, { headers: { "Cache-Control": "private, no-store",
    "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `attachment; filename="${document.data.original_filename.replace(/[\r\n"\\]/g, "_")}"` } });
}
