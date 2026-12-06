import { redirect } from "next/navigation";
import { requireStaffMembership } from "../../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { OperationsTools } from "../OperationsTools";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";

export const dynamic = "force-dynamic";
export const metadata = { title: "Operational tools", robots: { index: false, follow: false } };

export default async function OperationsToolsPage() {
  await requireStaffMembership("/operations/tools");
  const workspaceIdentity = await getWorkspaceIdentity("staff");
  if (!workspaceIdentity) redirect("/login?error=unauthorised");
  return <WorkspaceShell identity={workspaceIdentity}><OperationsTools capabilities={workspaceIdentity.capabilities} /></WorkspaceShell>;
}
