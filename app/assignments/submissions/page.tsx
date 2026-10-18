import { redirect } from "next/navigation";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { DeviceSubmissionQueue } from "./DeviceSubmissionQueue";
import styles from "../../workspace/role-pages.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Submission queue",robots:{index:false,follow:false}};
export default async function SubmissionQueuePage() {
  const identity=await getWorkspaceIdentity("driver");if(!identity)redirect("/login?next=/assignments");
  const admin=createSupabaseAdminClient();
  const memberships=await admin.from("organization_memberships").select("id,organization_id").eq("user_id",identity.userId).eq("role","driver").eq("is_active",true);
  if(memberships.error)throw new Error("Driver access could not be confirmed.");
  const grants=memberships.data?.length?await admin.from("movement_access").select("id").in("assignee_membership_id",memberships.data.map(member=>member.id)).limit(500):{data:[],error:null};
  if(grants.error)throw new Error("Driver assignments are unavailable.");
  return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.heading}><div><h1>Submission queue <span className={styles.badge}>Driver</span></h1><p>Your locally saved progress reports and proof.</p></div></header><DeviceSubmissionQueue accessIds={(grants.data??[]).map(grant=>grant.id)} />{grants.data?.length===500&&<p className={styles.notice}>Device queue visibility is limited to 500 assigned access records. The reporting workspace retains its full local recovery tools.</p>}</main></WorkspaceShell>;
}
