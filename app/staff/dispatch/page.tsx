import { notFound } from "next/navigation";
import { staffWorkspaceIdentity } from "../server";
import { StateBlock } from "../../ds";
import type { DispatchCard } from "../../../lib/operations/dispatch";
import { staffQueuePage } from "../../../lib/operations/staff-workspace";
import { type StaffPageProps } from "../Screen";
import { applyDispatch } from "./actions";
import { DispatchBoard } from "./DispatchBoard";

export default async function Page({searchParams}:StaffPageProps){
  if(process.env.DISPATCH_WORKSPACE_ENABLED!=="1") notFound();
  const page=staffQueuePage((await searchParams)?.page),start=(page-1)*100;
  const {client,identity,level}=await staffWorkspaceIdentity();
  const {data,error}=await client.from("wp5_dispatch_board")
    .select("id,sequence_number,status,movement_version,job_version,job_number,owner,backup,vehicle_reference,readiness")
    .eq("organization_id",identity.membership.organization_id).order("status").order("job_number").order("sequence_number")
    .order("id").range(start,start+100).returns<DispatchCard[]>();
  if(error) return <StateBlock state="error" title="Dispatch unavailable" description="Latest movement checks could not be loaded."/>;
  return <DispatchBoard cards={(data??[]).slice(0,100)} role={identity.membership.role} level={level}
    more={(data??[]).length>100&&page<10_000} page={page} action={applyDispatch}/>;
}
