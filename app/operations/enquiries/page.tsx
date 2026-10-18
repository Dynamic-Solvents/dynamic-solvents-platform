import type { Metadata } from "next";
import { requireStaffMembership } from "../../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { EnquiryQueue } from "./EnquiryQueue";

export const metadata: Metadata = { title: "Enquiries | Operations", robots: { index: false, follow: false } };

export default async function EnquiriesPage() {
  await requireStaffMembership();
  const workspaceIdentity = await getWorkspaceIdentity("staff");
  if (!workspaceIdentity) throw new Error("Staff workspace identity unavailable");
  return <WorkspaceShell identity={workspaceIdentity}><EnquiryQueue canTriageEnquiries={workspaceIdentity.capabilities.canTriageEnquiries} canReviewBookings={workspaceIdentity.role!=="director"} /></WorkspaceShell>;
}
