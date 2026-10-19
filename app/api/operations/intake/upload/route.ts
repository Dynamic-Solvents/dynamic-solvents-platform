import { createHash } from "node:crypto";
import { getStaffMembership } from "../../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { readBoundedFormData } from "../../../../../lib/operations/bounded-form";
const headers={"Cache-Control":"private, no-store"},maxBytes=5*1024*1024;
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Operations preparation access required."},{status:403,headers});
 try{
  const form=await readBoundedFormData(request,maxBytes+65536),file=form.get("document");
  if(!(file instanceof File)||file.size<8||file.size>maxBytes||file.name.length>160||!["application/pdf","image/jpeg","image/png"].includes(file.type))return Response.json({error:"Choose a PDF, JPEG or PNG instruction up to 5 MB."},{status:400,headers});
  const bytes=new Uint8Array(await file.arrayBuffer()),signature=Buffer.from(bytes.slice(0,8)).toString("hex");
  if(file.type==="application/pdf"&&!signature.startsWith("255044462d")||file.type==="image/jpeg"&&!signature.startsWith("ffd8ff")||file.type==="image/png"&&signature!=="89504e470d0a1a0a")return Response.json({error:"File signature does not match its type."},{status:400,headers});
  const db=createSupabaseAdminClient(),org=actor.membership.organization_id,sha=createHash("sha256").update(bytes).digest("hex"),path=`${org}/operations/${sha}`;
  const prior=await db.from("source_documents").select("id").eq("organization_id",org).eq("storage_bucket","shipment-documents").eq("storage_path",path).maybeSingle();if(prior.error)throw prior.error;
  let documentId=prior.data?.id;
  if(!documentId){
   const uploaded=await db.storage.from("shipment-documents").upload(path,bytes,{contentType:file.type,upsert:false});
   if(uploaded.error){const stored=await db.storage.from("shipment-documents").download(path);if(stored.error||!stored.data||createHash("sha256").update(new Uint8Array(await stored.data.arrayBuffer())).digest("hex")!==sha)throw uploaded.error;}
   const inserted=await db.from("source_documents").insert({organization_id:org,source:"upload",status:"received",scan_status:"quarantined",idempotency_key:`operations:intake:${sha}`,storage_bucket:"shipment-documents",storage_path:path,original_filename:file.name.replace(/[\r\n"\\]/g,"_"),mime_type:file.type,size_bytes:bytes.byteLength,sha256_hex:sha}).select("id").maybeSingle();
   if(inserted.error){const replay=await db.from("source_documents").select("id").eq("organization_id",org).eq("storage_bucket","shipment-documents").eq("storage_path",path).maybeSingle();if(replay.error||!replay.data)throw inserted.error;documentId=replay.data.id;}else documentId=inserted.data?.id;
  }
  if(!documentId)throw new Error("Upload unavailable");
  const queued=await db.rpc("queue_instruction_draft",{p_actor:actor.membership.id,p_document:documentId});if(queued.error)throw queued.error;
  return Response.json(queued.data,{status:201,headers});
 }catch{return Response.json({error:"Upload result could not be confirmed. Retry the same file; identical bytes are deduplicated."},{status:503,headers});}
}
