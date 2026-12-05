"use server";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { directorAccess,reassignCommand } from "../../../lib/operations/director";
import { staffWorkspaceIdentity } from "../server";

export type ReassignResult={ok:boolean;message:string};
export async function reassignOwner(_previous:ReassignResult|null,form:FormData):Promise<ReassignResult>{
  if(process.env.DIRECTOR_WORKSPACE_ENABLED!=="1")notFound();
  const {client,identity,level}=await staffWorkspaceIdentity();
  if(directorAccess(identity.membership.role,level)!=="reassign")return {ok:false,message:"Director with MFA required."};
  const input=reassignCommand(identity.membership.organization_id,form);
  if(!input)return {ok:false,message:"Choose an owner and a different backup."};
  const {data,error}=await client.rpc("reassign_owner",input);
  if(error)return {ok:false,message:error.code==="40001"?"Ownership changed. Reload and review the current assignees.":"Reassignment could not be saved."};
  if(data!==true)return {ok:false,message:"Ownership is unchanged."};
  revalidatePath("/staff","layout");
  return {ok:true,message:"Ownership reassigned and recorded. Escalation timers were not reset."};
}
