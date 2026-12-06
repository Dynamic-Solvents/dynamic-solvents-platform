import { NextResponse } from "next/server";
import { DomainError } from "../../../../lib/operations/errors";
import { parseCreateJobInput, parseJobCommand } from "../../../../lib/operations/job-input";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";
import { OPERATIONS_JOB_SELECT, OPEN_JOB_STATUSES, JobListQueryError, parseJobListQuery, type JobSort } from "../../../../lib/operations/job-list-query";
import { handleSubmission, submissionKey } from "../../../../lib/operations/submissions";

const SORT_ORDER = {
  updated: ["updated_at", false], created: ["created_at", false], job: ["job_number", true], client: ["client_name", true],
} as const satisfies Record<JobSort, readonly [string, boolean]>;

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
  const organizationId = identity.membership.organization_id;
  const [sortColumn, ascending] = SORT_ORDER[filters.sort];
  let jobsQuery = admin.from("operations_jobs").select(OPERATIONS_JOB_SELECT, { count: "exact" })
    .eq("organization_id", organizationId).order(sortColumn, { ascending });
  if (sortColumn !== "updated_at") jobsQuery = jobsQuery.order("updated_at", { ascending: false });
  if (filters.view === "open") jobsQuery = jobsQuery.in("status", [...OPEN_JOB_STATUSES]);
  if (filters.status) jobsQuery = jobsQuery.eq("status", filters.status);
  if (filters.owner) jobsQuery = jobsQuery.eq("primary_owner_membership_id", filters.owner);
  if (filters.search) {
    // The parser only admits letters, numbers, spaces and ' & . / - so the value cannot add filter syntax.
    const term = `%${filters.search}%`;
    const { data: bookings, error: bookingError } = await admin.from("operations_source_refs").select("job_id")
      .eq("organization_id", organizationId).ilike("booking_reference", term).limit(200);
    if (bookingError) return NextResponse.json({ error: "Operations data is temporarily unavailable." }, { status: 503 });
    const bookingJobs = [...new Set((bookings ?? []).map(row => row.job_id).filter((id): id is string => typeof id === "string"))];
    jobsQuery = jobsQuery.or([
      `job_number.ilike.${term}`, `client_name.ilike.${term}`, `customer_reference.ilike.${term}`, `container_reference.ilike.${term}`,
      ...(bookingJobs.length ? [`id.in.(${bookingJobs.join(",")})`] : []),
    ].join(","));
  }
  const offset = (filters.page - 1) * filters.pageSize;
  const [{ data: jobs, error, count }, { data: members, error: memberError }] = await Promise.all([
    jobsQuery.range(offset, offset + filters.pageSize - 1),
    admin.from("organization_memberships").select("id,display_name,role").eq("organization_id", organizationId).eq("is_active", true).order("display_name"),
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
  return handleSubmission(request, {
    maxBytes: 32_768, parse: parseCreateJobInput, resultKey: "job", failureMessage: SAFE_ERROR,
    execute: (input, key) => createSupabaseAdminClient().rpc("submit_operations_job", {
      p_actor: identity.membership.id, p_submission_id: key, p_input: input,
    }),
  });
}

export async function PATCH(request: Request) {
  if (unsafeRequest(request)) return NextResponse.json({ error: SAFE_ERROR }, { status: 403 });
  const identity = await actor();
  if (!identity) return NextResponse.json({ error: "Staff access is required." }, { status: 403 });
  const key=submissionKey(request);
  if(!key)return NextResponse.json({error:"A submission identifier is required."},{status:400});
  const body = await readLimitedJson(request, 32_768);
  if (!body.ok) return NextResponse.json({ error: SAFE_ERROR }, { status: body.reason === "too_large" ? 413 : 400 });
  try {
    const command = parseJobCommand(body.value);
    const admin = createSupabaseAdminClient();
    const {data,error}=await admin.rpc("submit_workspace_command",{
      p_actor:identity.membership.id,p_submission_id:key,p_kind:"job",p_input:command,
    });
    if (error) throw error;
    return NextResponse.json(data);
  } catch (error) {
    const status = error instanceof DomainError ? 400 : 409;
    return NextResponse.json({ error: error instanceof DomainError ? error.message : "The record changed or the command is not allowed. Reload and try again." }, { status });
  }
}
