import { historyQuery } from "../../../../lib/operations/staff-history";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { adapterState } from "../../../../lib/phase4/health";
import { handleSubmission } from "../../../../lib/operations/submissions";
import { sourceReviewInput } from "../../../../lib/operations/source-review-input";

const privateHeaders = { "cache-control": "private, no-store" };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const sameOrigin = (request: Request) => request.headers.get("origin") === new URL(request.url).origin;

export async function GET(request:Request) {
 const actor=await getStaffMembership();if(!actor)return NextResponse.json({error:"Staff access is required."},{status:403,headers:privateHeaders});
 try{
  const admin=createSupabaseAdminClient(),url=new URL(request.url),section=url.searchParams.get("section");
  const sections:Record<string,string>={reports:"source_reports",rows:"source_rows",refs:"source_refs",jobs:"jobs",verifiedRows:"source_verified",movements:"movements",facts:"source_facts"};
  if(section){
   if(!sections[section])throw new Error("Invalid section");
   const {data,error}=await admin.rpc("read_staff_history",{p_actor:actor.membership.id,...historyQuery(url,sections[section],url.searchParams.get("parentId"))});
   if(error)return NextResponse.json({error:"Source history is unavailable."},{status:error.code==="42501"?403:503,headers:privateHeaders});
   return NextResponse.json(data,{headers:privateHeaders});
  }
  const entries=await Promise.all(Object.entries(sections).filter(([key])=>key!=="rows"&&key!=="verifiedRows").map(async([key,kind])=>{
   const result=await admin.rpc("read_staff_history",{p_actor:actor.membership.id,...historyQuery(url,kind,null)});if(result.error)throw result.error;return [key,result.data] as const;
  }));
  const navis=await admin.from("phase4_adapter_controls").select("enabled,last_success_at,last_attempt_at,last_error,expected_interval_minutes").eq("organization_id",actor.membership.organization_id).eq("provider","navis").maybeSingle();if(navis.error)throw navis.error;
  const result=Object.fromEntries(entries.map(([key,page])=>[key,page.items]));
  return NextResponse.json({...result,rows:[],cursors:Object.fromEntries(entries.map(([key,page])=>[key,page.nextCursor])),navisHealth:adapterState(navis.data,new Date().toISOString()),lastAutomaticSuccessAt:navis.data?.last_success_at??null},{headers:privateHeaders});
 }catch{return NextResponse.json({error:"Source data is unavailable."},{status:503,headers:privateHeaders});}
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers: privateHeaders });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access is required." }, { status: 403, headers: privateHeaders });
  if (Number(request.headers.get("content-length") ?? 0) > 10_600_000) return NextResponse.json({ error: "Report exceeds 10 MB." }, { status: 413, headers: privateHeaders });
  try {
    const reader = request.body?.getReader(); if (!reader) throw new Error("Missing report.");
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) { const { value, done } = await reader.read(); if (done) break; size += value.byteLength; if (size > 10_600_000) { await reader.cancel(); return NextResponse.json({ error: "Report exceeds 10 MB." }, { status: 413, headers: privateHeaders }); } chunks.push(value); }
    const body = new Uint8Array(size); let offset = 0; for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength; }
    const form = await new Request(request.url, { method: "POST", headers: { "content-type": request.headers.get("content-type") ?? "" }, body }).formData();
    const file = form.get("report"); const sourceName = String(form.get("sourceName") ?? "").trim();
    if (!(file instanceof File) || file.size > 10 * 1024 * 1024 || file.size < 100 || file.type !== "application/pdf" || !file.name.toLowerCase().endsWith(".pdf") || sourceName.length < 2 || sourceName.length > 120) throw new Error("Choose a PDF report and enter its source name.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") throw new Error("The report is not a PDF.");
    const sha = createHash("sha256").update(bytes).digest("hex"), org = actor.membership.organization_id;
    if (!uuid.test(org)) throw new Error("Invalid organization.");
    const path = `${org}/${sha}.pdf`, admin = createSupabaseAdminClient();
    const existing = await admin.from("source_report_imports").select("id").eq("organization_id", org).eq("sha256", sha).maybeSingle();
    if (existing.data) return NextResponse.json({ id: existing.data.id, duplicate: true }, { headers: privateHeaders });
    const uploaded = await admin.storage.from("source-reports").upload(path, bytes, { contentType: "application/pdf", upsert: false });
    if (uploaded.error) {
      const prior = await admin.storage.from("source-reports").download(path);
      if (prior.error || !prior.data || createHash("sha256").update(new Uint8Array(await prior.data.arrayBuffer())).digest("hex") !== sha) throw uploaded.error;
    }
    const created = await admin.rpc("create_source_report", { p_actor: actor.membership.id, p_sha: sha, p_path: path, p_name: sourceName });
    if (created.error) throw created.error;
    return NextResponse.json({ id: created.data, status: "quarantined" }, { status: 201, headers: privateHeaders });
  } catch {
    return NextResponse.json({ error: "The report could not be queued. Check the PDF and try again." }, { status: 400, headers: privateHeaders });
  }
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403, headers: privateHeaders });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access is required." }, { status: 403, headers: privateHeaders });
  return handleSubmission(request,{maxBytes:8192,parse:sourceReviewInput,resultKey:"id",failureMessage:"Source review changed or its evidence is not ready. Review the current source before retrying.",execute:(input,key)=>createSupabaseAdminClient().rpc("submit_source_review",{p_actor:actor.membership.id,p_submission_id:key,p_input:input})});
}
