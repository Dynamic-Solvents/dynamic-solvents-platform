import { requireStaffMembership } from "../../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { SourcesPanel } from "./SourcesPanel";
import styles from "../workspace-page.module.css";

export const metadata = { title: "Source reports", robots: { index: false, follow: false } };
export default async function SourcesPage() {
  await requireStaffMembership();
  const identity = await getWorkspaceIdentity("staff");
  if (!identity) throw new Error("Staff workspace identity unavailable");
  return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.header}><p className={styles.eyebrow}>Operational tools</p><h1>Source reports</h1><p>Review imported reports and link verified records to jobs. Raw terminal markers do not change job readiness.</p></header><SourcesPanel/></main></WorkspaceShell>;
}
