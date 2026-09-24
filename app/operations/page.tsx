import type { Metadata } from "next";
import { OperationsPortal } from "./OperationsPortal";
import { requireStaffMembership } from "../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../lib/profile/server";

export const metadata: Metadata = {
  title: "Operations Portal",
  description: "Private Dynamic Solvents operations workspace.",
  robots: { index: false, follow: false },
};

export default async function OperationsPage() {
  const identity = await requireStaffMembership();
  const workspaceIdentity = await getWorkspaceIdentity("staff");
  if (!workspaceIdentity) throw new Error("Staff workspace identity unavailable");
  return <OperationsPortal
    email={identity.email}
    role={identity.membership.role}
    identity={workspaceIdentity}
  />;
}
