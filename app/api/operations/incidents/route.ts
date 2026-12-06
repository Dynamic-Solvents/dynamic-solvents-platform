import { getStaffMembership } from "../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { handleSubmission } from "../../../../lib/operations/submissions";
import { DomainError } from "../../../../lib/operations/errors";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request){
 const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
 const params=new URL(request.url).searchParams,page=Number(params.get("page")??1),job=params.get("jobId");if(!Number.isSafeInteger(page)||page<1||page>10000||job&&!/^[a-f0-9-]{36}$/i.test(job))return Response.json({error:"Invalid filter."},{status:400,headers});
 let query=createSupabaseAdminClient().from("operations_incidents").select("id,job_id,category,title,detail,status,escalation_level,next_escalation_at,routing_issue,resolution,created_at",{count:"exact"}).eq("organization_id",actor.membership.organization_id);
 if(job)query=query.eq("job_id",job);else query=query.neq("status","resolved");
 const {data,error,count}=await query.order("created_at",{ascending:false}).order("id").range((page-1)*25,page*25-1);
 return error?Response.json({error:"Incident queue unavailable."},{status:503,headers}):Response.json({items:data,total:count,page},{headers});
}
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
 return handleSubmission(request,{maxBytes:8192,resultKey:"id",failureMessage:"Incident action unconfirmed. Refresh and check your responsibility, absence and incident status.",parse:(value)=>{if(!value||typeof value!=="object"||Array.isArray(value)||!["create","acknowledge","resolve","reroute"].includes(String((value as {action?:unknown}).action)))throw new DomainError("INVALID_INPUT","Choose an incident action.");return value;},execute:(input,key)=>createSupabaseAdminClient().rpc("command_operations_incident",{p_actor:actor.membership.id,p_submission_id:key,p_input:input})});
}
