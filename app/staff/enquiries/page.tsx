import { notFound } from "next/navigation";
import { StateBlock } from "../../ds";
import { staffWorkspaceIdentity } from "../server";
import { staffQueuePage } from "../../../lib/operations/staff-workspace";
import type { StaffPageProps } from "../Screen";
import { EnquiryBoard } from "./EnquiryBoard";
import { recordFirstReply } from "./actions";
import type { EnquiryItem } from "./model";

async function loadEnquiryQueue(page:number){
  const {client,identity}=await staffWorkspaceIdentity();
  const start=(page-1)*100;
  const {data,error}=await client.from("wp6_enquiry_board")
    .select("id,kind,subject,stage,created_at,first_reply_due_at,backup_due_at,director_due_at,first_replied_at,escalation_level,owner,backup,owner_id,backup_id,delivery,mail")
    .eq("organization_id",identity.membership.organization_id)
    .order("first_replied_at",{ascending:true,nullsFirst:true}).order("escalation_level",{ascending:false}).order("first_reply_due_at").order("id")
    .range(start,start+100).returns<EnquiryItem[]>();
  return {rows:data??[],error,staffId:identity.membership.id,readAt:Date.now()};
}

export default async function Page({searchParams}:StaffPageProps){
  if(process.env.ENQUIRY_WORKSPACE_ENABLED!=="1")notFound();
  const page=staffQueuePage((await searchParams)?.page);
  const {rows,error,staffId,readAt}=await loadEnquiryQueue(page);
  if(error)return <StateBlock state="error" title="Enquiry queue unavailable" description="The records could not be loaded. Reload and try again."/>;
  return <EnquiryBoard rows={rows.slice(0,100)} initialNow={readAt} staffId={staffId}
    action={recordFirstReply} page={page} more={rows.length>100&&page<10_000}/>;
}
