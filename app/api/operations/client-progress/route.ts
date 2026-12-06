import {getStaffMembership} from "../../../../lib/supabase/auth";
import {createSupabaseAdminClient} from "../../../../lib/supabase/admin";
import {validUuid} from "../../../../lib/operations/client-portal";
import {parseProgressPublication} from "../../../../lib/operations/client-conversation-progress";
import {handleSubmission} from "../../../../lib/operations/submissions";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request){
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Client publication access required."},{status:403,headers});
 const id=new URL(request.url).searchParams.get("jobId");if(!validUuid(id))return Response.json({error:"Choose a job."},{status:400,headers});
 const admin=createSupabaseAdminClient();const job=await admin.from("operations_jobs").select("id,job_number,version,client_organization_id,client_organizations(display_name)").eq("organization_id",actor.membership.organization_id).eq("id",id).not("client_organization_id","is",null).not("status","in","(draft,cancelled)").maybeSingle();
 if(job.error||!job.data)return Response.json({error:"Linked published job unavailable."},{status:404,headers});
 const movements=await admin.from("operations_movements").select("id,sequence_number,status,version").eq("organization_id",actor.membership.organization_id).eq("job_id",id).order("sequence_number").limit(51);
 if(movements.error||!movements.data||movements.data.length>50)return Response.json({error:"Movement data unavailable or exceeds this publication form's 50-movement limit."},{status:503,headers});
 return Response.json({job:job.data,movements:movements.data},{headers});
}
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Client publication access required."},{status:403,headers});
 return handleSubmission(request,{maxBytes:30000,parse:parseProgressPublication,resultKey:"id",failureMessage:"Progress could not be confirmed. Retry the original publication safely; refresh if the job changed.",execute:(input,key)=>createSupabaseAdminClient().rpc("publish_client_progress",{p_actor:actor.membership.id,p_submission_id:key,p_input:input})});
}
