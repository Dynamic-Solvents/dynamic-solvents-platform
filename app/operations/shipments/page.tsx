import type { Metadata } from "next";
import { requireStaffMembership } from "../../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import { ShipmentsList } from "./ShipmentsList";
import { SHIPMENT_FILTER_KEYS } from "./filters";

export const metadata: Metadata = {
  title: "Shipments",
  description: "Every Dynamic Solvents shipment record.",
  robots: { index: false, follow: false },
};

export default async function ShipmentsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireStaffMembership();
  const identity = await getWorkspaceIdentity("staff");
  if (!identity) throw new Error("Staff workspace identity unavailable");
  const params = await searchParams;
  const initialFilters = Object.fromEntries(Object.entries(params).flatMap(([key, value]) =>
    typeof value === "string" && (SHIPMENT_FILTER_KEYS as readonly string[]).includes(key) ? [[key, value]] : []));
  return <WorkspaceShell identity={identity}><ShipmentsList initialFilters={initialFilters} /></WorkspaceShell>;
}
