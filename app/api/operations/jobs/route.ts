import { NextResponse } from "next/server";
import { DomainError } from "../../../../lib/operations/errors";
import { parseCreateJobInput, parseJobCommand } from "../../../../lib/operations/job-input";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";
import { OPERATIONS_JOB_SELECT, OPEN_JOB_STATUSES, JobListQueryError, parseJobListQuery } from "../../../../lib/operations/job-list-query";

const SAFE_ERROR = "The job could not be saved. Check the information and try again.";

function unsafeRequest(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin !== new URL(request.url).origin;
}

async function actor() {
  return getStaffMembership();
}

export async function GET(request: Request) {
  const identity = await actor();
  if (!identity) return NextResponse.json({ error: "Staff access is required." }, { status: 403 });
  let filters;
  try { filters = parseJobListQuery(new URL(request.url).searchParams); }
  catch (error) {
    return NextResponse.json({ error: error instanceof JobListQueryError ? error.message : "Invalid job filters." }, { status: 400 });
  }
  const admin = createSupabaseAdminClient();
  let jobsQuery = admin.from("operations_jobs").select(OPERATIONS_JOB_SELECT, { count: "exact" })
    .eq("organization_id", identity.membership.organization_id).order("updated_at", { ascending: false });
  if (filters.view === "open") jobsQuery = jobsQuery.in("status", [...OPEN_JOB_STATUSES]);
  if (filters.status) jobsQuery = jobsQuery.eq("status", filters.status);
  if (filters.owner) jobsQuery = jobsQuery.eq("primary_owner_membership_id", filters.owner);
  if (filters.search) jobsQuery = jobsQuery.or(`job_number.ilike.%${filters.search}%,client_name.ilike.%${filters.search}%`);
  const offset = (filters.page - 1) * filters.pageSize;
  const [{ data: jobs, error, count }, { data: members, error: memberError }] = await Promise.all([
    jobsQuery.range(offset, offset + filters.pageSize - 1),
    admin.from("organization_memberships").select("id,display_name,role").eq("organization_id", identity.membership.organization_id).eq("is_active", true).order("display_name"),
  ]);
  if (error || memberError) return NextResponse.json({ error: "Operations data is temporarily unavailable." }, { status: 503 });
  const total = count ?? 0;
  return NextResponse.json({ jobs: jobs ?? [], members: members ?? [], page: filters.page, pageSize: filters.pageSize, total,
    hasMore: offset + (jobs?.length ?? 0) < total });
}

export async function POST(request: Request) {
  if (unsafeRequest(request)) return NextResponse.json({ error: SAFE_ERROR }, { status: 403 });
  const identity = await actor();
  if (!identity) return NextResponse.json({ error: "Staff access is required." }, { status: 403 });
  const body = await readLimitedJson(request, 32_768);
  if (!body.ok) return NextResponse.json({ error: SAFE_ERROR }, { status: body.reason === "too_large" ? 413 : 400 });
  try {
    const input = parseCreateJobInput(body.value);
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("create_operations_job", { actor_membership_id: identity.membership.id, job_input: input });
    if (error) throw error;
    return NextResponse.json({ job: data }, { status: 201 });
  } catch (error) {
    const status = error instanceof DomainError ? 400 : 409;
    return NextResponse.json({ error: error instanceof DomainError ? error.message : SAFE_ERROR }, { status });
  }
}

export async function PATCH(request: Request) {
  if (unsafeRequest(request)) return NextResponse.json({ error: SAFE_ERROR }, { status: 403 });
  const identity = await actor();
  if (!identity) return NextResponse.json({ error: "Staff access is required." }, { status: 403 });
  const body = await readLimitedJson(request, 32_768);
  if (!body.ok) return NextResponse.json({ error: SAFE_ERROR }, { status: body.reason === "too_large" ? 413 : 400 });
  try {
    const command = parseJobCommand(body.value);
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin.rpc("command_operations_job", {
      actor_membership_id: identity.membership.id, job_id: command.jobId,
      expected_version: command.expectedVersion, command_name: command.action,
      evidence_reference: command.evidenceReference ?? null,
    });
    if (error) throw error;
    return NextResponse.json({ job: data });
  } catch (error) {
    const status = error instanceof DomainError ? 400 : 409;
    return NextResponse.json({ error: error instanceof DomainError ? error.message : "The record changed or the command is not allowed. Reload and try again." }, { status });
  }
}
