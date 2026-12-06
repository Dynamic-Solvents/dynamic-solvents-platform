import {createSupabaseAdminClient} from "../../../../../../lib/supabase/admin";
import {getClientScope,validUuid} from "../../../../../../lib/operations/client-portal";
const headers={"Cache-Control":"private, no-store"};
async function access(request:Request,context:{params:Promise<{id:string}>},verify=false){
 const scope=await getClientScope();if(!scope)return Response.json({error:"Client access required."},{status:403,headers});const staff=null;
 const {id}=await context.params;if(!validUuid(id))return Response.json({error:"Attachment unavailable."},{status:404,headers});
 const admin=createSupabaseAdminClient();const result=await admin.rpc("client_booking_attachment_file",{p_user:scope.userId,p_org:scope.operatorId,p_client:scope.clientId,p_staff:staff,p_attachment:id,p_verify:verify});
 if(result.error||!result.data)return Response.json({error:"Attachment is unavailable until it passes security scanning and operations review."},{status:404,headers});
 if(verify)return Response.json(result.data,{headers});
 const file=await admin.storage.from(result.data.bucket).download(result.data.path);if(file.error||!file.data)return Response.json({error:"Attachment temporarily unavailable."},{status:503,headers});
 return new Response(file.data,{headers:{...headers,"Content-Type":"application/octet-stream","X-Content-Type-Options":"nosniff","Content-Disposition":`attachment; filename="${String(result.data.name).replace(/[\r\n"\\]/g,"_")}"`}});
}
export async function GET(request:Request,context:{params:Promise<{id:string}>}){return access(request,context);}
