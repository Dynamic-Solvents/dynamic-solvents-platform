import type { Metadata } from "next";
import { OperationsPortal } from "./OperationsPortal";
import { requireStaffMembership } from "../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../lib/profile/server";

export const metadata: Metadata = {
  title: "Operations Portal",
  description: "Private Dynamic Solvents operations workspace.",
  robots: { index: false, follow: false },
};

export default async function OperationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaffMembership();
  const workspaceIdentity = await getWorkspaceIdentity("staff");
  if (!workspaceIdentity) throw new Error("Staff workspace identity unavailable");
  const params = await searchParams;
  const initialFilters = Object.fromEntries(Object.entries(params).flatMap(([key, value]) =>
    typeof value === "string" && ["view", "status", "owner", "q", "page", "pageSize"].includes(key) ? [[key, value]] : []));
  return <OperationsPortal
    identity={workspaceIdentity}
    initialFilters={initialFilters}
  />;
}
