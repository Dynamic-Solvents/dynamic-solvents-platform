import { isPortalAdminRole } from "../../../../lib/supabase/admin-access";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";

export async function GET() {
  const actor = await getStaffMembership();
  if (!actor || !isPortalAdminRole(actor.membership.role))
    return NextResponse.json({ error: "Director access required." }, { status: 403 });
  const admin = createSupabaseAdminClient();
  const org = actor.membership.organization_id;
  const [jobs, movements, access, reports, absences, fleet] = await Promise.all([
    admin.from("operations_jobs").select("id,job_number,status,updated_at,shipment_id").eq("organization_id", org).limit(1000),
    admin.from("operations_movements").select("id,job_id,status,vehicle_reference,assigned_driver_membership_id").eq("organization_id", org).limit(2000),
    admin.from("movement_access").select("id,movement_id,assignee_type,revoked_at,expires_at").eq("organization_id", org).limit(2000),
    admin.from("driver_reports").select("id,access_id,kind,review_status,proof_path").eq("organization_id", org).limit(2000),
    admin.from("driver_absences").select("id,driver_membership_id,starts_at,ends_at,revoked_at").eq("organization_id", org).limit(500),
    admin.from("fleet_vehicles").select("id,reference").eq("organization_id", org).eq("active", true).limit(500),
  ]);
  if ([jobs,movements,access,reports,absences,fleet].some((result) => result.error))
    return NextResponse.json({ error: "Director data unavailable." }, { status: 503 });
  const open = (jobs.data ?? []).filter((job) => !["closed","cancelled"].includes(job.status));
  const active = (movements.data ?? []).filter((movement) => ["ready","dispatched"].includes(movement.status));
  const currentAccess = (access.data ?? []).filter((grant) => !grant.revoked_at && Date.parse(grant.expires_at) > Date.now());
  const reportByAccess = new Map((reports.data ?? []).filter((report) => report.kind === "completion" && report.review_status === "verified" && report.proof_path).map((report) => [report.access_id, report]));
  const missingEvidence = (movements.data ?? []).filter((movement) => movement.status === "completed" &&
    !(access.data ?? []).some((grant) => grant.movement_id === movement.id && reportByAccess.has(grant.id)));
  const now = Date.now();
  return NextResponse.json({
    completeness: { jobsLoaded: jobs.data?.length ?? 0, jobsLimit: 1000, movementsLoaded: movements.data?.length ?? 0,
      movementsLimit: 2000, complete: (jobs.data?.length ?? 0) < 1000 && (movements.data?.length ?? 0) < 2000 &&
        (access.data?.length ?? 0) < 2000 && (reports.data?.length ?? 0) < 2000 },
    openJobs: open.map((job) => ({ id: job.id, reference: job.job_number, status: job.status })),
    capacity: { assignedMovements: active.length, distinctVehicles: new Set(active.map((m) => m.vehicle_reference).filter(Boolean)).size,
      absentDrivers: new Set((absences.data ?? []).filter((a) => !a.revoked_at && Date.parse(a.starts_at) <= now && Date.parse(a.ends_at) > now).map((a) => a.driver_membership_id)).size,
      totalFleet: fleet.data?.length ?? 0, fleetLimit: 500 },
    subcontracted: currentAccess.filter((grant) => grant.assignee_type === "subcontractor").map((grant) => ({ movementId: grant.movement_id })),
    missingEvidence: missingEvidence.map((movement) => ({ movementId: movement.id, jobId: movement.job_id })),
    overdue: { count: null, reason: "Committed movement dates are not recorded on current operational jobs." },
    timeliness: { percentage: null, denominator: 0, missingCommittedDates: open.length },
    costExposure: { amountMinor: null, reason: "Verified rates and time rules are unavailable." },
  }, { headers: { "Cache-Control": "private, no-store" } });
}
