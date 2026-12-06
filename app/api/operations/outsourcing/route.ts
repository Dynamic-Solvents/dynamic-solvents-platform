import { getStaffMembership } from "../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { handleSubmission } from "../../../../lib/operations/submissions";
import { parseOutsourcingCommand } from "../../../../lib/operations/outsourcing";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request) {
  const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
  const params=new URL(request.url).searchParams,page=Number(params.get("page")??1),q=params.get("q")?.trim()??"",status=params.get("status")??"all";
  if(!Number.isSafeInteger(page)||page<1||page>10000||q.length>80||q&&!/^[\p{L}\p{N} -]+$/u.test(q)||!["all","awaiting_review"].includes(status))return Response.json({error:"Invalid proposal filters."},{status:400,headers});
  const admin=createSupabaseAdminClient();const org=actor.membership.organization_id;
  let proposalsQuery=admin.from("operations_outsourcing").select("id,movement_id,partner_id,revision,amount_minor,currency,requested_pickup,scope,change_summary,source_document_id,status,decision_note,created_at",{count:"exact"}).eq("organization_id",org);
  if(q)proposalsQuery=proposalsQuery.ilike("scope",`%${q}%`);
  if(status!=="all")proposalsQuery=proposalsQuery.eq("status",status);

  const [partners,proposals,jobs,documents]=await Promise.all([
    admin.from("operations_partners").select("id,name,contact_name,contact_email,verified_at,active,version").eq("organization_id",org).order("created_at",{ascending:false}).limit(100),
    proposalsQuery.order("updated_at",{ascending:false}).order("id").range((page-1)*25,page*25-1),
    admin.from("operations_jobs").select("id,job_number,operations_movements(id,sequence_number,status)").eq("organization_id",org).not("status","in","(closed,cancelled)").order("updated_at",{ascending:false}).limit(100),
    admin.from("source_documents").select("id,original_filename").eq("organization_id",org).eq("status","verified").eq("scan_status","clean").order("created_at",{ascending:false}).limit(100),
  ]);
  if(partners.error||proposals.error||jobs.error||documents.error)return Response.json({error:"Outsourcing records are unavailable. The workspace migration may still be pending."},{status:503,headers});
  const movementIds=proposals.data.map(row=>row.movement_id),partnerIds=proposals.data.map(row=>row.partner_id);
  const [proposalMovements,proposalPartners]=await Promise.all([
    movementIds.length?admin.from("operations_movements").select("job_id").eq("organization_id",org).in("id",movementIds):{data:[],error:null},
    partnerIds.length?admin.from("operations_partners").select("id,name,contact_name,contact_email,verified_at,active,version").eq("organization_id",org).in("id",partnerIds):{data:[],error:null},
  ]);
  if(proposalMovements.error||proposalPartners.error)return Response.json({error:"Proposal context unavailable."},{status:503,headers});
  const jobIds=[...new Set(proposalMovements.data.map(row=>row.job_id))];
  const related=jobIds.length?await admin.from("operations_jobs").select("id,job_number,operations_movements(id,sequence_number,status)").eq("organization_id",org).in("id",jobIds):{data:[],error:null};
  if(related.error)return Response.json({error:"Proposal shipments unavailable."},{status:503,headers});
  jobs.data=[...new Map([...jobs.data,...related.data].map(row=>[row.id,row])).values()];
  partners.data=[...new Map([...partners.data,...proposalPartners.data].map(row=>[row.id,row])).values()];
  return Response.json({total:proposals.count,page,partners:partners.data,proposals:proposals.data,jobs:jobs.data,documents:documents.data,limited:jobs.data.length===100||documents.data.length===100||partners.data.length===100},{headers});
}
export async function POST(request:Request) {
  if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
  const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
  return handleSubmission(request,{maxBytes:6000,parse:parseOutsourcingCommand,resultKey:"id",failureMessage:"The proposal changed or its partner, movement or quotation is not ready. Refresh and review before retrying.",execute:(input,key)=>createSupabaseAdminClient().rpc("submit_outsourcing",{p_actor:actor.membership.id,p_submission_id:key,p_input:input})});
}
