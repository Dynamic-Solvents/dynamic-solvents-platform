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
  const [{ data: members, error: memberError }, readiness, links, review] = await Promise.all([
    admin.from("organization_memberships").select("id,display_name,role").eq("organization_id", identity.membership.organization_id).eq("is_active", true).order("display_name"),
    movementIds.length ? admin.from("operations_readiness_facts").select("id,movement_id,code,source_document_id,source_fact_id,review_note,verified_at,revoked_at").eq("organization_id", identity.membership.organization_id).in("movement_id", movementIds).is("revoked_at", null).order("verified_at", { ascending: false }) : Promise.resolve({ data: [], error: null }),
    admin.from("operations_job_documents").select("document_id").eq("organization_id", identity.membership.organization_id).eq("job_id", jobId).limit(100),
    admin.rpc("get_operations_readiness_review", { p_actor: identity.membership.id, p_job: jobId }),
  ]);
  if (memberError || readiness.error || links.error || review.error) return NextResponse.json({ error: "Job review details are temporarily unavailable." }, { status: 503 });
  const ids = (links.data ?? []).map(link => link.document_id);
  const documents = ids.length ? await admin.from("source_documents").select("id,original_filename,status,scan_status")
    .eq("organization_id", identity.membership.organization_id).in("id", ids) : { data: [], error: null };
  if (documents.error) return NextResponse.json({ error: "Job documents are temporarily unavailable." }, { status: 503 });
  const evidence = new Map((Array.isArray(review.data) ? review.data : []).map((item: { id: string; evidence_current: boolean }) => [item.id, item.evidence_current]));
  const readinessFacts = (readiness.data ?? []).map(fact => ({ ...fact, evidence_current: evidence.get(fact.id) === true }));
  return NextResponse.json({ job, members: members ?? [], readinessFacts, documents: documents.data ?? [] }, { headers: { "Cache-Control": "private, no-store" } });
}
