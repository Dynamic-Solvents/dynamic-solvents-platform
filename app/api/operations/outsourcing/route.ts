import { getStaffMembership } from "../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { handleSubmission } from "../../../../lib/operations/submissions";
import { parseOutsourcingCommand } from "../../../../lib/operations/outsourcing";
const headers={"Cache-Control":"private, no-store"};
export async function GET() {
  const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
  const admin=createSupabaseAdminClient();const org=actor.membership.organization_id;
  const [partners,proposals,jobs,documents]=await Promise.all([
    admin.from("operations_partners").select("id,name,contact_name,contact_email,verified_at,active,version").eq("organization_id",org).order("created_at",{ascending:false}).limit(100),
    admin.from("operations_outsourcing").select("id,movement_id,partner_id,revision,amount_minor,currency,requested_pickup,scope,change_summary,source_document_id,status,decision_note,created_at").eq("organization_id",org).order("updated_at",{ascending:false}).limit(100),
    admin.from("operations_jobs").select("id,job_number,operations_movements(id,sequence_number,status)").eq("organization_id",org).not("status","in","(closed,cancelled)").order("updated_at",{ascending:false}).limit(100),
    admin.from("source_documents").select("id,original_filename").eq("organization_id",org).eq("status","verified").eq("scan_status","clean").order("created_at",{ascending:false}).limit(100),
  ]);
  if(partners.error||proposals.error||jobs.error||documents.error)return Response.json({error:"Outsourcing records are unavailable. The workspace migration may still be pending."},{status:503,headers});
  return Response.json({partners:partners.data,proposals:proposals.data,jobs:jobs.data,documents:documents.data,limited:jobs.data.length===100||documents.data.length===100||partners.data.length===100||proposals.data.length===100},{headers});
}
export async function POST(request:Request) {
  if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
  const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
  return handleSubmission(request,{maxBytes:6000,parse:parseOutsourcingCommand,resultKey:"id",failureMessage:"The proposal changed or its partner, movement or quotation is not ready. Refresh and review before retrying.",execute:(input,key)=>createSupabaseAdminClient().rpc("submit_outsourcing",{p_actor:actor.membership.id,p_submission_id:key,p_input:input})});
}
