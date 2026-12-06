import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { getClientScope } from "../../../lib/operations/client-portal";
import { CLIENT_PAGE_SIZES, parseClientListQuery, clientDocumentListQuery, clientListPages, clientListHref, type ClientSearchParams } from "../../../lib/operations/client-list-query";
import { ClientRetry } from "../ClientRetry";
import styles from "../../workspace/role-pages.module.css";
export const dynamic = "force-dynamic";
export const metadata = { title: "Shared documents", robots: { index: false, follow: false } };
export default async function DocumentsPage({ searchParams }: { searchParams: Promise<ClientSearchParams> }) {
  const scope = await getClientScope(); if (!scope) redirect("/login?next=/client");
  let query;
  try { query = parseClientListQuery(await searchParams); }
  catch (error) { return <main className={styles.page}><h1>Documents</h1><p role="alert">{error instanceof Error ? error.message : "Choose valid filters."}</p><Link className={styles.secondary} href="/client/documents">Reset document filters</Link></main>; }
  const admin = createSupabaseAdminClient();
  const shares = await clientDocumentListQuery(admin, scope, query);
  const total = shares.count ?? 0, pages = clientListPages(total, query);
  return <main className={styles.page}><header className={styles.heading}><div><h1>Documents <span className={styles.badge}>Client</span></h1><p>Documents shared by operations for your company’s shipments.</p></div></header>
    <section className={styles.panel}><form method="get" action="/client/documents" aria-label="Search company documents"><div className={styles.actions}>
      <label className={styles.field} style={{ flex: "1 1 240px" }}>Document name<input type="search" name="q" maxLength={80} defaultValue={query.search} /></label>
      <label className={styles.field}>Per page<select name="pageSize" defaultValue={query.pageSize}>{CLIENT_PAGE_SIZES.map(size => <option key={size} value={size}>{size}</option>)}</select></label>
      <button className={styles.primary} type="submit">Search documents</button>{query.search && <Link className={styles.secondary} href="/client/documents">Clear search</Link>}
    </div></form>
      {shares.error ? <div role="alert">Shared documents are temporarily unavailable.<ClientRetry /></div> : <>
        <ul className={styles.list}>{(shares.data ?? []).map(share => {
          const job = Array.isArray(share.operations_jobs) ? share.operations_jobs[0] : share.operations_jobs;
          return <li key={share.id}><a href={`/api/client/documents/${share.id}`}>{share.display_name}</a><small><Link href={`/client/jobs/${share.job_id}`}>{job?.job_number}</Link> · Shared {new Date(share.shared_at).toLocaleDateString("en-ZA", { timeZone: "Africa/Johannesburg" })}</small></li>;
        })}</ul>
        {!shares.data?.length && <p className={styles.empty}>{query.search ? "No documents match this search on this page." : total ? "There are no documents on this page. Return to an earlier page." : "No shared documents yet."}</p>}
        <nav className={styles.actions} aria-label="Document pages"><span role="status">{total} matching documents · Page {query.page} of {pages}</span>
          {query.page > 1 && <Link className={styles.secondary} href={clientListHref("/client/documents", query, Math.min(query.page - 1, pages))}>Previous</Link>}
          {query.page < pages && <Link className={styles.secondary} href={clientListHref("/client/documents", query, query.page + 1)}>Next</Link>}
          {query.page > pages && <Link className={styles.secondary} href={clientListHref("/client/documents", query, 1)}>First page</Link>}
        </nav>
      </>}
    </section>
  </main>;
}
