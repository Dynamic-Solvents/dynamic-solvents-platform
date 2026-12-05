"use server";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { staffWorkspaceIdentity } from "../server";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { validUuid } from "../../../lib/operations/client-portal";
import { canApproveDispatch, dispatchDenial } from "../../../lib/operations/dispatch";

export type DispatchAction = { message:string; ok:boolean };

export async function applyDispatch(_previous:DispatchAction|null,form:FormData):Promise<DispatchAction>{
  if(process.env.DISPATCH_WORKSPACE_ENABLED!=="1") notFound();
  const {client,identity,level}=await staffWorkspaceIdentity();
  const id=form.get("movement"),intent=form.get("intent");
  const mv=Number(form.get("movementVersion")),jv=Number(form.get("jobVersion"));
  const invalid={ok:false,message:"The movement changed or the action is not allowed. Reload and try again."};
  if(!validUuid(id)||(intent!=="dispatch"&&intent!=="mark_ready")||
    !Number.isSafeInteger(mv)||mv<1||!Number.isSafeInteger(jv)||jv<1) return invalid;
  const {membership}=identity;
  const check=await client.from("wp5_dispatch_board").select("id")
    .eq("organization_id",membership.organization_id).eq("id",id).maybeSingle();
  if(check.error||!check.data) return invalid;
  if(intent==="mark_ready"&&!canApproveDispatch(membership.role,level)) return invalid;
  const service=createSupabaseAdminClient();
  const args={p_actor:membership.id,p_movement:id,p_expected_movement_version:mv,p_expected_job_version:jv};
  const r=intent==="dispatch" ? await service.rpc("dispatch_movement",{...args,p_mfa:level==="aal2"})
    : await service.rpc("command_operations_movement",{...args,p_command:"mark_ready"});
  if(r.error) return invalid;
  revalidatePath("/staff/dispatch");
  if(intent==="dispatch"&&r.data?.accepted!==true) return {ok:false,message:dispatchDenial(r.data?.code).message};
  return {ok:true,message:intent==="dispatch"?"Movement dispatched.":"Readiness signed off."};
}
