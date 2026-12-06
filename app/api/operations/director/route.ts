import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { directorReportRange } from "../../../../lib/operations/director-report";
export async function GET(request:Request){
 const actor=await getStaffMembership();const headers={"Cache-Control":"private, no-store"};
 if(!actor||!["administrator","director"].includes(actor.membership.role))return Response.json({error:"Leadership access required."},{status:403,headers});
 const query=new URL(request.url).searchParams;let range;
 try{range=directorReportRange(query.get("from")??undefined,query.get("until")??undefined);}catch(error){return Response.json({error:(error as Error).message},{status:400,headers});}
 const db=createSupabaseAdminClient();
 const [{data,error},{data:timeliness,error:historyError}]=await Promise.all([db.rpc("read_director_workspace",{p_actor:actor.membership.id}),db.rpc("read_director_timeliness",{p_actor:actor.membership.id,p_from:range.from,p_until:range.until})]);
 return error||historyError?Response.json({error:"Director data unavailable."},{status:503,headers}):Response.json({...data,timeliness},{headers});
}
