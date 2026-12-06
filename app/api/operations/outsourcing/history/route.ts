import { getStaffMembership } from "../../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { validUuid } from "../../../../../lib/operations/client-portal";
import { appointmentSnapshot,appointmentChanges } from "../../../../../lib/operations/outsourcing-history";
export async function GET(request:Request){
 const headers={"Cache-Control":"private, no-store"};const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
 const params=new URL(request.url).searchParams,id=params.get("id"),page=Number(params.get("page")??1);
 if(!validUuid(id)||!Number.isSafeInteger(page)||page<1||page>10000)return Response.json({error:"Invalid history request."},{status:400,headers});
 const db=createSupabaseAdminClient(),org=actor.membership.organization_id;
 const current=await db.from("operations_outsourcing").select("id,revision,partner_id,movement_id,amount_minor,currency,requested_pickup,scope,source_document_id").eq("id",id).eq("organization_id",org).maybeSingle();
 if(current.error)return Response.json({error:"History unavailable."},{status:503,headers});if(!current.data)return Response.json({error:"Proposal unavailable."},{status:404,headers});
 const [history,previous]=await Promise.all([
 db.from("operations_outsourcing_history").select("id,revision,action,snapshot,created_at",{count:"exact"}).eq("organization_id",org).eq("proposal_id",id).order("created_at",{ascending:false}).order("id").range((page-1)*25,page*25-1),
 db.from("operations_outsourcing_history").select("snapshot,revision").eq("organization_id",org).eq("proposal_id",id).lt("revision",current.data.revision).order("revision",{ascending:false}).order("created_at",{ascending:false}).limit(1),
 ]);
 if(history.error||previous.error)return Response.json({error:"History unavailable."},{status:503,headers});
 return Response.json({revision:current.data.revision,previousRevision:previous.data[0]?.revision??null,changes:previous.data.length?appointmentChanges(appointmentSnapshot(previous.data[0].snapshot),appointmentSnapshot(current.data)):[],items:history.data.map(row=>({id:row.id,revision:row.revision,action:row.action,createdAt:row.created_at,snapshot:appointmentSnapshot(row.snapshot)})),page,total:history.count},{headers});
}
