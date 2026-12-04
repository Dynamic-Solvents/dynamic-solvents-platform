import { isPortalAdminRole } from "../../../lib/supabase/admin-access";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";
import { requireStaffMembership } from "../../../lib/supabase/auth";

export const metadata = { title: "Director overview | Dynamic Solvents", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
function reportTime() { return Date.now(); }

export default async function DirectorPage() {
  const actor = await requireStaffMembership();
  if (!isPortalAdminRole(actor.membership.role)) redirect("/operations");
  const admin = createSupabaseAdminClient(); const org = actor.membership.organization_id;
  const [jobs, movements, access, reports, absences, fleet] = await Promise.all([
    admin.from("operations_jobs").select("id,job_number,status").eq("organization_id", org).limit(1000),
    admin.from("operations_movements").select("id,job_id,status,vehicle_reference").eq("organization_id", org).limit(2000),
    admin.from("movement_access").select("id,movement_id,assignee_type,revoked_at,expires_at").eq("organization_id", org).limit(2000),
    admin.from("driver_reports").select("access_id,kind,review_status,proof_path").eq("organization_id", org).limit(2000),
    admin.from("driver_absences").select("driver_membership_id,starts_at,ends_at,revoked_at").eq("organization_id", org).limit(500),
    admin.from("fleet_vehicles").select("id,reference").eq("organization_id", org).eq("active", true).limit(500),
  ]);
  const error = [jobs,movements,access,reports,absences,fleet].some((result) => result.error);
  const now = reportTime();
  const open = (jobs.data ?? []).filter((job) => !["closed","cancelled"].includes(job.status));
  const active = (movements.data ?? []).filter((movement) => ["ready","dispatched"].includes(movement.status));
  const current = (access.data ?? []).filter((grant) => !grant.revoked_at && Date.parse(grant.expires_at) > now);
  const verified = new Set((reports.data ?? []).filter((r) => r.kind === "completion" && r.review_status === "verified" && r.proof_path).map((r) => r.access_id));
  const gaps = (movements.data ?? []).filter((movement) => movement.status === "completed" &&
    !(access.data ?? []).some((grant) => grant.movement_id === movement.id && verified.has(grant.id)));
  const limited = (jobs.data?.length ?? 0) === 1000 || (movements.data?.length ?? 0) === 2000 || (reports.data?.length ?? 0) === 2000 || (fleet.data?.length ?? 0) === 500;
  const ref = (jobId: string) => jobs.data?.find((job) => job.id === jobId)?.job_number ?? "Job";
  return <main style={{ maxWidth: 1100, margin: "3rem auto", padding: "1.5rem", fontFamily: "sans-serif" }}>
    <Link href="/operations">← Operations</Link><h1>Director overview</h1>
    {error ? <p role="alert">Reporting data is unavailable.</p> : <>
      {limited && <p role="alert">The report reached its row limit. Counts may be incomplete.</p>}
      <section><h2>Open work · {open.length} of {jobs.data?.length ?? 0} loaded jobs</h2><ul>{open.map((job) => <li key={job.id}><Link href="/operations">{job.job_number}</Link> · {job.status}</li>)}</ul></section>
      <section><h2>Capacity</h2><p>{active.length} ready or dispatched movements; {new Set(active.map((m) => m.vehicle_reference).filter(Boolean)).size} vehicles assigned of {fleet.data?.length ?? 0} active registered vehicles.</p>
        <p>{new Set((absences.data ?? []).filter((a) => !a.revoked_at && Date.parse(a.starts_at) <= now && Date.parse(a.ends_at) > now).map((a) => a.driver_membership_id)).size} drivers currently absent. Physical vehicle availability has not been independently verified.</p></section>
      <section><h2>Subcontracting · {current.filter((g) => g.assignee_type === "subcontractor").length} active grants</h2><ul>{current.filter((g) => g.assignee_type === "subcontractor").map((g) => <li key={g.id}>Movement {g.movement_id}</li>)}</ul></section>
      <section><h2>Evidence gaps · {gaps.length} of {(movements.data ?? []).filter((m) => m.status === "completed").length} completed movements</h2><ul>{gaps.map((m) => <li key={m.id}><Link href="/operations">{ref(m.job_id)}</Link> · movement {m.id}</li>)}</ul></section>
      <section><h2>Overdue work and service timeliness</h2><p>Insufficient data: committed movement dates are not recorded. Denominator: 0 dated movements; {open.length} open jobs have no comparable commitment.</p></section>
      <section><h2>Estimated cost exposure</h2><p>Insufficient data: verified rates and time rules are unavailable. No monetary estimate is reported.</p></section>
    </>}
  </main>;
}
