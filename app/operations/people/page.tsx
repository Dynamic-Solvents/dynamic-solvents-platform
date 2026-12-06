import { PeopleHub } from "./PeopleHub";
import { staffWorkspace } from "../../../lib/profile/staff-workspace";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import styles from "../../workspace/role-pages.module.css";
export const dynamic = "force-dynamic";
export default async function PeoplePage() {
  const { actor, identity } = await staffWorkspace("/operations/people", ["administrator"]);
  return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.heading}><div><h1>People &amp; organisations <span className={styles.badge}>Administrator</span></h1><p>Manage staff, drivers, client companies and approved partner contacts.</p></div></header><PeopleHub actorId={actor.membership.id} organizationId={actor.membership.organization_id} initialView="staff" /></main></WorkspaceShell>;
}
