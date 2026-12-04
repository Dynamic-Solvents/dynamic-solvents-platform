import { isPortalAdminRole } from "../../../lib/supabase/admin-access";
import Link from "next/link";
import { requireStaffMembership } from "../../../lib/supabase/auth";
import { NotificationsPanel } from "./NotificationsPanel";

export const metadata = { title: "Operational notifications", robots: { index: false, follow: false } };
export default async function NotificationsPage() {
  const actor = await requireStaffMembership();
  return <main className="source-workspace shell section-pad"><p><Link href="/operations">← Operations</Link></p><h1>Critical alerts</h1><p>Email acceptance is separate from staff acknowledgement. Continue phone escalation for urgent issues during the pilot.</p><NotificationsPanel isAdmin={isPortalAdminRole(actor.membership.role)}/></main>;
}
