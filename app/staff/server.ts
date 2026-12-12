import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { getStaffMembership } from "../../lib/supabase/auth";
import { createSupabaseServerClient } from "../../lib/supabase/server";
import { canOpenStaffWorkspace, CLOCK_LABELS, deadlineState, rankWork, STAGE_LABELS,
  type StaffScreen, type StaffWorkspaceItem } from "../../lib/operations/staff-workspace";

export const staffWorkspaceIdentity = cache(async () => {
  if (process.env.STAFF_WORKSPACE_ENABLED !== "1") notFound();
  const identity = await getStaffMembership();
  if (!identity) redirect("/login?next=/staff/today");
  const client = await createSupabaseServerClient();
  const { role } = identity.membership;
  const privilege = role === "admin" || role === "director";
  const assurance = privilege ? await client.auth.mfa.getAuthenticatorAssuranceLevel() : null;
  if (assurance?.error) redirect("/login?next=/staff/today");
  const level = assurance?.data?.currentLevel ?? "aal1";
  if (!canOpenStaffWorkspace(role, level)) {
    if (privilege) redirect("/login/mfa");
    notFound();
  }
  return { client, identity, level };
});

type Ownership = {
  owner_id: string | null; owner: string | null; backup_id: string | null; backup: string | null;
};
type Clock = Ownership & { id: string; job_number: string; job_id: string; kind: string; due_at: string | null; escalation_level: number | null };
type Alert = Ownership & { id: string; job_number: string; job_id: string; due_at: string | null; escalation_level: number; severity: string };
type Intake = Ownership & { id: string; job_number: string | null; job_id: string | null; status: string; scan_status: string; created_at: string; source: string };
type Job = Ownership & { id: string; job_number: string; status: string; updated_at: string; escalation_level: number | null; movement_count: number; version: number };

const pickOwnership = (row: Ownership) =>
  ({ owner: row.owner, backup: row.backup, ownerId: row.owner_id, backupId: row.backup_id });
const human = (state: string) => state.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

export async function loadStaffWorkspace(screen: StaffScreen, page: number) {
  const { client, identity } = await staffWorkspaceIdentity();
  const orgId = identity.membership.organization_id;
  const now = Date.now();
  const owner = "owner_id,owner,backup_id,backup";
  const pageSize = 100, start = (page-1)*pageSize, end = start+pageSize;
  const [clocks, alerts, intake, jobs] = await Promise.all([
    screen === "today" || screen === "deadlines"
      ? client.from("wp4_staff_clocks").select(`id,job_number,job_id,kind,due_at,escalation_level,${owner}`)
        .eq("organization_id",orgId).order("escalation_level",{ascending:false,nullsFirst:false})
        .order("due_at",{ascending:true,nullsFirst:false}).order("id").range(start,end).returns<Clock[]>()
      : null,
    screen === "today"
      ? client.from("wp4_staff_alerts").select(`id,job_number,job_id,due_at,severity,escalation_level,${owner}`)
        .eq("organization_id",orgId).order("escalation_level",{ascending:false})
        .order("due_at",{ascending:true,nullsFirst:false}).order("id").range(start,end).returns<Alert[]>()
      : null,
    screen === "today" || screen === "intake"
      ? client.from("wp4_staff_intake").select(`id,job_number,job_id,status,scan_status,created_at,source,${owner}`)
        .eq("organization_id",orgId).order("created_at").order("id").range(start,end).returns<Intake[]>()
      : null,
    screen === "jobs"
      ? client.from("wp4_staff_jobs").select(`id,job_number,status,updated_at,escalation_level,movement_count,version,${owner}`)
        .eq("organization_id",orgId).not("status","in","(closed,cancelled)").order("escalation_level",{ascending:false,nullsFirst:false})
        .order("updated_at",{ascending:false}).order("id").range(start,end).returns<Job[]>()
      : null,
  ]);
  if ([clocks,alerts,intake,jobs].some(result => result?.error)) return { unavailable:true as const };
  const items: StaffWorkspaceItem[] = [];
  for (const d of (clocks?.data ?? []).slice(0,pageSize)) {
    const state = deadlineState(d.due_at,now);
    const title = CLOCK_LABELS[d.kind] ?? "Operational deadline";
    items.push({ id:`deadline:${d.id}`, recordId:d.id, kind:"deadline",
      lane:screen === "today" ? "Port deadlines" : title, title, reference:d.job_number,
      ...pickOwnership(d), dueAt:d.due_at,timelineAt:d.due_at, escalation:d.escalation_level ?? 0,
      tone:state.tone,state:state.label,jobId:d.job_id });
  }
  for (const a of (alerts?.data ?? []).slice(0,pageSize)) {
    items.push({ id:`alert:${a.id}`, recordId:a.id, kind:"alert", lane:"Open alerts", title:"Acknowledge alert",
      reference:a.job_number,...pickOwnership(a),dueAt:a.due_at,timelineAt:a.due_at,escalation:a.escalation_level,
      tone:a.severity === "critical" ? "critical" : "high",state:`Escalation level ${a.escalation_level}`,jobId:a.job_id });
  }
  for (const d of (intake?.data ?? []).slice(0,pageSize)) {
    const clean = d.scan_status === "clean", blocked = d.scan_status !== "quarantined" && !clean;
    const state = d.status === "rejected" ? "Rejected" : blocked ? "Scan blocked" : clean ? "Needs review" : "Scanning";
    items.push({ id:`intake:${d.id}`, recordId:d.id, kind:"intake", lane:screen === "today" ? "Intake & review" : state,
      title:`Document ${d.id.slice(0,8).toUpperCase()}`, reference:d.job_number ?? "No linked job",
      ...pickOwnership(d),dueAt:null,timelineAt:d.created_at,escalation:0,tone:blocked ? "critical" : clean ? "high" : "expected",
      state,jobId:d.job_id,canVerify:clean && d.status === "needs_review" && d.source === "upload" });
  }
  for (const j of (jobs?.data ?? []).slice(0,pageSize)) {
    const stage = STAGE_LABELS[j.status] ?? human(j.status);
    items.push({ id:`job:${j.id}`, recordId:j.id, kind:"job", lane:stage, title:j.job_number,
      reference:`${j.movement_count} movement${j.movement_count === 1 ? "" : "s"}`, ...pickOwnership(j),
      dueAt:null,timelineAt:j.updated_at,escalation:j.escalation_level ?? 0,tone:(j.escalation_level ?? 0)>0 ? "high" : "ready",
      state:stage,jobId:j.id,version:j.version,jobStage:j.status });
  }
  return { unavailable:false as const, items: rankWork(items,now), now,
    more:[clocks,alerts,intake,jobs].some(r => (r?.data?.length ?? 0)>pageSize) && page<10_000,
    staffId:identity.membership.id, role:identity.membership.role };
}
