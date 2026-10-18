import Link from "next/link";
import { partnerCommitments } from "../../../lib/operations/commitments";
import { formatMinorAmount } from "../../../lib/operations/money";
import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { requireStaffMembership } from "../../../lib/supabase/auth";
import { getWorkspaceIdentity } from "../../../lib/profile/server";
import { WorkspaceShell } from "../../workspace/WorkspaceShell";
import styles from "./director.module.css";

export const metadata = { title: "Director overview | Dynamic Solvents", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
function reportTime() { return Date.now(); }

export default async function DirectorPage() {
  const actor = await requireStaffMembership();
  if (!["administrator","director"].includes(actor.membership.role)) redirect("/operations");
  const identity = await getWorkspaceIdentity("staff");
  if (!identity) redirect("/login?error=unauthorised");
  const admin = createSupabaseAdminClient(); const org = actor.membership.organization_id;
  const [jobs, movements, access, reports, absences, fleet, offers] = await Promise.all([
    admin.from("operations_jobs").select("id,job_number,status").eq("organization_id", org).limit(1000),
    admin.from("operations_movements").select("id,job_id,status,vehicle_reference").eq("organization_id", org).limit(2000),
    admin.from("movement_access").select("id,movement_id,assignee_type,revoked_at,expires_at").eq("organization_id", org).limit(2000),
    admin.from("driver_reports").select("access_id,kind,review_status,proof_path").eq("organization_id", org).limit(2000),
    admin.from("driver_absences").select("driver_membership_id,starts_at,ends_at,revoked_at").eq("organization_id", org).limit(500),
    admin.from("fleet_vehicles").select("id,reference").eq("organization_id", org).eq("active", true).limit(500),
    admin.from("operations_outsourcing_offers").select("id,snapshot").eq("organization_id",org).eq("status","accepted").is("revoked_at",null).limit(2000),
  ]);
  const error = [jobs,movements,access,reports,absences,fleet,offers].some((result) => result.error);
  const commitments=partnerCommitments(offers.data??[]);
  const now = reportTime();
  const open = (jobs.data ?? []).filter((job) => !["closed","cancelled"].includes(job.status));
  const active = (movements.data ?? []).filter((movement) => ["ready","dispatched"].includes(movement.status));
  const current = (access.data ?? []).filter((grant) => !grant.revoked_at && Date.parse(grant.expires_at) > now);
  const verified = new Set((reports.data ?? []).filter((r) => r.kind === "completion" && r.review_status === "verified" && r.proof_path).map((r) => r.access_id));
  const gaps = (movements.data ?? []).filter((movement) => movement.status === "completed" &&
    !(access.data ?? []).some((grant) => grant.movement_id === movement.id && verified.has(grant.id)));
  const limited = (jobs.data?.length ?? 0) === 1000 || (movements.data?.length ?? 0) === 2000 || (reports.data?.length ?? 0) === 2000 || (fleet.data?.length ?? 0) === 500 || (access.data?.length??0)===2000 || (absences.data?.length??0)===500 || (offers.data?.length??0)===2000;
  const jobRecord = (jobId: string) => jobs.data?.find((job) => job.id === jobId);
  return <WorkspaceShell identity={identity}><main className={styles.page}>
    <header className={styles.header}><p className={styles.eyebrow}>Leadership</p><h1>Director overview</h1><p>Operational counts from records currently available to this organization.</p></header>
    {error ? <p role="alert">Reporting data is unavailable.</p> : <>
      {limited && <p className={styles.alert} role="status">A reporting query reached its row limit. Counts may be incomplete; use the Operations queue for record-level review.</p>}
      <div className={styles.grid} id="reports">
        <section className={styles.panel}><h2>Open work · {open.length} of {jobs.data?.length ?? 0} loaded jobs</h2><ul>{open.map((job) => <li key={job.id}><Link href={`/operations/jobs/${job.id}`}>{job.job_number}</Link> · {job.status.replaceAll("_", " ")}</li>)}</ul></section>
        <section className={styles.panel}><h2>Capacity</h2><p><span className={styles.count}>{active.length}</span> ready or dispatched movements; <span className={styles.count}>{new Set(active.map((m) => m.vehicle_reference).filter(Boolean)).size}</span> vehicles assigned of {fleet.data?.length ?? 0} active registered vehicles.</p>
          <p>{new Set((absences.data ?? []).filter((a) => !a.revoked_at && Date.parse(a.starts_at) <= now && Date.parse(a.ends_at) > now).map((a) => a.driver_membership_id)).size} drivers currently absent. Physical vehicle availability has not been independently verified.</p></section>
        <section className={styles.panel}><h2>Subcontracting · {current.filter((g) => g.assignee_type === "subcontractor").length} active grants</h2><ul>{current.filter((g) => g.assignee_type === "subcontractor").map((g) => <li key={g.id}>Active movement assignment</li>)}</ul></section>
        <section className={styles.panel}><h2>Evidence gaps · {gaps.length} of {(movements.data ?? []).filter((m) => m.status === "completed").length} completed movements</h2><ul>{gaps.map((movement) => { const job = jobRecord(movement.job_id); return <li key={movement.id}>{job ? <Link href={`/operations/jobs/${job.id}`}>{job.job_number} · review completion evidence</Link> : "Job details unavailable"}</li>; })}</ul>{gaps.length === 0 && <p>No evidence gaps in the loaded records.</p>}</section>
        <section className={styles.panel}><h2>Overdue work and service timeliness</h2><p>Committed movement dates are not recorded. No dated denominator is available; {open.length} loaded open jobs have no comparable commitment.</p></section>
        <section className={styles.panel}><h2>Accepted partner commitments</h2>{commitments.totals.length?<ul>{commitments.totals.map(total=><li key={total.currency}>{formatMinorAmount(total.amountMinor,total.currency)}</li>)}</ul>:<p>No accepted partner amounts in the loaded records.</p>}{commitments.invalid>0&&<p role="alert">{commitments.invalid} amount records could not be included. Review the underlying appointments.</p>}<p>Frozen accepted appointment amounts, grouped by currency. These are not paid invoices or client receivables. Variations, taxes and unrecorded charges are excluded.</p><Link href="/operations/outsourcing">Review appointments</Link></section>
      </div>
    </>}
  </main></WorkspaceShell>;
}
