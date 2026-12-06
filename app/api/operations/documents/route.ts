import { historyQuery } from "../../../../lib/operations/staff-history";
import { submissionKey,handleSubmission } from "../../../../lib/operations/submissions";
import { DomainError } from "../../../../lib/operations/errors";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { validUuid } from "../../../../lib/operations/client-portal";
import { readBoundedFormData } from "../../../../lib/operations/bounded-form";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REQUEST_BYTES = MAX_BYTES + 64 * 1024;
const MIME = new Set(["application/pdf","image/jpeg","image/png"]);
function sameOrigin(request: Request) { return request.headers.get("origin") === new URL(request.url).origin; }

export async function GET(request:Request) {
 const actor=await getStaffMembership();if(!actor)return NextResponse.json({error:"Staff access required."},{status:403});
 try{
  const url=new URL(request.url),query=historyQuery(url,url.searchParams.get("verifiedOnly")==="true"?"verified_documents":"documents",url.searchParams.get("jobId"));
  const {data,error}=await createSupabaseAdminClient().rpc("read_staff_history",{p_actor:actor.membership.id,...query});
  if(error)return NextResponse.json({error:"Documents unavailable."},{status:error.code==="42501"?403:503,headers:{"cache-control":"private, no-store"}});
  return NextResponse.json({documents:data.items,nextCursor:data.nextCursor},{headers:{"cache-control":"private, no-store"}});
 }catch{return NextResponse.json({error:"Invalid document query."},{status:400});}
}

export async function POST(request: Request) {
  if (!sameOrigin(request) || Number(request.headers.get("content-length") ?? 0) > MAX_REQUEST_BYTES)
    return NextResponse.json({ error: "Invalid or oversized upload." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const key=submissionKey(request);if(!key)return NextResponse.json({error:"A submission identifier is required."},{status:400});
  try {
    const form = await readBoundedFormData(request, MAX_REQUEST_BYTES); const file = form.get("document"); const jobId = form.get("jobId");
    if (!validUuid(jobId)) return NextResponse.json({ error: "Select a job for this document." }, { status: 400 });
    if (!(file instanceof File) || file.size < 8 || file.size > MAX_BYTES || !MIME.has(file.type) || file.name.length > 160)
      return NextResponse.json({ error: "Choose a PDF, JPEG or PNG up to 5 MB." }, { status: 400 });
    const bytes = new Uint8Array(await file.arrayBuffer());
    const signature = [...bytes.slice(0, 8)].map((n) => n.toString(16).padStart(2, "0")).join("");
    if ((file.type === "application/pdf" && !signature.startsWith("255044462d")) ||
      (file.type === "image/png" && signature !== "89504e470d0a1a0a") ||
      (file.type === "image/jpeg" && !signature.startsWith("ffd8ff")))
      return NextResponse.json({ error: "File signature does not match its type." }, { status: 400 });
    const org = actor.membership.organization_id, sha = createHash("sha256").update(bytes).digest("hex");
    const admin = createSupabaseAdminClient();
    const path = `${org}/operations/${sha}`, uploaded = await admin.storage.from("shipment-documents")
      .upload(path, bytes, { contentType: file.type, upsert: false });
    if (uploaded.error) {
      const prior = await admin.storage.from("shipment-documents").download(path);
      if (prior.error || !prior.data || createHash("sha256").update(new Uint8Array(await prior.data.arrayBuffer())).digest("hex") !== sha)
        throw uploaded.error;
    }
    const {data,error}=await admin.rpc("submit_operations_document",{p_actor:actor.membership.id,p_submission_id:key,p_input:{action:"upload",jobId,sha,size:bytes.byteLength,mime:file.type,name:file.name.replace(/[\r\n"\\]/g,"_")}});
    if(error)throw error;
    return NextResponse.json(data,{status:data.replayed?200:201});
  } catch { return NextResponse.json({ error: "Document could not be queued for scanning." }, { status: 503 }); }
}
export async function PATCH(request: Request) {
  if (!sameOrigin(request) || Number(request.headers.get("content-length") ?? 0) > 1024)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  return handleSubmission(request,{maxBytes:1024,resultKey:"id",failureMessage:"Document must be clean and reviewable. Refresh before retrying.",parse:(value)=>{const input=value as {documentId?:unknown};if(!validUuid(input?.documentId))throw new DomainError("INVALID_INPUT","Select a document.");return {action:"verify",documentId:input.documentId};},execute:(input,key)=>createSupabaseAdminClient().rpc("submit_operations_document",{p_actor:actor.membership.id,p_submission_id:key,p_input:input})});
}
