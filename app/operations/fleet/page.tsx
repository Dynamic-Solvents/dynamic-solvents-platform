import Link from "next/link";
import { requireStaffMembership } from "../../../lib/supabase/auth";
import { FleetPanel } from "./FleetPanel";

export const metadata = { title: "Fleet visibility", robots: { index: false, follow: false } };
export default async function FleetPage() {
  await requireStaffMembership();
  return <main className="source-workspace shell section-pad"><p><Link href="/operations">← Operations</Link></p><h1>Fleet visibility</h1><p>Tracker positions are internal observations, not proof of driver identity or delivery.</p><FleetPanel/></main>;
}
