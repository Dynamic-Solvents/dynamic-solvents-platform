import { getStaffMembership } from "../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { handleSubmission } from "../../../../lib/operations/submissions";
import { parseInstructionReview } from "../../../../lib/operations/intake-input";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request){
 const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
 const params=new URL(request.url).searchParams,page=Number(params.get("page")??1),status=params.get("status")??"open";
 if(!Number.isSafeInteger(page)||page<1||page>10000||!["open","all"].includes(status))return Response.json({error:"Invalid queue filters."},{status:400,headers});
 const admin=createSupabaseAdminClient();let query=admin.from("operations_instruction_drafts").select("id,status,version,source_document_id,source_reference,revision,supersedes_id,linked_job_id,parser_version,extracted_fields,issues,review_note,created_at,source_documents!inner(original_filename,scan_status,status)",{count:"exact"}).eq("organization_id",actor.membership.organization_id);
 if(status==="open")query=query.in("status",["awaiting_scan","review","revision_review"]);
 const result=await query.order("created_at",{ascending:false}).order("id").range((page-1)*25,page*25-1);
 const members=await admin.from("organization_memberships").select("id,display_name,role").eq("organization_id",actor.membership.organization_id).eq("is_active",true).in("role",["administrator","coordinator"]).order("display_name").limit(500);
 if(result.error||members.error)return Response.json({error:"Instruction queue unavailable."},{status:503,headers});
 const previousIds=[...new Set((result.data??[]).map(d=>d.supersedes_id).filter(Boolean))];
 const previous=previousIds.length?await admin.from("operations_instruction_drafts").select("id,revision,extracted_fields,source_document_id,linked_job_id").eq("organization_id",actor.membership.organization_id).in("id",previousIds):{data:[],error:null};
 if(previous.error)return Response.json({error:"Revision comparison unavailable."},{status:503,headers});
 return Response.json({drafts:result.data,total:result.count,page,pageSize:25,previous:previous.data,members:members.data,canEdit:["administrator","coordinator"].includes(actor.membership.role)},{headers});
}
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Operations preparation access required."},{status:403,headers});
 return handleSubmission(request,{maxBytes:32768,resultKey:"id",parse:parseInstructionReview,failureMessage:"Instruction review could not be confirmed. Check the source scan, current revision, accepted job links and review details.",execute:(input,key)=>createSupabaseAdminClient().rpc("review_instruction_draft",{p_actor:actor.membership.id,p_submission_id:key,p_input:input})});
}
