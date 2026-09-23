import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../../lib/supabase/auth";
import { validUuid } from "../../../../../lib/operations/client-portal";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const { id } = await context.params;
  if (!validUuid(id)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const admin = createSupabaseAdminClient();
  const { data: document } = await admin.from("source_documents").select("storage_bucket,storage_path,original_filename")
    .eq("id", id).eq("organization_id", actor.membership.organization_id).eq("scan_status", "clean")
    .in("status", ["needs_review","verified"]).maybeSingle();
  if (!document) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const { data } = await admin.storage.from(document.storage_bucket).download(document.storage_path);
  if (!data) return NextResponse.json({ error: "Document unavailable." }, { status: 503 });
  return new NextResponse(data, { headers: { "Cache-Control": "private, no-store", "Content-Type": "application/octet-stream",
    "X-Content-Type-Options": "nosniff", "Content-Disposition": `attachment; filename="${document.original_filename.replace(/[\r\n"\\]/g,"_")}"` } });
}
