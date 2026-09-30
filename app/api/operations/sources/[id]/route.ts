import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../../lib/supabase/auth";

const headers = { "cache-control": "private, no-store", "x-content-type-options": "nosniff" };
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access is required." }, { status: 403, headers });
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Report unavailable." }, { status: 404, headers });
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.from("source_report_imports").select("storage_path,scan_status").eq("id", id).eq("organization_id", actor.membership.organization_id).maybeSingle();
    if (error || !data || data.scan_status !== "clean") return NextResponse.json({ error: "Report unavailable or awaiting scan." }, { status: 404, headers });
    const file = await admin.storage.from("source-reports").download(data.storage_path);
    if (file.error || !file.data) throw file.error;
    const current = await getStaffMembership();
    if (!current || current.userId !== actor.userId || current.membership.organization_id !== actor.membership.organization_id) return NextResponse.json({ error: "Report unavailable." }, { status: 404, headers });
    return new Response(file.data, { headers: { ...headers, "content-type": "application/pdf", "content-disposition": `attachment; filename="source-report-${id}.pdf"` } });
  } catch { return NextResponse.json({ error: "Report unavailable." }, { status: 404, headers }); }
}
