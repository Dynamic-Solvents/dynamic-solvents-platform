import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { AssignmentList } from "./AssignmentList";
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
    .eq("user_id", user.id).eq("is_active", true).in("role", ["driver", "subcontractor"]).limit(1);
  if (memberships.error || !memberships.data?.length) redirect("/login/continue");
  const identity = await getWorkspaceIdentity("driver");
  if (!identity) redirect("/login/continue");
  const result = await admin.rpc("list_external_assignments", { p_user: user.id });
  if (result.error) throw new Error("Assignments are temporarily unavailable.");
  return <WorkspaceShell identity={identity}><main className={styles.page}>
    <header className={styles.header}><p className={styles.eyebrow}>Driver workspace</p><h1>Assigned movements</h1><p>Select a current movement to report progress and upload proof.</p></header>
    <section className={styles.card}><AssignmentList assignments={Array.isArray(result.data) ? result.data : []} /></section>
  </main></WorkspaceShell>;
}
