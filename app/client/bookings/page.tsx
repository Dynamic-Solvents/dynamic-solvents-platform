import { redirect } from "next/navigation";
import Link from "next/link";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { getClientScope } from "../../../lib/operations/client-portal";
import { clientStatusLabel } from "../../../lib/operations/client-workflow";
import { CLIENT_PAGE_SIZES, parseClientListQuery, clientBookingListQuery, clientListPages, clientListHref, type ClientSearchParams } from "../../../lib/operations/client-list-query";
import { ClientRequestForm } from "../request-form";
import { BookingThreadDisclosure } from "./BookingThread";
import { ClientRetry } from "../ClientRetry";
import styles from "../../workspace/role-pages.module.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Booking requests", robots: { index: false, follow: false } };
export default async function BookingRequestsPage({ searchParams }: { searchParams: Promise<ClientSearchParams> }) {
  const scope = await getClientScope(); if (!scope) redirect("/login?next=/client");
  let query;
  try { query = parseClientListQuery(await searchParams); }
  catch (error) { return <main className={styles.page}><h1>Booking requests</h1><p role="alert">{error instanceof Error ? error.message : "Choose valid filters."}</p><Link className={styles.secondary} href="/client/bookings">Reset booking filters</Link></main>; }
  const admin = createSupabaseAdminClient();
  const requests = await clientBookingListQuery(admin, scope, query);
  const ids = (requests.data ?? []).flatMap(request => request.status === "accepted" && request.job_id ? [request.job_id] : []);
  const jobs = ids.length ? await admin.from("operations_jobs").select("id").eq("organization_id", scope.operatorId)
    .eq("client_organization_id", scope.clientId).neq("status", "draft").in("id", ids) : { data: [], error: null };
  const visible = new Set((jobs.data ?? []).map(job => job.id));
  const total = requests.count ?? 0, pages = clientListPages(total, query);
  return <main className={styles.page}><header className={styles.heading}><div><h1>Booking requests <span className={styles.badge}>Client</span></h1><p>Send a request for the operations team to review.</p></div><Link href="#new-request" className={styles.primary}>Request booking</Link></header>
    <div className={styles.columns}><section className={styles.panel}><h2>Your company’s requests</h2>
      <form method="get" action="/client/bookings" aria-label="Search company booking history"><label className={styles.field}>Booking reference<input type="search" name="q" maxLength={80} defaultValue={query.search} /></label>
        <label className={styles.field}>Per page<select name="pageSize" defaultValue={query.pageSize}>{CLIENT_PAGE_SIZES.map(size => <option key={size} value={size}>{size}</option>)}</select></label>
        <div className={styles.actions}><button className={styles.primary} type="submit">Search requests</button>{query.search && <Link className={styles.secondary} href="/client/bookings">Clear search</Link>}</div>
      </form>
      {requests.error ? <div role="alert">Requests are temporarily unavailable.<ClientRetry /></div> : <>
        {jobs.error && <p role="alert">Shipment links are temporarily unavailable. Your booking history is still shown.<ClientRetry /></p>}
        <ul className={styles.list}>{(requests.data ?? []).map(request => <li key={request.id}><strong>{request.reference}</strong>{request.client_message&&<p>{request.client_message}</p>} <span className={styles.status}>{request.information_requested?"Information requested":clientStatusLabel(request.status)}</span><small>{new Date(request.created_at).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg" })}</small>{request.job_id && visible.has(request.job_id) && <Link href={`/client/jobs/${request.job_id}`}>Open accepted shipment</Link>}<BookingThreadDisclosure bookingId={request.id} workspace="client" informationRequested={request.information_requested}/></li>)}</ul>
        {!requests.data?.length && <p className={styles.empty}>{query.search ? "No requests match this search on this page." : total ? "There are no requests on this page. Return to an earlier page." : "No booking requests yet."}</p>}
        <nav className={styles.actions} aria-label="Booking request pages"><span role="status">{total} matching requests · Page {query.page} of {pages}</span>
          {query.page > 1 && <Link className={styles.secondary} href={clientListHref("/client/bookings", query, Math.min(query.page - 1, pages))}>Previous</Link>}
          {query.page < pages && <Link className={styles.secondary} href={clientListHref("/client/bookings", query, query.page + 1)}>Next</Link>}
          {query.page > pages && <Link className={styles.secondary} href={clientListHref("/client/bookings", query, 1)}>First page</Link>}
        </nav>
      </>}
    </section><section className={styles.panel} id="new-request"><ClientRequestForm key={scope.userId + ":" + scope.clientId} userId={scope.userId} clientId={scope.clientId} /></section></div>
  </main>;
}
