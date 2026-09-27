import { redirect } from "next/navigation";
import { getExternalManager } from "../../../lib/external-access/server";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { ExternalAccessManager } from "./ExternalAccessManager";
import styles from "../../operations/workspace-page.module.css";

export const metadata = { title: "External accounts", robots: { index: false, follow: false } };

export default async function ExternalAccessPage() {
  const actor = await getExternalManager();
  if (!actor) redirect("/login/continue");
  const identity = await getWorkspaceIdentity("staff");
  if (!identity) redirect("/login/continue");
  return <WorkspaceShell identity={identity}><main className={styles.page}>
    <header className={styles.header}><p className={styles.eyebrow}>Access management</p><h1>External accounts</h1><p>Invite named people, then link their account to each movement assignment. Revoking an account removes access immediately.</p></header>
    <ExternalAccessManager />
  </main></WorkspaceShell>;
}
