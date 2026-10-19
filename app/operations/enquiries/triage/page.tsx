import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { WorkspaceShell } from "../../../workspace/WorkspaceShell";
import { getWorkspaceIdentity } from "../../../../lib/profile/server";
import { TriageSettings } from "./TriageSettings";

export const metadata = { title: "Enquiry triage settings", robots: { index: false, follow: false } };

export default async function TriageSettingsPage() {
  const actor = await getStaffMembership();
  if (!actor || !["administrator", "director"].includes(actor.membership.role)) redirect("/operations/enquiries");
  const identity=await getWorkspaceIdentity("staff");if(!identity)redirect("/login/continue");
  return <WorkspaceShell identity={identity}><main className="shell section-pad" style={{ maxWidth: 850 }}>
    <p><Link href="/operations/enquiries">← Enquiries</Link></p>
    <h1>Enquiry triage settings</h1>
    <p>Choose named primary and backup owners. Review the South African public holidays for the coverage period before enabling two working-hour reminders.</p>
    <TriageSettings />
  </main></WorkspaceShell>;
}
