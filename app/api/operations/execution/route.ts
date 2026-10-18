import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { boundedText, parseAssignment, randomSecret, record, sha256, uuid } from "../../../../lib/operations/driver-input";
import { privateBody, privateJson, rpcFailure } from "../../../../lib/operations/driver-http";
export async function GET() {
  try {
    const actor=await getStaffMembership(); if(!actor) return privateJson({error:"Staff access required."},403);
    const admin=createSupabaseAdminClient(); const org=actor.membership.organization_id;
    const [access,reports,absences]=await Promise.all([
      admin.from("movement_access").select("id,movement_id,assignee_name,assignee_type,expires_at,redeemed_at,revoked_at,vehicle_reference").eq("organization_id",org).order("created_at",{ascending:false}).limit(500),
      admin.from("driver_reports").select("id,access_id,kind,observed_at,received_at,payload,scan_status,review_status,review_note,proof_path").eq("organization_id",org).order("received_at",{ascending:false}).limit(500),
      admin.from("driver_absences").select("id,driver_membership_id,starts_at,ends_at").eq("organization_id",org).is("revoked_at",null).gte("ends_at",new Date().toISOString()).order("starts_at").limit(100),
    ]);
    if(access.error || reports.error || absences.error) return rpcFailure(null);
    return privateJson({access:access.data,absences:absences.data,reports:reports.data?.map(({proof_path,...r})=>({...r,hasProof:!!proof_path}))});
  } catch { return rpcFailure(null); }
}
export async function POST(request: Request) {
  try {
    const body=record(await privateBody(request));
    const actor=await getStaffMembership(); if(!actor) return privateJson({error:"Staff access required."},403);
    const admin=createSupabaseAdminClient(); const args={p_actor:actor.membership.id,p_user:actor.userId};
    if(body.action === "cancelAbsence") {
      const {error}=await admin.rpc("cancel_driver_absence",{...args,p_absence:uuid(body.absenceId)});
      return error ? rpcFailure(error) : privateJson({ok:true});
    }
    if(body.action === "absence") {
      const start=boundedText(body.startsAt,40),end=boundedText(body.endsAt,40);
      if(!Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end)) || Date.parse(end)<=Date.parse(start)) throw new Error("Enter a valid leave period.");
      const {error}=await admin.rpc("set_driver_absence",{...args,p_driver:uuid(body.driverId),p_start:start,p_end:end});
      return error ? rpcFailure(error) : privateJson({ok:true});
    }
    if(body.action === "assign") {
      const input=parseAssignment(body);
      if (input.assigneeType === "subcontractor") return privateJson({error:"Outsourced appointments require a Director-approved proposal and partner acceptance."},409);
      const secret=randomSecret();
      const {data,error}=await admin.rpc("issue_movement_access",{...args,p_input:input,p_token_hash:await sha256(secret)});
      if(error) return rpcFailure(error);
      return privateJson({...data,link:`${new URL(request.url).origin}/driver/#${secret}`},201);
    }
    if(body.action === "revoke") {
      const {error}=await admin.rpc("revoke_movement_access",{...args,p_access:uuid(body.accessId)});
      return error ? rpcFailure(error) : privateJson({ok:true});
    }
    if(body.action === "review") {
      const decision=boundedText(body.decision,20); if(!["verified","rejected"].includes(decision)) throw new Error("Choose a review decision.");
      const {error}=await admin.rpc("review_driver_report",{...args,p_report:uuid(body.reportId),p_decision:decision,p_note:boundedText(body.note,1000)});
      return error ? rpcFailure(error) : privateJson({ok:true});
    }
    throw new Error("Unsupported command.");
  } catch(error) { return privateJson({error:error instanceof Error ? error.message : "Check the assignment fields."},400); }
}
