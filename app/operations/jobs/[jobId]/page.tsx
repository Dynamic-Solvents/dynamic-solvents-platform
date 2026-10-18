import { notFound } from "next/navigation";
import { validUuid } from "../../../../lib/operations/client-portal";
import { requireStaffMembership } from "../../../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../../../lib/profile/server";
import { WorkspaceShell } from "../../../workspace/WorkspaceShell";
import { JobDetail } from "../../JobDetail";

export const dynamic = "force-dynamic";
export const metadata = { title: "Job details", robots: { index: false, follow: false } };

export default async function OperationsJobPage({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  if (!validUuid(jobId)) notFound();
  await requireStaffMembership(`/operations/jobs/${jobId}`);
  const workspaceIdentity = await getWorkspaceIdentity("staff");
  if (!workspaceIdentity) notFound();
  return <WorkspaceShell identity={workspaceIdentity}><JobDetail jobId={jobId} canPrepare={workspaceIdentity.role!=="director"} /></WorkspaceShell>;
}
