import { staffWorkspace } from "../../../lib/profile/staff-workspace";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { OutsourcingPanel } from "../outsourcing/OutsourcingPanel";
import { profileRoleLabel } from "../../../lib/profile/validation";
import styles from "../../workspace/role-pages.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Partners",robots:{index:false,follow:false}};
export default async function Page() {
 const {identity}=await staffWorkspace("/operations/partners",["administrator","director","coordinator"]);
 return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.heading}><div><h1>Partners <span className={styles.badge}>{profileRoleLabel(identity.role)}</span></h1><p>Approved organisations and contacts for outsourced movements.</p></div></header><OutsourcingPanel role={identity.role} mode="partners"/></main></WorkspaceShell>;
}
