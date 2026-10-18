import Link from "next/link";
import { staffWorkspace } from "../../../lib/profile/staff-workspace";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { StaffAccessPanel } from "../StaffAccessPanel";
import styles from "../../workspace/role-pages.module.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Access overview", robots: { index: false, follow: false } };
export default async function AccessOverview() {
  const { identity } = await staffWorkspace("/operations/overview", ["administrator"]);
  return <WorkspaceShell identity={identity}><main className={styles.page}>
    <header className={styles.heading}><div><h1>Access overview <span className={styles.badge}>Administrator</span></h1><p>Manage the people who can use your workspace.</p></div><Link href="#staff-access" className={styles.primary}>Invite staff</Link></header>
    <div className={styles.columns}><section className={styles.panel}><StaffAccessPanel /></section><aside className={styles.panel}><h2>Workspace access</h2><p>Administrators grant and revoke account access. Partners receive shipment-specific links.</p><ul className={styles.list}><li><Link href="/assignments/manage">Driver accounts</Link><small>Invite or revoke an internal driver.</small></li><li><Link href="/operations/tools#client-accounts">Client accounts</Link><small>Select the client company before inviting a user.</small></li><li><Link href="/operations/partners">Partner contacts</Link><small>Review partner organisations and operational contacts.</small></li></ul><p className={styles.notice}>Outsourcing proposals require Director approval.</p></aside></div>
  </main></WorkspaceShell>;
}
