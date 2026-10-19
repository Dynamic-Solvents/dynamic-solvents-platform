import { createSupabaseServerClient } from "../../../../lib/supabase/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { validAccessId } from "../../../../lib/external-access/input";
export async function GET(_request:Request,context:{params:Promise<{id:string}>}){
 const headers={"Cache-Control":"private, no-store"};const {id}=await context.params;
 if(!validAccessId(id))return Response.json({error:"Assignment unavailable."},{status:404,headers});
 const session=await createSupabaseServerClient();const {data:{user}}=await session.auth.getUser();
 if(!user)return Response.json({error:"Sign in first."},{status:401,headers});
 // Existing task RPC rechecks the exact assignee, active account, absence, revocation and expiry.
 const {data,error}=await createSupabaseAdminClient().rpc("read_external_task",{p_user:user.id,p_access:id});
 return error?Response.json({error:"Assignment unavailable. Refresh or contact operations."},{status:403,headers}):Response.json(data,{headers});
}
