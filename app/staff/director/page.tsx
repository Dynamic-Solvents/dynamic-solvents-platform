import { notFound } from "next/navigation";
import { StateBlock } from "../../ds";
import { directorAccess,type Candidate,type DirectorItem } from "../../../lib/operations/director";
import { staffQueuePage } from "../../../lib/operations/staff-workspace";
import { staffWorkspaceIdentity } from "../server";
import type { StaffPageProps } from "../Screen";
import { DirectorBoard } from "./DirectorBoard";
import { reassignOwner } from "./actions";
import "./director.css";

export default async function Page({searchParams}:StaffPageProps){
  if(process.env.DIRECTOR_WORKSPACE_ENABLED!=="1")notFound();
  const {identity,client,level}=await staffWorkspaceIdentity();
  const mode=directorAccess(identity.membership.role,level);
  if(mode==="denied")notFound();
  const q=await searchParams,page=staffQueuePage(q?.page),start=(page-1)*100;
  const focus=typeof q?.item==="string"&&q.item.length<80?q.item:undefined;
  const org=identity.membership.organization_id;
  const [items,staff]=await Promise.all([
    client.from("wp7_director_queue").select("id,kind,title,created_at,owner_id,backup_id,owner,backup,level,owner_due_at,backup_due_at,director_due_at,next_due_at")
      .eq("organization_id",org).order("owner_missing",{ascending:false}).order("level",{ascending:false}).order("next_due_at",{nullsFirst:false}).order("id")
      .range(start,start+100).returns<DirectorItem[]>(),
    mode==="reassign"?client.from("organization_memberships").select("id,display_name")
      .eq("organization_id",org).eq("is_active",true).in("role",["admin","director","ops_controller","staff"])
      .order("display_name").order("id").limit(1000).returns<Candidate[]>():null,
  ]);
  if(items.error||staff?.error)return <StateBlock state="error" title="Director queue unavailable" description="Refresh to load the latest records."/>;
  if((staff?.data?.length??0)>=1000)return <StateBlock state="error" title="Roster exceeds this view"
    description="No changes were made. The full assignee roster could not be verified."/>;
  return <DirectorBoard items={(items.data??[]).slice(0,100)} focus={focus} staff={staff?.data??undefined}
    action={mode==="reassign"?reassignOwner:undefined} page={page} more={(items.data?.length??0)>100&&page<10_000}/>;
}
