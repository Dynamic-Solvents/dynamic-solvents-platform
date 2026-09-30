import type { Metadata } from "next";
import { OperationsPortal } from "./OperationsPortal";
import { requireStaffMembership } from "../../lib/supabase/auth";

export const metadata: Metadata = {
  title: "Operations Portal",
  description: "Private Dynamic Solvents operations workspace.",
  robots: { index: false, follow: false },
};

export default async function OperationsPage() {
  const identity = await requireStaffMembership();
  return <OperationsPortal
    displayName={identity.membership.display_name}
    email={identity.email}
    role={identity.membership.role}
  />;
}
