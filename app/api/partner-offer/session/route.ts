import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { privateBody,privateJson } from "../../../../lib/operations/driver-http";
import { validSecret,sha256 } from "../../../../lib/operations/driver-input";
import { PARTNER_OFFER_COOKIE,partnerOfferHash } from "../../../../lib/operations/partner-offer-server";
export async function POST(request:Request) {
 try {
  const body=await privateBody(request) as {token?:unknown};
  if(!validSecret(body.token))return privateJson({error:"This offer link is invalid."},400);
  const {data,error}=await createSupabaseAdminClient().rpc("read_outsourcing_offer",{p_token_hash:await sha256(body.token)});
  if(error||!data)return privateJson({error:"This offer link has expired or changed. Ask operations for a current link."},403);
  const response=privateJson(data);
  response.cookies.set(PARTNER_OFFER_COOKIE,body.token,{httpOnly:true,secure:new URL(request.url).protocol==="https:",sameSite:"strict",path:"/api/partner-offer",expires:new Date(data.expiresAt)});
  return response;
 }catch{return privateJson({error:"The offer could not be opened. Retry your original link."},400);}
}
export async function GET() {
 const hash=await partnerOfferHash();if(!hash)return privateJson({error:"Open the offer using the secure link sent to you."},403);
 const {data,error}=await createSupabaseAdminClient().rpc("read_outsourcing_offer",{p_token_hash:hash});
 return error||!data?privateJson({error:"This offer link has expired or changed. Ask operations for a current link."},403):privateJson(data);
}
