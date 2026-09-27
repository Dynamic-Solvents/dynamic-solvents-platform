import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../../lib/supabase/auth";
import { validUuid } from "../../../../../lib/operations/client-portal";
import { OPERATIONS_JOB_SELECT } from "../../../../../lib/operations/job-list-query";

export async function GET(_request: Request, { params }: { params: Promise<{ jobId: string }> }) {
  const identity = await getStaffMembership();
  if (!identity) return NextResponse.json({ error: "Staff access is required." }, { status: 403 });
  const { jobId } = await params;
  if (!validUuid(jobId)) return NextResponse.json({ error: "Invalid job." }, { status: 400 });

  const admin = createSupabaseAdminClient();
  const { data: job, error } = await admin.from("operations_jobs").select(OPERATIONS_JOB_SELECT)
    .eq("organization_id", identity.membership.organization_id).eq("id", jobId).maybeSingle();
  if (error) return NextResponse.json({ error: "Job details are temporarily unavailable." }, { status: 503 });
  if (!job) return NextResponse.json({ error: "Job not found." }, { status: 404 });

  const movementIds = (job.operations_movements ?? []).map((movement: { id: string }) => movement.id);
  const [{ data: members, error: memberError }, readiness] = await Promise.all([
    admin.from("organization_memberships").select("id,display_name,role").eq("organization_id", identity.membership.organization_id).eq("is_active", true).order("display_name"),
    movementIds.length ? admin.from("operations_readiness_facts").select("id,movement_id,code,source_document_id,source_fact_id,review_note,verified_at,revoked_at").eq("organization_id", identity.membership.organization_id).in("movement_id", movementIds).is("revoked_at", null).order("verified_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
  ]);
  if (memberError || readiness.error) return NextResponse.json({ error: "Job review details are temporarily unavailable." }, { status: 503 });
  return NextResponse.json({ job, members: members ?? [], readinessFacts: readiness.data ?? [] });
}
