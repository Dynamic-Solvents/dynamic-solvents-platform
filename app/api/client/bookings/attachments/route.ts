import {createHash} from "node:crypto";
import {createSupabaseAdminClient} from "../../../../../lib/supabase/admin";
import {getClientScope,validUuid} from "../../../../../lib/operations/client-portal";
import {submissionKey} from "../../../../../lib/operations/submissions";
import {readBoundedFormData} from "../../../../../lib/operations/bounded-form";
const headers={"Cache-Control":"private, no-store"},max=5*1024*1024;
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const scope=await getClientScope();if(!scope)return Response.json({error:"Client access required."},{status:403,headers});
 const key=submissionKey(request);if(!key)return Response.json({error:"A valid submission identifier is required."},{status:400,headers});
 try{
  const form=await readBoundedFormData(request,max+65536),file=form.get("document"),id=form.get("bookingId"),version=Number(form.get("expectedVersion"));
  if(!validUuid(id)||!Number.isSafeInteger(version)||version<1||!(file instanceof File)||file.size<8||file.size>max||file.name.length>160||!["application/pdf","image/jpeg","image/png"].includes(file.type))return Response.json({error:"Choose the current booking and a PDF, JPEG or PNG up to 5 MB."},{status:400,headers});
  const admin=createSupabaseAdminClient();const booking=await admin.from("client_requests").select("id,status,information_requested,version").eq("id",id).eq("operator_organization_id",scope.operatorId).eq("client_organization_id",scope.clientId).maybeSingle();
  if(booking.error)return Response.json({error:"Booking unavailable. Retry this attachment."},{status:503,headers});
  if(!booking.data)return Response.json({error:"Booking unavailable."},{status:404,headers});
  const bytes=new Uint8Array(await file.arrayBuffer()),signature=Array.from(bytes.slice(0,8),n=>n.toString(16).padStart(2,"0")).join("");
  if((file.type==="application/pdf"&&!signature.startsWith("255044462d"))||(file.type==="image/png"&&signature!=="89504e470d0a1a0a")||(file.type==="image/jpeg"&&!signature.startsWith("ffd8ff")))return Response.json({error:"File signature does not match its type."},{status:400,headers});
  const sha=createHash("sha256").update(bytes).digest("hex"),path=`${scope.operatorId}/bookings/${id}/${sha}`;
  const existing=await admin.from("source_documents").select("id").eq("organization_id",scope.operatorId).eq("idempotency_key",`operations:booking:${id}:${sha}`).maybeSingle();
  if(existing.error)throw new Error("Attachment retry state unavailable.");
  if(!existing.data&&(!["submitted","under_review"].includes(booking.data.status)||!booking.data.information_requested||booking.data.version!==version))return Response.json({error:"Booking changed. Refresh the information request before uploading."},{status:409,headers});
  // Recheck current entitlement before touching this booking's private object path.
  const current=await admin.rpc("client_booking_conversation",{p_user:scope.userId,p_org:scope.operatorId,p_client:scope.clientId,p_booking:id,p_staff:null});
  if(current.error)return Response.json({error:"Booking unavailable."},{status:403,headers});
  const uploaded=await admin.storage.from("shipment-documents").upload(path,bytes,{contentType:file.type,upsert:false});
  if(uploaded.error){const prior=await admin.storage.from("shipment-documents").download(path);if(prior.error||!prior.data||createHash("sha256").update(new Uint8Array(await prior.data.arrayBuffer())).digest("hex")!==sha)throw new Error("Storage could not confirm the original file.");}
  const result=await admin.rpc("attach_client_booking_document",{p_user:scope.userId,p_org:scope.operatorId,p_client:scope.clientId,p_submission_id:key,p_input:{id,expectedVersion:version,sha,size:file.size,mime:file.type,name:file.name.replace(/[\r\n"\\]/g,"_")}});
  if(result.error)return Response.json({error:result.error.code==="40001"?"Booking changed. Refresh before attaching again.":"Attachment registration could not be confirmed. Retry the original file with the same submission.",code:result.error.code},{status:result.error.code==="40001"?409:503,headers});
  return Response.json(result.data,{status:result.data?.replayed?200:201,headers});
 }catch{return Response.json({error:"Attachment outcome could not be confirmed. Retry the original file safely."},{status:503,headers});}
}
