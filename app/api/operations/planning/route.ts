import { getStaffMembership } from "../../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { validUuid } from "../../../../lib/operations/client-portal";
import { handleSubmission } from "../../../../lib/operations/submissions";
import { parsePlanningCommand } from "../../../../lib/operations/planning-input";
const headers={"Cache-Control":"private, no-store"};
export async function GET(request:Request){
 const actor=await getStaffMembership();if(!actor)return Response.json({error:"Staff access required."},{status:403,headers});
 const jobId=new URL(request.url).searchParams.get("jobId");if(jobId&&!validUuid(jobId))return Response.json({error:"Invalid shipment."},{status:400,headers});
 const db=createSupabaseAdminClient(),org=actor.membership.organization_id;
 try{
  const [vehicles,windows,reservations,members,job]=await Promise.all([
   db.from("fleet_vehicles").select("id,reference,tracker_identifier,active").eq("organization_id",org).order("reference").limit(501),
   db.from("fleet_unavailability").select("id,vehicle_id,starts_at,ends_at,reason").eq("organization_id",org).is("revoked_at",null).gt("ends_at",new Date().toISOString()).order("starts_at").limit(501),
   db.from("operations_movements").select("id,job_id,status,fleet_vehicle_id,scheduled_start_at,scheduled_end_at,operations_jobs!inner(job_number)").eq("organization_id",org).not("fleet_vehicle_id","is",null).not("status","in","(completed,cancelled)").order("scheduled_start_at").limit(501),
   db.from("organization_memberships").select("id,display_name,role").eq("organization_id",org).eq("is_active",true).in("role",["administrator","coordinator"]).order("display_name").limit(501),
   jobId?db.from("operations_jobs").select("id,job_number,status,version,primary_owner_membership_id,backup_owner_membership_id,committed_pickup_at,committed_delivery_at,cargo_items,operations_movements(id,sequence_number,status,version,fleet_vehicle_id,scheduled_start_at,scheduled_end_at,container_reference,planning_instructions,handling_instructions,operations_stops(id,name,address_text,sequence_number,stop_type,planned_at,progress_status))").eq("organization_id",org).eq("id",jobId).maybeSingle():Promise.resolve({data:null,error:null}),
  ]);
  if([vehicles,windows,reservations,members,job].some(result=>result.error))throw new Error("Query failed");
  if(jobId&&!job.data)return Response.json({error:"Shipment unavailable."},{status:404,headers});
  const movementIds=(job.data?.operations_movements??[]).map(m=>m.id);
  const allocations=movementIds.length?await db.from("operations_quantity_allocations").select("id,movement_id,stop_id,cargo_index,cargo_snapshot,expected,received,damaged,source_document_id,reviewed_at,review_note").eq("organization_id",org).in("movement_id",movementIds).order("cargo_index").limit(501):{data:[],error:null};
  const documents=jobId?await db.from("operations_job_documents").select("document_id,source_documents!inner(id,original_filename,status,scan_status)").eq("organization_id",org).eq("job_id",jobId).eq("source_documents.status","verified").eq("source_documents.scan_status","clean").limit(501):{data:[],error:null};
  if(allocations.error||documents.error)throw new Error("Query failed");
  return Response.json({job:job.data,vehicles:vehicles.data,windows:windows.data,reservations:reservations.data,members:members.data,allocations:allocations.data,documents:documents.data,truncated:[vehicles,windows,reservations,members,allocations,documents].some(result=>(result.data?.length??0)>500),canEdit:["administrator","coordinator"].includes(actor.membership.role),canManageFleet:actor.membership.role==="administrator"},{headers});
 }catch{return Response.json({error:"Planning records could not be loaded. Retry before changing work."},{status:503,headers});}
}
export async function POST(request:Request){
 if(request.headers.get("origin")!==new URL(request.url).origin)return Response.json({error:"Invalid request."},{status:403,headers});
 const actor=await getStaffMembership();if(!actor||!["administrator","coordinator"].includes(actor.membership.role))return Response.json({error:"Operations preparation access required."},{status:403,headers});
 return handleSubmission(request,{maxBytes:32768,resultKey:"id",failureMessage:"Planning was not confirmed. Review current versions, active assignments, partner appointments, availability and evidence before retrying.",parse:parsePlanningCommand,execute:(input,key)=>createSupabaseAdminClient().rpc("submit_operations_planning",{p_actor:actor.membership.id,p_submission_id:key,p_input:input})});
}
