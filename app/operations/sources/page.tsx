import Link from "next/link";
import { requireStaffMembership } from "../../../lib/supabase/auth";
import { SourcesPanel } from "./SourcesPanel";

export const metadata = { title: "Source reports", robots: { index: false, follow: false } };
export default async function SourcesPage() {
  await requireStaffMembership();
  return <main className="source-workspace shell section-pad"><p><Link href="/operations">← Operations</Link></p><h1>Source reports</h1><p>Reports are scanned and checked before staff link rows to jobs. Raw terminal markers do not change job readiness.</p><SourcesPanel/></main>;
}
