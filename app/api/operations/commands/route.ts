import { getStaffMembership } from "../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { submissionKey } from "../../../../lib/operations/submissions";
import { parseJobCommand } from "../../../../lib/operations/job-input";
import { parseMovementAction } from "../../../../lib/operations/movement-input";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";
import { DomainError } from "../../../../lib/operations/errors";
export async function POST(request:Request){
 const headers={"Cache-Control":"private, no-store"};if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
 const key=submissionKey(request),body=await readLimitedJson(request,16384);if(!key||!body.ok)return Response.json({error:"Valid submission details required."},{status:400,headers});
 try{const value=body.value as {kind?:unknown;input?:unknown};if(!value||!["job","movement"].includes(String(value.kind)))throw new DomainError("INVALID_INPUT","Choose a supported command.");
 const input=value.kind==="job"?parseJobCommand(value.input):parseMovementAction(value.input);
 const {data,error}=await createSupabaseAdminClient().rpc("submit_workspace_command",{p_actor:actor.membership.id,p_submission_id:key,p_kind:value.kind,p_input:input});if(error)throw error;
 return Response.json(data,{headers});
 }catch(error){return Response.json({error:error instanceof DomainError?error.message:"The command could not be confirmed. Review the current record and retry its original details."},{status:error instanceof DomainError?400:409,headers});}
}
