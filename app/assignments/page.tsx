import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { AssignmentList,type AssignmentTask } from "./AssignmentList";
import { getWorkspaceIdentity } from "../../lib/profile/server";
import { WorkspaceShell } from "../workspace/WorkspaceShell";
import styles from "./assignments.module.css";

export const metadata = { title: "My assigned movements", robots: { index: false, follow: false } };

export default async function AssignmentsPage() {
  const session = await createSupabaseServerClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) redirect("/login");
  const admin = createSupabaseAdminClient();
  const memberships = await admin.from("organization_memberships").select("id")
    .eq("user_id", user.id).eq("is_active", true).eq("role", "driver").limit(1);
  if (memberships.error || !memberships.data?.length) redirect("/login/continue");
  const identity = await getWorkspaceIdentity("driver");
  if (!identity) redirect("/login/continue");
  const result = await admin.rpc("list_external_assignments", { p_user: user.id });
  if (result.error) throw new Error("Assignments are temporarily unavailable.");
  const first=Array.isArray(result.data)?result.data[0]:null;
  const initial=first?await admin.rpc("read_external_task",{p_user:user.id,p_access:first.id}):{data:null,error:null};
  return <WorkspaceShell identity={identity}><main className={styles.page}>
    <header className={styles.header}><p className={styles.eyebrow}>Driver workspace</p><h1>My assignments</h1><p>Your assigned work and next stop.</p></header>
    <section className={styles.card}><AssignmentList assignments={Array.isArray(result.data) ? result.data : []} initialTask={!initial.error&&initial.data?initial.data as AssignmentTask:undefined} /></section>
  </main></WorkspaceShell>;
}
