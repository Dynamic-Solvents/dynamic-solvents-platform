import Link from "next/link";
import { staffWorkspace } from "../../../lib/profile/staff-workspace";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import styles from "../../workspace/role-pages.module.css";
export const dynamic = "force-dynamic";
export default async function PeoplePage() {
  const { identity } = await staffWorkspace("/operations/people", ["administrator"]);
  return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.heading}><div><h1>People &amp; organisations <span className={styles.badge}>Administrator</span></h1><p>Manage staff, drivers, client companies and approved partner contacts.</p></div></header><section className={styles.panel}><ul className={styles.list}><li><Link href="/operations/overview">Staff access and invitations</Link><small>Administrators, Directors and Coordinators.</small></li><li><Link href="/assignments/manage">Driver accounts</Link><small>Internal drivers and their active account access.</small></li><li><Link href="/operations/tools#client-accounts">Client organisations and invitations</Link><small>Company-wide access to published shipments and documents.</small></li><li><Link href="/operations/partners">Partner organisations and contacts</Link><small>Partners use secure task links without a platform account.</small></li></ul></section></main></WorkspaceShell>;
}
