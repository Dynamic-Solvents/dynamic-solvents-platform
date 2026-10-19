import { requireStaffMembership } from "../../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { PlanningPanel } from "../planning/PlanningPanel";
import { FleetPanel } from "./FleetPanel";
import styles from "../workspace-page.module.css";

export const metadata = { title: "Fleet visibility", robots: { index: false, follow: false } };
export default async function FleetPage() {
  await requireStaffMembership();
  const identity = await getWorkspaceIdentity("staff");
  if (!identity) throw new Error("Staff workspace identity unavailable");
  return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.header}><p className={styles.eyebrow}>Operational tools</p><h1>Fleet visibility</h1><p>Tracker positions are internal observations, not proof of driver identity or delivery.</p></header><FleetPanel canManageFleet={identity.capabilities.canManageFleet}/><PlanningPanel canEdit={identity.role!=="director"}/></main></WorkspaceShell>;
}
