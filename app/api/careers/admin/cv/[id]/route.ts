import { NextResponse } from "next/server";
import { careersAdmin, privateResponseHeaders, requireCareerAdmin } from "../../../../../../lib/careers/server";
import { identifier } from "../../../../../../lib/careers/validation";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const headers = privateResponseHeaders();
  const actor = await requireCareerAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator access is required." }, { status: 403, headers });
  try {
    const id = identifier((await context.params).id);
    const admin = careersAdmin();
    const { data } = await admin.from("career_applications").select("cv_path,scan_status").eq("id", id).maybeSingle();
    if (!data || data.scan_status !== "clean") return NextResponse.json({ error: "CV is awaiting a security scan." }, { status: 404, headers });
    const file = await admin.storage.from("career-cvs").download(data.cv_path);
    if (file.error || !file.data) throw file.error;
    return new Response(file.data, { headers: { ...headers, "content-type": "application/pdf", "content-disposition": `attachment; filename="application-${id}.pdf"` } });
  } catch { return NextResponse.json({ error: "CV is unavailable." }, { status: 404, headers }); }
}
