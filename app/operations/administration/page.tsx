import Link from "next/link";
import { staffWorkspace } from "../../../lib/profile/staff-workspace";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import styles from "../../workspace/role-pages.module.css";
export const dynamic = "force-dynamic";
export default async function AdministrationPage() {
  const { identity } = await staffWorkspace("/operations/administration", ["administrator"]);
  return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.heading}><div><h1>Administration <span className={styles.badge}>Administrator</span></h1><p>Workspace controls, source records and operational support.</p></div></header><section className={styles.panel}><ul className={styles.list}><li><Link href="/operations/overview">User access</Link></li><li><Link href="/operations/tools">Execution, documents &amp; client publishing</Link></li><li><Link href="/operations/sources">Sources &amp; evidence</Link></li><li><Link href="/operations/notifications">Alerts &amp; duty schedule</Link></li><li><Link href="/operations/enquiries/triage">Enquiry routing</Link></li><li><Link href="/operations/careers">Careers</Link></li><li><Link href="/operations/outsourcing">Outsourcing proposals</Link></li></ul></section></main></WorkspaceShell>;
}
