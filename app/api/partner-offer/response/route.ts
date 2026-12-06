import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { partnerOfferHash } from "../../../../lib/operations/partner-offer-server";
import { parsePartnerResponse } from "../../../../lib/operations/outsourcing-offer-input";
import { handleSubmission } from "../../../../lib/operations/submissions";
export async function POST(request:Request) {
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers:{"Cache-Control":"private, no-store"}});
 const hash=await partnerOfferHash();if(!hash)return Response.json({error:"Open your current offer link."},{status:403,headers:{"Cache-Control":"private, no-store"}});
 return handleSubmission(request,{maxBytes:4096,parse:parsePartnerResponse,resultKey:"id",failureMessage:"This offer changed or has already been answered. Refresh its details before responding.",execute:(input,key)=>createSupabaseAdminClient().rpc("respond_outsourcing_offer",{p_token_hash:hash,p_submission_id:key,p_decision:input.decision,p_name:input.name,p_note:input.note,p_expected_offer:input.offerId})});
}
