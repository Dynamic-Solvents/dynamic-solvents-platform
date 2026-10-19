import { getStaffMembership } from "../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { historyQuery } from "../../../../lib/operations/staff-history";
import { privateJson,rpcFailure } from "../../../../lib/operations/driver-http";
export async function GET(request:Request){
 const actor=await getStaffMembership();if(!actor)return privateJson({error:"Staff access required."},403);
 try{const query=historyQuery(new URL(request.url));const {data,error}=await createSupabaseAdminClient().rpc("read_staff_history",{p_actor:actor.membership.id,...query});if(error)return rpcFailure(error);return privateJson(data);}catch{return privateJson({error:"Invalid history query."},400);}
}
