import { historyQuery } from "../../../../lib/operations/staff-history";
import { assignmentToken } from "../../../../lib/operations/assignment-token";
import { submissionKey } from "../../../../lib/operations/submissions";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { boundedText, parseAssignment, record, sha256, uuid } from "../../../../lib/operations/driver-input";
import { privateBody, privateJson, rpcFailure } from "../../../../lib/operations/driver-http";
export async function GET(request:Request) {
 try {
  const actor=await getStaffMembership();if(!actor)return privateJson({error:"Staff access required."},403);
  const url=new URL(request.url),movementId=url.searchParams.get("movementId");
  if(!movementId)return privateJson({error:"Select a movement."},400);
  const admin=createSupabaseAdminClient();
  const [access,reports,absences]=await Promise.all([
   admin.rpc("read_staff_history",{p_actor:actor.membership.id,...historyQuery(url,"execution_access",movementId)}),
   admin.rpc("read_staff_history",{p_actor:actor.membership.id,...historyQuery(url,"execution_reports",movementId)}),
   admin.rpc("read_staff_history",{p_actor:actor.membership.id,p_kind:"execution_absences"}),
  ]);
  if(access.error||reports.error||absences.error)return rpcFailure(access.error??reports.error??absences.error);
  return privateJson({access:access.data.items,reports:reports.data.items,accessCursor:access.data.nextCursor,reportsCursor:reports.data.nextCursor,absences:absences.data.items,absencesCursor:absences.data.nextCursor});
 }catch{return privateJson({error:"Invalid history query."},400);}
}

export async function POST(request: Request) {
  try {
    const body=record(await privateBody(request));
    const actor=await getStaffMembership(); if(!actor) return privateJson({error:"Staff access required."},403);
    const key=submissionKey(request);if(!key)return privateJson({error:"A submission identifier is required."},400);
    let input:Record<string,unknown>;let secret:string|null=null;
    if(body.action==="assign"){
      const parsed=parseAssignment(body,true);if(parsed.assigneeType!=="driver")return privateJson({error:"Use the Director-approved partner flow."},409);
      input={action:"assign",...parsed};secret=await assignmentToken(process.env.OUTSOURCING_LINK_SECRET,actor.membership.organization_id,actor.userId,key);
    }else if(body.action==="absence"){
      const start=boundedText(body.startsAt,40),end=boundedText(body.endsAt,40);if(!Number.isFinite(Date.parse(start))||!Number.isFinite(Date.parse(end))||Date.parse(end)<=Date.parse(start))throw new Error("Enter a valid leave period.");
      input={action:body.action,driverId:uuid(body.driverId),startsAt:start,endsAt:end};
    }else if(body.action==="cancelAbsence")input={action:body.action,absenceId:uuid(body.absenceId)};
    else if(body.action==="revoke")input={action:body.action,accessId:uuid(body.accessId)};
    else if(body.action==="review"){
      const decision=boundedText(body.decision,20);if(!["verified","rejected"].includes(decision))throw new Error("Choose a review decision.");
      input={action:body.action,reportId:uuid(body.reportId),decision,note:boundedText(body.note,1000)};
    }else throw new Error("Unsupported command.");
    const {data,error}=await createSupabaseAdminClient().rpc("submit_workspace_execution",{p_actor:actor.membership.id,p_user:actor.userId,p_submission_id:key,p_input:input,p_token_hash:secret?await sha256(secret):null});
    if(error)return rpcFailure(error);
    return privateJson({...data,...(secret?{link:`${new URL(request.url).origin}/driver/#${secret}`}:{})},secret?201:200);
  }catch(error){return privateJson({error:error instanceof Error?error.message:"Check the assignment fields."},400);}
}
