import Link from "next/link";
import { redirect } from "next/navigation";
import { getStaffMembership } from "../../../lib/supabase/auth";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { canReadEnquiryInbox } from "../../../lib/enquiries/access";

export const dynamic = "force-dynamic";
export const metadata = { title: "Enquiry inbox", robots: { index: false, follow: false } };

export default async function EnquiryInboxPage() {
  const actor = await getStaffMembership();
  if (!actor || !canReadEnquiryInbox(actor.membership.role)) redirect("/operations");
  const { data, error } = await createSupabaseAdminClient().from("enquiries")
    .select("id,kind,name,email,company,phone,subject,message,details,created_at")
    .order("created_at", { ascending: false }).limit(100);

  return <main className="shell section-pad">
    <p><Link href="/operations">← Operations</Link></p>
    <h1>Enquiry inbox</h1>
    <p>Recent public contact and quote requests. This is a private staff workspace.</p>
    {error ? <p role="alert">Enquiries are unavailable. Please check the worker and database status.</p>
      : !data?.length ? <p>No enquiries have been received.</p>
      : <ol>{data.map(item => <li key={item.id} id={item.id}>
        <details><summary>{item.kind === "quote" ? "Quote request" : "Contact enquiry"} · {item.subject} · {new Date(item.created_at).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" })}</summary>
          <p><strong>From:</strong> {item.name} ({item.email})</p>
          {item.company && <p><strong>Company:</strong> {item.company}</p>}
          {item.phone && <p><strong>Phone:</strong> {item.phone}</p>}
          <p style={{ whiteSpace: "pre-wrap" }}>{item.message}</p>
          {item.kind === "quote" && <p><strong>Quote details:</strong> {JSON.stringify(item.details)}</p>}
        </details>
      </li>)}</ol>}
  </main>;
}
