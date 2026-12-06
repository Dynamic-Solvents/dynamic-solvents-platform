import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OperationsPortal } from "./OperationsPortal";
import { requireStaffMembership } from "../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../lib/profile/server";
import { SHIPMENT_FILTER_KEYS } from "./shipments/filters";

export const metadata: Metadata = {
  title: "Operations Portal",
  description: "Private Dynamic Solvents operations workspace.",
  robots: { index: false, follow: false },
};

export default async function OperationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  // The old "Shipments" link was /operations?view=all. Keep those bookmarks working, filters included.
  if (params.view === "all") {
    const kept = new URLSearchParams();
    for (const key of SHIPMENT_FILTER_KEYS) { const value = params[key]; if (typeof value === "string" && value) kept.set(key, value); }
    redirect(`/operations/shipments${kept.size ? `?${kept}` : ""}`);
  }
  await requireStaffMembership();
  const workspaceIdentity = await getWorkspaceIdentity("staff");
  if (!workspaceIdentity) throw new Error("Staff workspace identity unavailable");
  return <OperationsPortal identity={workspaceIdentity} />;
}
