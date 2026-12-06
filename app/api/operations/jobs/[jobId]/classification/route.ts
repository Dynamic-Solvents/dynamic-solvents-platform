import { DomainError } from "../../../../../../lib/operations/errors";
import { getStaffMembership } from "../../../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../../../lib/supabase/admin";
import { handleSubmission } from "../../../../../../lib/operations/submissions";
import { validUuid } from "../../../../../../lib/operations/client-portal";
import { parseCargoItems,routeClassification } from "../../../../../../lib/operations/cargo";
export async function POST(request:Request,{params}:{params:Promise<{jobId:string}>}) {
 const headers={"Cache-Control":"private, no-store"};
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Operations preparation access required."},{status:403,headers});
 const {jobId}=await params;if(!validUuid(jobId))return Response.json({error:"Invalid job."},{status:400,headers});
 return handleSubmission(request,{maxBytes:16384,resultKey:"id",failureMessage:"Job changed or current readiness/assignment work must be resolved. Refresh and review before retrying.",parse:(raw:unknown)=>{
  if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new DomainError("INVALID_INPUT","Check classification.");const input=raw as Record<string,unknown>,route=routeClassification(input);
  if(!route.geography||!route.tradeProcess||!Number.isSafeInteger(input.expectedVersion)||Number(input.expectedVersion)<1||typeof input.reason!=="string"||input.reason.trim().length<3||input.reason.trim().length>1000)throw new DomainError("INVALID_INPUT","Complete the classification and reason.");
  return {jobId,expectedVersion:Number(input.expectedVersion),...route,cargoItems:parseCargoItems(input.cargoItems),reason:input.reason.trim()};
 },execute:(input,key)=>createSupabaseAdminClient().rpc("update_operations_classification",{p_actor:actor.membership.id,p_submission_id:key,p_input:input})});
}
