import {getStaffMembership} from "../../../../../lib/supabase/auth";
import {createSupabaseAdminClient} from "../../../../../lib/supabase/admin";
import {validUuid} from "../../../../../lib/operations/client-portal";
import {handleSubmission} from "../../../../../lib/operations/submissions";
import {parseBookingMessage} from "../../../../../lib/operations/client-conversation";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request){
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Booking review access required."},{status:403,headers});
 const scope={userId:actor.userId,operatorId:actor.membership.organization_id,clientId:null};const staff=actor.membership.id;
 const params=new URL(request.url).searchParams;const id=params.get("bookingId"),before=params.get("before"),beforeId=params.get("beforeId");
 if(!validUuid(id)||(Boolean(before)!==Boolean(beforeId))||(beforeId&&!validUuid(beforeId))||(before&&(!/^\d{4}-\d{2}-\d{2}T/.test(before)||!Number.isFinite(Date.parse(before)))))return Response.json({error:"Invalid booking or history cursor."},{status:400,headers});
 const result=await createSupabaseAdminClient().rpc("client_booking_conversation",{p_user:scope.userId,p_org:scope.operatorId,p_client:scope.clientId,p_booking:id,p_staff:staff,p_before:before,p_before_id:beforeId});
 if(result.error)return Response.json({error:"Booking conversation unavailable."},{status:result.error.code==="P0002"?404:503,headers});
 return Response.json({...result.data,viewerId:scope.userId},{headers});
}
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Booking review access required."},{status:403,headers});
 const scope={userId:actor.userId,operatorId:actor.membership.organization_id,clientId:null};const staff=actor.membership.id;
 return handleSubmission(request,{maxBytes:10000,parse:parseBookingMessage,resultKey:"id",failureMessage:"The message could not be confirmed. Retry the original message safely, or refresh if the booking changed.",execute:(input,key)=>createSupabaseAdminClient().rpc("submit_client_booking_message",{p_user:scope.userId,p_org:scope.operatorId,p_client:scope.clientId,p_staff:staff,p_submission_id:key,p_input:input})});
}
