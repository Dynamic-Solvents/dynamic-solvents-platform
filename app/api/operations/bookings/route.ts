import { getStaffMembership } from "../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { parseClientListQuery,clientListRange,ClientListQueryError } from "../../../../lib/operations/client-list-query";
import { handleSubmission } from "../../../../lib/operations/submissions";
import { DomainError } from "../../../../lib/operations/errors";
import { validUuid } from "../../../../lib/operations/client-portal";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request){
 const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
 const params=new URL(request.url).searchParams;let query;try{query=parseClientListQuery(params);}catch(error){return Response.json({error:error instanceof ClientListQueryError?error.message:"Invalid filters."},{status:400,headers});}
 const status=params.get("status")??"open";if(!["open","all","submitted","under_review","accepted","declined"].includes(status))return Response.json({error:"Choose a valid booking status."},{status:400,headers});
 let records=createSupabaseAdminClient().from("client_requests").select("id,reference,details,status,job_id,created_at,updated_at,version,client_message,client_organization_id,client_organizations(display_name)",{count:"exact"}).eq("operator_organization_id",actor.membership.organization_id);
 if(status==="open")records=records.in("status",["submitted","under_review"]);else if(status!=="all")records=records.eq("status",status);
 if(query.search)records=records.ilike("reference",`%${query.search}%`);
 const result=await records.order("created_at",{ascending:false}).order("id",{ascending:false}).range(...clientListRange(query));
 if(result.error)return Response.json({error:"Booking requests are temporarily unavailable."},{status:503,headers});
 return Response.json({requests:result.data,total:result.count??0,page:query.page,pageSize:query.pageSize},{headers});
}
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Booking review access required."},{status:403,headers});
 return handleSubmission(request,{maxBytes:4096,resultKey:"id",failureMessage:"Booking changed. Refresh and review the current request.",parse:(value:unknown)=>{
  const input=value as Record<string,unknown>;if(!input||typeof input!=="object"||Array.isArray(input)||!validUuid(input.id)||!Number.isSafeInteger(input.expectedVersion)||Number(input.expectedVersion)<1||!["under_review","declined"].includes(String(input.action))||typeof input.clientMessage!=="string"||input.clientMessage.trim().length>1000||(input.action==="declined"&&input.clientMessage.trim().length<3))throw new DomainError("INVALID_INPUT","Choose the current booking and include a client message when declining.");
  return {id:input.id,expectedVersion:Number(input.expectedVersion),action:String(input.action),clientMessage:input.clientMessage.trim()};
 },execute:(input,key)=>createSupabaseAdminClient().rpc("review_client_booking",{p_actor:actor.membership.id,p_submission_id:key,p_input:input})});
}
