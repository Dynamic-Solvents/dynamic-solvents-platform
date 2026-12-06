"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { ArrowClockwise, ArrowRight } from "@phosphor-icons/react";
import queueStyles from "../operations-queue.module.css";
import { JOB_STATUSES, nextJobAction } from "../../../lib/operations/job-list-query";
import { STATUS_LABELS } from "../job-status";
import { SHIPMENT_FILTER_KEYS } from "./filters";

type Member = { id: string; display_name: string };
export type ShipmentJob = {
  id: string; job_number: string; client_name: string; customer_reference?: string | null; service_type: string; direction: string;
  status: string; primary_owner_membership_id: string; updated_at?: string; operations_movements?: { status: string }[];
};
export type ShipmentsResult = { jobs?: ShipmentJob[]; members?: Member[]; page?: number; pageSize?: number; total?: number; error?: string };

const SORTS = [
  { value: "updated", label: "Latest update" },
  { value: "created", label: "Newest first" },
  { value: "job", label: "Job number" },
  { value: "client", label: "Client name" },
] as const;
/** Quiet reveal stagger stops growing after this many rows, so long lists never wait on their tail. */
const STAGGER_CAP = 8;

function cleanFilters(filters: Record<string, string>) {
  const params = new URLSearchParams();
  for (const key of SHIPMENT_FILTER_KEYS) if (filters[key]) params.set(key, filters[key]);
  return params;
}

function listHref(filters: Record<string, string>, page: number) {
  const params = cleanFilters(filters);
  params.set("page", String(page));
  return `/operations/shipments?${params}`;
}

const updatedLabel = (at?: string) => at
  ? new Date(at).toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg", dateStyle: "medium", timeStyle: "short" })
  : null;

/**
 * Every shipment in the organisation, newest update first. Search, filter and sort live in the URL
 * (a plain GET form), so a filtered list can be bookmarked and the record's Back link returns here.
 */
export function ShipmentsList({ initialFilters, initialResult }: { initialFilters: Record<string, string>; initialResult?: ShipmentsResult }) {
  const query = useMemo(() => cleanFilters(initialFilters).toString(), [initialFilters]);
  const filters = useMemo(() => Object.fromEntries(new URLSearchParams(query)), [query]);
  const [refreshToken, setRefreshToken] = useState(0);
  const requestKey = `${query}#${refreshToken}`;
  const [result, setResult] = useState<(ShipmentsResult & { key: string }) | null>(initialResult ? { ...initialResult, key: requestKey } : null);
  const current = result?.key === requestKey ? result : null;
  const loading = current === null;
  const jobs = current?.jobs ?? [];
  const members = current?.members ?? [];
  const total = current?.total ?? 0;
  const page = current?.page ?? Number(filters.page ?? 1);
  const pageSize = current?.pageSize ?? Number(filters.pageSize ?? 25);
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const filtered = Boolean(filters.q || filters.status || filters.owner);
  const returnTo = encodeURIComponent(`/operations/shipments${query ? `?${query}` : ""}`);

  useEffect(() => {
    if (initialResult && refreshToken === 0) return;
    const controller = new AbortController();
    const params = new URLSearchParams(query);
    params.set("view", "all");
    void fetch(`/api/operations/jobs?${params}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => ({ response, body: await response.json().catch(() => ({})) as ShipmentsResult }))
      .then(({ response, body }) => {
        if (controller.signal.aborted) return;
        setResult(response.ok ? { ...body, error: "", key: requestKey } : { key: requestKey, error: body.error ?? "Shipments are unavailable. Retry shortly." });
      })
      .catch(() => { if (!controller.signal.aborted) setResult({ key: requestKey, error: "Shipments are unavailable. Check your connection and retry." }); });
    return () => controller.abort();
  }, [query, requestKey, refreshToken, initialResult]);

  const ownerName = (id: string) => members.find(member => member.id === id)?.display_name ?? "Unassigned";

  return <main className={queueStyles.content}>
    <header className={queueStyles.heading}>
      <div><p className={queueStyles.kicker}>Operations</p><h1>Shipments</h1><p className={queueStyles.subtitle}>Every shipment on record, open and closed.</p></div>
    </header>

    <section aria-labelledby="shipments-title" className={queueStyles.queue}>
      <div className={queueStyles.queueHeading}>
        <div><p className={queueStyles.kicker}>All records</p><h2 id="shipments-title">Shipment list</h2></div>
        <button type="button" className={queueStyles.refresh} onClick={() => setRefreshToken(value => value + 1)} disabled={loading}>
          <ArrowClockwise aria-hidden="true" /> {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <form className={queueStyles.filters} action="/operations/shipments" method="get" aria-label="Search and filter shipments">
        <label>Search shipments<input type="search" name="q" defaultValue={filters.q ?? ""} maxLength={80} placeholder="Job, client, booking or reference" /></label>
        <label>Status<select name="status" defaultValue={filters.status ?? ""}><option value="">Any status</option>{JOB_STATUSES.map(status => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select></label>
        <label>Sort by<select name="sort" defaultValue={filters.sort ?? "updated"}>{SORTS.map(sort => <option key={sort.value} value={sort.value}>{sort.label}</option>)}</select></label>
        {filters.owner && <input type="hidden" name="owner" value={filters.owner} />}
        <button type="submit" className={queueStyles.filterButton}>Apply</button>
      </form>

      {loading ? <p className={queueStyles.state} role="status" aria-live="polite">Loading shipments…</p> : current.error ?
        <div className={queueStyles.errorState} role="alert"><p>{current.error}</p><button type="button" onClick={() => setRefreshToken(value => value + 1)}>Retry loading shipments</button></div> : jobs.length === 0 ?
          <div className={queueStyles.emptyState}>
            <strong>{filtered ? "No shipments match this search" : "No shipments recorded yet"}</strong>
            <p>{filtered ? <>Try another job number, client, booking or reference, or <Link href="/operations/shipments">clear the filters</Link>.</> : "Shipments appear here once a job is created from the Work queue."}</p>
          </div> :
          <>
            <p className={queueStyles.resultCount} aria-live="polite">{total.toLocaleString()} {total === 1 ? "shipment" : "shipments"}</p>
            <div className={queueStyles.tableWrap}>
              <table className={queueStyles.table} data-shipments-list="">
                <thead><tr><th scope="col">Job</th><th scope="col">Status</th><th scope="col">Primary owner</th><th scope="col">Next action</th><th scope="col"><span className={queueStyles.visuallyHidden}>Open record</span></th></tr></thead>
                <tbody>{jobs.map((job, index) => {
                  const updated = updatedLabel(job.updated_at);
                  return <tr key={job.id} data-reveal="quiet" style={{ "--reveal-i": Math.min(index, STAGGER_CAP) } as CSSProperties}>
                    <td data-label="Job"><div className={queueStyles.jobLink}><strong>{job.job_number}</strong><span>{job.client_name}</span><small>{job.service_type.replaceAll("_", " ")} · {job.direction.replaceAll("_", " ")}{job.customer_reference ? ` · Ref ${job.customer_reference}` : ""}</small>{updated && <small>Updated {updated} SAST</small>}</div></td>
                    <td data-label="Status"><span className={queueStyles.status} data-status={job.status}>{STATUS_LABELS[job.status] ?? job.status.replaceAll("_", " ")}</span></td>
                    <td data-label="Primary owner">{ownerName(job.primary_owner_membership_id)}</td>
                    <td data-label="Next action">{nextJobAction(job)}</td>
                    <td data-label="Open record"><Link className={queueStyles.openLink} href={`/operations/jobs/${job.id}?returnTo=${returnTo}`} aria-label={`Open record ${job.job_number}`}>Open record <ArrowRight aria-hidden="true" /></Link></td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
            <nav className={queueStyles.pagination} aria-label="Shipment pages">
              <div className={queueStyles.pageControls}>
                <Link href={listHref(filters, Math.max(1, page - 1))} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined}>Previous</Link>
                <span aria-current="page">{page}</span>
                <Link href={listHref(filters, Math.min(lastPage, page + 1))} aria-disabled={page >= lastPage} tabIndex={page >= lastPage ? -1 : undefined}>Next</Link>
              </div>
              <span className={queueStyles.pageSummary}>Page {page} of {lastPage}</span>
            </nav>
          </>}
    </section>
  </main>;
}
