import { redirect } from "next/navigation";
import { requireCareerAdmin } from "../../../lib/careers/server";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { CareersAdmin } from "./CareersAdmin";
import styles from "../workspace-page.module.css";

export const metadata = { title: "Careers administration", robots: { index: false, follow: false } };
export default async function CareersAdminPage() {
  if (!await requireCareerAdmin()) redirect("/operations");
  const identity = await getWorkspaceIdentity("staff");
  if (!identity) redirect("/login?error=unauthorised");
  return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.header}><p className={styles.eyebrow}>Administration</p><h1>Careers administration</h1><p>Publish vacancies and review private applications.</p></header><CareersAdmin/></main></WorkspaceShell>;
}
