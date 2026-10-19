import Link from "next/link";
import { staffWorkspace } from "../../../lib/profile/staff-workspace";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { PeopleHub } from "../people/PeopleHub";
import { StaffAccessPanel } from "../StaffAccessPanel";
import styles from "../../workspace/role-pages.module.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Access overview", robots: { index: false, follow: false } };
export default async function AccessOverview() {
  const { actor, identity } = await staffWorkspace("/operations/overview", ["administrator"]);
  return <WorkspaceShell identity={identity}><main className={styles.page}>
    <header className={styles.heading}><div><h1>Access overview <span className={styles.badge}>Administrator</span></h1><p>Manage the people who can use your workspace.</p></div><Link href="#invite-user" className={styles.primary}>Invite user</Link></header>
    <PeopleHub actorId={actor.membership.id} organizationId={actor.membership.organization_id} overview />
    <section className={styles.panel} style={{ marginTop: 20 }}><details><summary>Manage existing staff roles and revocations</summary><StaffAccessPanel /></details></section>
  </main></WorkspaceShell>;
}
