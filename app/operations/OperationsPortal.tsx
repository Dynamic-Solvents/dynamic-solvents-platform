"use client";

import Link from "next/link";
import { ArrowClockwise, Plus } from "@phosphor-icons/react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./operations.module.css";
import queueStyles from "./operations-queue.module.css";
import { WorkspaceShell } from "../workspace/WorkspaceShell";
import { useSubmission } from "../../lib/operations/use-submission";
import type { WorkspaceIdentity } from "../../lib/profile/server";
import { JOB_STATUSES, nextJobAction } from "../../lib/operations/job-list-query";

type Props = { identity: WorkspaceIdentity; initialFilters: Record<string, string> };
type Member = { id: string; display_name: string; role: string };
type Stop = { id: string; sequence_number: number; stop_type: string; name: string; address_text: string; progress_status: string; progress_report_id: string | null; exception_reason: string | null };
type Movement = { id: string; sequence_number: number; status: string; version: number; service_type?: string; direction?: string; operations_stops: Stop[] };
type Job = { id: string; job_number: string; client_name: string; service_type: string; direction: string; status: string; primary_owner_membership_id: string; backup_owner_membership_id: string; operations_movements: Movement[] };
type JobsResult = { jobs?: Job[]; members?: Member[]; page?: number; pageSize?: number; total?: number; error?: string };

const FILTER_KEYS = ["view", "status", "owner", "q", "page", "pageSize"] as const;
const STATUS_LABELS: Record<string, string> = {
  draft: "Draft", accepted: "Accepted", planned: "Planned", ready: "Ready", dispatched: "Dispatched",
  partially_completed: "Partially completed", completed: "Completed", closed: "Closed", cancelled: "Cancelled",
};

function filterQuery(filters: Record<string, string>) {
  const params = new URLSearchParams();
  for (const key of FILTER_KEYS) if (filters[key]) params.set(key, filters[key]);
  return params.toString();
}

function pageHref(filters: Record<string, string>, page: number) {
  const params = new URLSearchParams(filterQuery(filters));
  params.set("page", String(page));
  return `/operations?${params.toString()}`;
}

export function OperationsPortal({ identity, initialFilters }: Props) {
  const router = useRouter();
  const [result, setResult] = useState<{ key: string; jobs: Job[]; members: Member[]; total: number; page: number; pageSize: number; error: string } | null>(null);
  const [refreshToken, setRefreshToken] = useState(0);
  const [showCreate, setShowCreate] = useState(false);
  const query = useMemo(() => filterQuery(initialFilters), [initialFilters]);
  const filters = useMemo(() => Object.fromEntries(new URLSearchParams(query)), [query]);
  const requestKey = `${query}#${refreshToken}`;
  const visibleResult = result?.key === requestKey ? result : null;
  const jobs = visibleResult?.jobs ?? [];
  const members = visibleResult?.members ?? [];
  const total = visibleResult?.total ?? 0;
  const page = visibleResult?.page ?? Number(filters.page ?? 1);
  const pageSize = visibleResult?.pageSize ?? Number(filters.pageSize ?? 25);
  const loading = !visibleResult;
  const error = visibleResult?.error ?? "";

  useEffect(() => {
    let active = true;
    void fetch(`/api/operations/jobs${query ? `?${query}` : ""}`, { cache: "no-store" })
      .then(async (response) => ({ response, body: await response.json().catch(() => ({})) as JobsResult }))
      .then(({ response, body }) => {
        if (!active) return;
        if (!response.ok) setResult({ key: requestKey, jobs: [], members: [], total: 0, page: 1, pageSize: 25, error: body.error ?? "Operations data is unavailable. Retry shortly." });
        else setResult({ key: requestKey, jobs: body.jobs ?? [], members: body.members ?? [], total: body.total ?? 0, page: body.page ?? 1, pageSize: body.pageSize ?? 25, error: "" });
      })
      .catch(() => { if (active) setResult({ key: requestKey, jobs: [], members: [], total: 0, page: 1, pageSize: 25, error: "Operations data is unavailable. Retry shortly." }); });
    return () => { active = false; };
  }, [query, requestKey]);

  const ownerName = (id: string) => members.find((member) => member.id === id)?.display_name ?? "Unassigned";
  const lastPage = Math.max(1, Math.ceil(total / pageSize));

  return <WorkspaceShell identity={identity}><main className={queueStyles.content}>
    <header className={queueStyles.heading}>
      <div><p className={queueStyles.kicker}>Operational control</p><h1>Work</h1></div>
      <button type="button" className={queueStyles.primaryButton} onClick={() => setShowCreate((value) => !value)} aria-expanded={showCreate}>
        <Plus aria-hidden="true" /> {showCreate ? "Close form" : "New job"}
      </button>
    </header>

    <div hidden={!showCreate}><CreateJobForm members={members} onCreated={id => { setShowCreate(false); router.push(`/operations/jobs/${id}?returnTo=${encodeURIComponent(`/operations${query ? `?${query}` : ""}`)}`); }} /></div>

    <section aria-labelledby="queue-title" className={queueStyles.queue}>
      <div className={queueStyles.queueHeading}>
        <div><p className={queueStyles.kicker}>Operational work</p><h2 id="queue-title">Operations queue</h2></div>
        <button type="button" className={queueStyles.refresh} onClick={() => setRefreshToken((value) => value + 1)} disabled={loading}>
          <ArrowClockwise aria-hidden="true" /> {loading ? "Refreshing…" : "Refresh"}
        </button>
      </div>

      <nav className={queueStyles.views} aria-label="Job views">
        <Link href={pageHref({ ...filters, view: "open" }, 1)} aria-current={(filters.view ?? "open") === "open" ? "page" : undefined}>Open work</Link>
        <Link href={pageHref({ ...filters, view: "all" }, 1)} aria-current={filters.view === "all" ? "page" : undefined}>All jobs</Link>
      </nav>

      <form className={queueStyles.filters} action="/operations" method="get" aria-label="Filter jobs">
        <input type="hidden" name="view" value={filters.view ?? "open"} />
        <label>Search jobs<input type="search" name="q" defaultValue={filters.q ?? ""} maxLength={80} placeholder="Job number or client" /></label>
        <label>Status<select name="status" defaultValue={filters.status ?? ""}><option value="">Any status</option>{JOB_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}</select></label>
        <label>Primary owner<select name="owner" defaultValue={filters.owner ?? ""}><option value="">Any owner</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}</select></label>
        <button type="submit" className={queueStyles.filterButton}>Apply filters</button>
      </form>

      {loading ? <p className={queueStyles.state} role="status" aria-live="polite">Loading jobs…</p> : error ?
        <div className={queueStyles.errorState} role="alert"><p>{error}</p><button type="button" onClick={() => setRefreshToken((value) => value + 1)}>Retry loading jobs</button></div> : jobs.length === 0 ?
          <div className={queueStyles.emptyState}><strong>{filters.q || filters.status || filters.owner ? "No jobs match these filters" : filters.view === "all" ? "No jobs recorded yet" : "No open jobs"}</strong><p>{filters.q || filters.status || filters.owner ? "Adjust the filters or search another job number or client." : "Create a job after receiving a confirmed client instruction."}</p></div> :
            <>
              <p className={queueStyles.resultCount} aria-live="polite">{total.toLocaleString()} {total === 1 ? "job" : "jobs"}</p>
              <div className={queueStyles.tableWrap}>
                <table className={queueStyles.table}>
                  <thead><tr><th scope="col">Job</th><th scope="col">Status</th><th scope="col">Primary owner</th><th scope="col">Next action</th><th scope="col"><span className={queueStyles.visuallyHidden}>Open record</span></th></tr></thead>
                  <tbody>{jobs.map((job) => <tr key={job.id}>
                    <td data-label="Job"><Link href={`/operations/jobs/${job.id}?returnTo=${encodeURIComponent(`/operations${query ? `?${query}` : ""}`)}`} className={queueStyles.jobLink}><strong>{job.job_number}</strong><span>{job.client_name}</span><small>{job.service_type.replaceAll("_", " ")} · {job.direction.replaceAll("_", " ")}</small></Link></td>
                    <td data-label="Status"><span className={queueStyles.status} data-status={job.status}>{STATUS_LABELS[job.status] ?? job.status.replaceAll("_", " ")}</span></td>
                    <td data-label="Primary owner">{ownerName(job.primary_owner_membership_id)}</td>
                    <td data-label="Next action">{nextJobAction(job)}</td>
                    <td data-label="Open job"><Link className={queueStyles.openLink} href={`/operations/jobs/${job.id}?returnTo=${encodeURIComponent(`/operations${query ? `?${query}` : ""}`)}`} aria-label={`Open ${job.job_number}`}>Open job</Link></td>
                  </tr>)}</tbody>
                </table>
              </div>
              <nav className={queueStyles.pagination} aria-label="Job pages">
                <div className={queueStyles.pageControls}>
                  <Link href={pageHref(filters, Math.max(1, page - 1))} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined}>Previous</Link>
                  <span aria-current="page">{page}</span>
                  <Link href={pageHref(filters, Math.min(lastPage, page + 1))} aria-disabled={page >= lastPage} tabIndex={page >= lastPage ? -1 : undefined}>Next</Link>
                </div>
                <span className={queueStyles.pageSummary}>Page {page} of {lastPage}</span>
              </nav>
            </>}
    </section>
  </main></WorkspaceShell>;
}

function CreateJobForm({ members, onCreated }: { members: Member[]; onCreated: (id: string) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const submission = useSubmission();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setError("");
    const form = new FormData(event.currentTarget);
    try {
      const attempt = submission.prepare({
        clientName: form.get("clientName"), customerReference: form.get("customerReference"), serviceType: form.get("serviceType"), direction: form.get("direction"),
        cargoSummary: form.get("cargoSummary"), containerReference: form.get("containerReference"), handlingRequirements: form.getAll("handlingRequirements"),
        primaryOwnerId: form.get("primaryOwnerId"), backupOwnerId: form.get("backupOwnerId"),
        stops: [{ type: "pickup", name: form.get("pickupName"), address: form.get("pickupAddress") }, { type: "delivery", name: form.get("deliveryName"), address: form.get("deliveryAddress") }],
      });
      const response = await fetch("/api/operations/jobs", { method: "POST", headers: { "content-type": "application/json", "Idempotency-Key": attempt.key }, body: attempt.body });
      const result = await response.json().catch(() => ({})) as { job?: { id?: string }; error?: string };
      if (!response.ok) { if (response.status === 400) submission.reset(); throw new Error(result.error ?? "The job could not be created. Your entries are still here; retry when ready."); }
      if (!result.job?.id) throw new Error("The result is not confirmed yet. Retry with the same details to check the saved job.");
      submission.reset();
      onCreated(result.job.id);
    } catch (cause) { setError(cause instanceof TypeError ? "The connection failed. Your entries are still here; retry when ready."
      : cause instanceof Error ? cause.message : "The job could not be created. Your entries are still here; retry when ready."); }
    finally { setPending(false); }
  }

  return <section className={styles.sectionBlock} aria-labelledby="create-job-title"><div className={styles.sectionTitle}><div><p className={styles.kicker}>Confirmed instruction</p><h2 id="create-job-title">Create job</h2></div></div>
    <form className={styles.jobForm} onSubmit={submit}>
      <label>Client name<input name="clientName" required maxLength={160} /></label><label>Customer reference<input name="customerReference" maxLength={160} /></label>
      <label>Service<select name="serviceType"><option value="containerised">Containerised</option><option value="bulk">Bulk</option><option value="reefer">Reefer</option><option value="general_road">General road</option></select></label>
      <label>Direction<select name="direction"><option value="import">Import</option><option value="export">Export</option><option value="domestic">Domestic</option><option value="cross_border">Cross-border</option></select></label>
      <label className={styles.wideField}>Cargo summary<textarea name="cargoSummary" required maxLength={500} /></label><label>Container reference (optional)<input name="containerReference" maxLength={32} /></label>
      <label>Primary owner<select name="primaryOwnerId" required defaultValue=""><option value="" disabled>Select owner</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}</select></label>
      <label>Backup owner<select name="backupOwnerId" required defaultValue=""><option value="" disabled>Select backup</option>{members.map((member) => <option key={member.id} value={member.id}>{member.display_name}</option>)}</select></label>
      <label>Pickup name<input name="pickupName" required maxLength={160} /></label><label>Pickup address<input name="pickupAddress" required maxLength={500} /></label>
      <label>Delivery name<input name="deliveryName" required maxLength={160} /></label><label>Delivery address<input name="deliveryAddress" required maxLength={500} /></label>
      <fieldset className={styles.wideField}><legend>Handling requirements</legend>{["reefer", "bonded", "non_bonded", "dangerous_goods"].map((value) => <label key={value}><input type="checkbox" name="handlingRequirements" value={value} /> {value.replaceAll("_", " ")}</label>)}</fieldset>
      <button className={styles.newButton} type="submit" disabled={pending}>{pending ? "Creating…" : "Create job"}</button>{error && <div role="alert"><p>{error}</p><button type="button" disabled={pending} onClick={() => { submission.reset(); setError("A new submission is ready. Check for the earlier job before creating another."); }}>Start a new submission</button></div>}
    </form>
  </section>;
}
