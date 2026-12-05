"use server";
import { notFound } from "next/navigation";
import { revalidatePath } from "next/cache";
import { validUuid } from "../../../lib/operations/client-portal";
import { staffWorkspaceIdentity } from "../server";

export type ReplyResult={ok:boolean;message:string};
export async function recordFirstReply(_previous:ReplyResult|null,form:FormData):Promise<ReplyResult>{
  if(process.env.ENQUIRY_WORKSPACE_ENABLED!=="1")notFound();
  const id=form.get("enquiry");
  if(!validUuid(id)||form.get("confirmed")!=="yes")return {ok:false,message:"Confirm the first reply was sent before recording it."};
  const {client,identity}=await staffWorkspaceIdentity();
  const check=await client.from("wp6_enquiry_board").select("id,stage,owner_id,backup_id")
    .eq("organization_id",identity.membership.organization_id).eq("id",id).maybeSingle();
  const failed={ok:false,message:"The enquiry changed or is unavailable. Reload to try again."};
  if(check.error||check.data?.stage!=="open"||!check.data.owner_id||!check.data.backup_id)return failed;
  const result=await client.rpc("record_wp6_first_reply",{p_enquiry:id});
  if(result.error||result.data!==true)return failed;
  revalidatePath("/staff/enquiries");
  return {ok:true,message:"First reply recorded. The escalation stopped."};
}
