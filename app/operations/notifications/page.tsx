import { requireStaffMembership } from "../../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { NotificationsPanel } from "./NotificationsPanel";
import styles from "../workspace-page.module.css";

export const metadata = { title: "Operational notifications", robots: { index: false, follow: false } };
export default async function NotificationsPage() {
  await requireStaffMembership();
  const identity = await getWorkspaceIdentity("staff");
  if (!identity) throw new Error("Staff workspace identity unavailable");
  return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.header}><p className={styles.eyebrow}>Operational tools</p><h1>Critical alerts</h1><p>Email acceptance is separate from staff acknowledgement. Continue phone escalation for urgent issues during the pilot.</p></header><NotificationsPanel canManageDutySchedule={identity.capabilities.canManageDutySchedule}/></main></WorkspaceShell>;
}
