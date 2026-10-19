import {getStaffMembership} from "../../../../../../../lib/supabase/auth";
import {createSupabaseAdminClient} from "../../../../../../../lib/supabase/admin";
import {validUuid} from "../../../../../../../lib/operations/client-portal";
const headers={"Cache-Control":"private, no-store"};
async function access(request:Request,context:{params:Promise<{id:string}>},verify=false){
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Booking review access required."},{status:403,headers});const scope={userId:actor.userId,operatorId:actor.membership.organization_id,clientId:null};const staff=actor.membership.id;
 const {id}=await context.params;if(!validUuid(id))return Response.json({error:"Attachment unavailable."},{status:404,headers});
 const admin=createSupabaseAdminClient();const result=await admin.rpc("client_booking_attachment_file",{p_user:scope.userId,p_org:scope.operatorId,p_client:scope.clientId,p_staff:staff,p_attachment:id,p_verify:verify});
 if(result.error||!result.data)return Response.json({error:"Attachment is unavailable until it passes security scanning and operations review."},{status:404,headers});
 if(verify)return Response.json(result.data,{headers});
 const file=await admin.storage.from(result.data.bucket).download(result.data.path);if(file.error||!file.data)return Response.json({error:"Attachment temporarily unavailable."},{status:503,headers});
 return new Response(file.data,{headers:{...headers,"Content-Type":"application/octet-stream","X-Content-Type-Options":"nosniff","Content-Disposition":`attachment; filename="${String(result.data.name).replace(/[\r\n"\\]/g,"_")}"`}});
}
export async function GET(request:Request,context:{params:Promise<{id:string}>}){return access(request,context);}
export async function PATCH(request:Request,context:{params:Promise<{id:string}>}){if(request.headers.get("origin")!==new URL(request.url).origin||request.headers.get("x-confirm-file-review")!=="yes")return Response.json({error:"Invalid request."},{status:403,headers});return access(request,context,true);}
