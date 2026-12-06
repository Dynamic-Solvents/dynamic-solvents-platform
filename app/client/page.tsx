import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "../../lib/supabase/admin";
import { getClientScope } from "../../lib/operations/client-portal";
import { getWorkspaceIdentity } from "../../lib/profile/server";
import { CLIENT_PAGE_SIZES, parseClientListQuery, clientListPages, clientListHref, clientShipmentListQuery, type ClientSearchParams } from "../../lib/operations/client-list-query";
import { ContactOperations } from "./ContactOperations";
import { ShipmentBoard } from "./ShipmentBoard";
import { ClientRetry } from "./ClientRetry";
import styles from "../workspace/role-pages.module.css";
export const metadata = { title: "Your shipments", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default async function ClientPage({ searchParams }: { searchParams: Promise<ClientSearchParams> }) {
  const scope = await getClientScope(); if (!scope) redirect("/login?next=/client");
  let query;
  try { query = parseClientListQuery(await searchParams); }
  catch (error) { return <main className={styles.page}><h1>Your shipments</h1><p role="alert">{error instanceof Error ? error.message : "Choose valid filters."}</p><Link className={styles.secondary} href="/client">Reset shipment filters</Link></main>; }
  const admin = createSupabaseAdminClient();
  const [jobs, identity] = await Promise.all([
    clientShipmentListQuery(admin, scope, query), getWorkspaceIdentity("client"),
  ]);
  const ids = (jobs.data ?? []).map(job => job.id);
  const updates = ids.length ? await admin.from("client_job_updates").select("id,job_id,label,occurred_at,confirmed_eta_at,created_at,progress_snapshot")
    .eq("operator_organization_id", scope.operatorId).eq("client_organization_id", scope.clientId).in("job_id", ids)
    .order("created_at", { ascending: false }).order("id", { ascending: false }).limit(500) : { data: [], error: null };
  const total = jobs.count ?? 0, pages = clientListPages(total, query);
  return <main className={styles.page}><header className={styles.heading}><div><h1>Your shipments <span className={styles.badge}>Client</span></h1><p><strong>{identity?.organization}</strong></p><p>Published updates for your company’s shipments.</p></div><Link className={styles.primary} href="/client/bookings#new-request">Request booking</Link></header>
    <form method="get" action="/client" className={styles.panel} style={{ marginBottom: 20 }} aria-label="Search company shipments"><div className={styles.actions}>
      <label className={styles.field} style={{ flex: "1 1 240px" }}>Shipment number or your reference<input type="search" name="q" maxLength={80} defaultValue={query.search} /></label>
      <label className={styles.field}>Show<select name="status" defaultValue={query.status??"all"}><option value="active">Active shipments</option><option value="all">All shipments</option></select></label>
      <label className={styles.field}>Per page<select name="pageSize" defaultValue={query.pageSize}>{CLIENT_PAGE_SIZES.map(size => <option key={size} value={size}>{size}</option>)}</select></label>
      <button className={styles.primary} type="submit">Search shipments</button>{query.search && <Link className={styles.secondary} href="/client">Clear search</Link>}
    </div></form>
    {jobs.error ? <div role="alert"><p>Shipments are temporarily unavailable.</p><ClientRetry /></div> : <>
      {jobs.data?.length ? <ShipmentBoard key={`${query.status}:${query.search}:${query.page}:${query.pageSize}`} shipments={jobs.data} updates={updates.data ?? []} updatesUnavailable={!!updates.error} /> : <p className={styles.empty}>{query.search ? "No shipments match this search on this page." : total ? "There are no shipments on this page. Return to an earlier page." : "Your published shipments will appear here once operations accepts and shares your work."}</p>}
      <nav className={styles.actions} aria-label="Shipment pages"><span role="status">{total} matching shipments · Page {query.page} of {pages}</span>
        {query.page > 1 && <Link className={styles.secondary} href={clientListHref("/client", query, Math.min(query.page - 1, pages))}>Previous</Link>}
        {query.page < pages && <Link className={styles.secondary} href={clientListHref("/client", query, query.page + 1)}>Next</Link>}
        {query.page > pages && <Link className={styles.secondary} href={clientListHref("/client", query, 1)}>First page</Link>}
      </nav>
    </>}
    <section className={styles.panel} style={{marginTop:20}}><ContactOperations/></section>
    {updates.data?.length === 500 && <p className={styles.notice}>Showing the latest 500 updates for this page. Open a shipment for its available timeline.</p>}
  </main>;
}
