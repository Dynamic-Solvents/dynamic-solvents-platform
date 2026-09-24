import type { Metadata } from "next";
import { requireStaffMembership } from "../../../lib/supabase/auth";
import { EnquiryQueue } from "./EnquiryQueue";

export const metadata: Metadata = { title: "Enquiries | Operations", robots: { index: false, follow: false } };

export default async function EnquiriesPage() {
  const identity = await requireStaffMembership();
  return <EnquiryQueue role={identity.membership.role} />;
}
