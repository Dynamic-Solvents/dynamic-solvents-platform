"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import styles from "./operations.module.css";
import queueStyles from "./operations-queue.module.css";
import { ExecutionPanel } from "./ExecutionPanel";
import { OperationsDocumentsPanel } from "./OperationsDocumentsPanel";
import { ClientOperationsPanel } from "./ClientOperationsPanel";
import { StaffAccessPanel } from "./StaffAccessPanel";
import type { WorkspaceCapabilities } from "../../lib/profile/capabilities";

type Member = { id: string; display_name: string; role: string };
type Stop = { id: string; sequence_number: number; stop_type?: string; name: string; progress_status?: string; progress_report_id?: string | null; exception_reason?: string | null };
type Movement = { id: string; sequence_number: number; status: string; version: number; service_type?: string; direction?: string; operations_stops: Stop[] };
type Job = { id: string; job_number: string; status: string; version: number; operations_movements: Movement[] };
type Result = { jobs?: Job[]; members?: Member[]; total?: number; error?: string };

const PAGE_SIZE = 50;

async function fetchJobOptions(search: string) {
  const query = new URLSearchParams({ view: "all", page: "1", pageSize: String(PAGE_SIZE) });
  if (search) query.set("q", search);
  const response = await fetch(`/api/operations/jobs?${query}`, { cache: "no-store" });
  const result = await response.json().catch(() => ({})) as Result;
  if (!response.ok) throw new Error(result.error ?? "Job options could not be loaded. Retry shortly.");
  return { jobs: result.jobs ?? [], members: result.members ?? [], total: result.total ?? 0 };
}

export function OperationsTools({ capabilities }: { capabilities: WorkspaceCapabilities }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [total, setTotal] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void fetchJobOptions(search).then(({ jobs: loadedJobs, members: loadedMembers, total: count }) => {
      if (active) { setJobs(loadedJobs); setMembers(loadedMembers); setTotal(count); setError(""); }
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : "Job options could not be loaded. Retry shortly.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt, search]);

  return <main className={queueStyles.toolsContent}>
    <header className={queueStyles.heading}><div><p className={queueStyles.kicker}>Operational control</p><h1>Operational tools</h1><p>Driver execution, source records and client access remain available here.</p></div><Link href="/operations" className={queueStyles.secondaryButton}>Back to job queue</Link></header>
    {loading ? <p className={queueStyles.state} role="status">Loading job options…</p> : error ? <div className={queueStyles.errorState} role="alert"><p>{error}</p><button type="button" onClick={() => { setLoading(true); setAttempt((value) => value + 1); }}>Retry loading tools</button></div> : <>
      <section className={styles.sectionBlock}><h2>Driver execution</h2><p>Assign and review movement work after confirming the job in its detail view.</p></section>
      <form className={queueStyles.filters} onSubmit={(event) => { event.preventDefault(); const next = searchInput.trim(); setLoading(true); if (next === search) setAttempt((value) => value + 1); else setSearch(next); }} aria-label="Find jobs for operational tools">
        <label>Find job number or client<input type="search" value={searchInput} onChange={(event) => setSearchInput(event.target.value)} maxLength={80} placeholder="Search the bounded job list" /></label>
        <button type="submit" className={queueStyles.filterButton} disabled={loading}>Find jobs</button>
        <p role="status">Showing {jobs.length} of {total} matching jobs (maximum {PAGE_SIZE}). Search to find a specific older record.</p>
      </form>
      <section id="driver-execution"><ExecutionPanel jobs={jobs} members={members} onChanged={async () => { setLoading(true); setAttempt((value) => value + 1); }} /></section>
      <OperationsDocumentsPanel jobs={jobs.map(({ id, job_number }) => ({ id, job_number }))} />
      <div id="client-accounts"><ClientOperationsPanel jobs={jobs} canManageClientAccounts={capabilities.canManageClientAccounts} canViewDirectorOverview={capabilities.canViewDirectorOverview} /></div>
      {capabilities.canManageStaffAccounts && <StaffAccessPanel />}
    </>}
  </main>;
}
