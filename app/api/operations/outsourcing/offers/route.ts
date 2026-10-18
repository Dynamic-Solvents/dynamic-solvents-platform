import { getStaffMembership } from "../../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { validUuid } from "../../../../../lib/operations/client-portal";
import { parseOfferCommand } from "../../../../../lib/operations/outsourcing-offer-input";
import { handleSubmission } from "../../../../../lib/operations/submissions";
import { outsourcingOrigin,outsourcingToken,outsourcingTokenHash } from "../../../../../lib/operations/outsourcing-links.mjs";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request) {
 const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
 const id=new URL(request.url).searchParams.get("proposalId");if(!validUuid(id))return Response.json({error:"Choose a proposal."},{status:400,headers});
 const admin=createSupabaseAdminClient(),org=actor.membership.organization_id;
 const [offers,deliveries,proposal]=await Promise.all([
  admin.from("operations_outsourcing_offers").select("id,proposal_id,revision,status,recipient_email,recipient_name,expires_at,sent_at,responded_at,responded_name,response_note,revoked_at,created_at").eq("organization_id",org).eq("proposal_id",id).order("created_at",{ascending:false}).limit(100),
  admin.rpc("outsourcing_delivery_status",{p_actor:actor.membership.id}),
  admin.from("operations_outsourcing").select("movement_id").eq("id",id).eq("organization_id",org).maybeSingle(),
 ]);
 if(offers.error||deliveries.error||proposal.error||!proposal.data)return Response.json({error:"Offer records are unavailable."},{status:503,headers});
 const movement=await admin.from("operations_movements").select("status,job_id").eq("id",proposal.data.movement_id).eq("organization_id",org).maybeSingle();
 if(movement.error||!movement.data)return Response.json({error:"Movement is unavailable."},{status:503,headers});
 const [job,access]=await Promise.all([
  admin.from("operations_jobs").select("id,version").eq("id",movement.data.job_id).eq("organization_id",org).maybeSingle(),
  admin.from("movement_access").select("id,outsourcing_offer_id,expires_at,revoked_at,redeemed_at,vehicle_reference").eq("organization_id",org).eq("movement_id",proposal.data.movement_id).not("outsourcing_offer_id","is",null).order("created_at",{ascending:false}).limit(100),
 ]);
 if(job.error||access.error||!job.data)return Response.json({error:"Shipment context is unavailable."},{status:503,headers});
 const offerIds=new Set((offers.data??[]).map(item=>item.id));
 return Response.json({offers:offers.data,deliveries:(deliveries.data??[]).filter((item:{offerId:string})=>offerIds.has(item.offerId)),access:access.data,jobId:job.data.id,expectedVersion:job.data.version,movementStatus:movement.data.status},{headers});
}
export async function POST(request:Request) {
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Appointment preparation access required."},{status:403,headers});
 return handleSubmission(request,{maxBytes:4096,parse:parseOfferCommand,resultKey:"id",failureMessage:"The appointment changed or its approval, acceptance or readiness is incomplete. Refresh and review it before retrying.",execute:async(input,key)=>{
  let tokenHash:string|null=null;
  if(input.action!=="revoke_offer") {
   outsourcingOrigin(process.env.NEXT_PUBLIC_PORTAL_URL);
   tokenHash=await outsourcingTokenHash(await outsourcingToken(process.env.OUTSOURCING_LINK_SECRET,input.action==="queue_offer"?"offer":"execution",key));
  }
  return createSupabaseAdminClient().rpc("submit_outsourcing_offer",{p_actor:actor.membership.id,p_submission_id:key,p_input:input,p_token_hash:tokenHash});
 }});
}
