import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { requireStaffMembership } from "../../../lib/supabase/auth";
import { notificationKind,notificationScope } from "../../../lib/profile/notification-scope";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { NotificationInbox } from "../NotificationInbox";
import styles from "../notifications.module.css";
export const dynamic="force-dynamic";
export const metadata={title:"Notifications",robots:{index:false,follow:false}};
export default async function Page({params}:{params:Promise<{workspace:string}>}) {
 const kind=notificationKind((await params).workspace);if(!kind)notFound();
 if(kind==="staff")await requireStaffMembership("/notifications/staff");
 const scope=await notificationScope(kind);if(!scope)redirect(`/login?next=/notifications/${kind}`);
 const identity=await getWorkspaceIdentity(kind);if(!identity)redirect("/login/continue");
 return <WorkspaceShell identity={identity}><main className={styles.page}><header className={styles.heading}><h1>Notifications</h1><p>Updates for your {kind==="client"?"company’s shipments and booking requests":kind==="driver"?"assigned movements":"operational work and appointments"}.</p>{kind==="staff"&&<p className={styles.context}>Reading an update does not acknowledge a critical alert or approve work. <Link href="/operations/notifications">Open critical alerts</Link></p>}</header><NotificationInbox key={kind} workspace={kind}/></main></WorkspaceShell>;
}
