import { NextResponse } from "next/server";
import { DomainError } from "../../../../lib/operations/errors";
import { parseCreateJobInput, parseJobCommand } from "../../../../lib/operations/job-input";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";

const SAFE_ERROR = "The job could not be saved. Check the information and try again.";

function unsafeRequest(request: Request) {
  const origin = request.headers.get("origin");
  const length = Number(request.headers.get("content-length") ?? "0");
  return !origin || origin !== new URL(request.url).origin || length > 32_768;
}

async function actor() {
  return getStaffMembership();
}

export async function GET() {
  const identity = await actor();
  if (!identity) return NextResponse.json({ error: "Staff access is required." }, { status: 403 });
  const admin = createSupabaseAdminClient();
  const [{ data: jobs, error }, { data: members, error: memberError }] = await Promise.all([
    admin.from("operations_jobs").select("id,job_number,client_name,customer_reference,service_type,direction,status,cargo_summary,container_reference,handling_requirements,primary_owner_membership_id,backup_owner_membership_id,version,created_at,updated_at,operations_movements(id,sequence_number,status,version,handling_requirements,container_reference,operations_stops(id,sequence_number,stop_type,name,address_text))").eq("organization_id", identity.membership.organization_id).order("updated_at", { ascending: false }).limit(200),
    admin.from("organization_memberships").select("id,display_name,role").eq("organization_id", identity.membership.organization_id).eq("is_active", true).order("display_name"),
  ]);
  if (error || memberError) return NextResponse.json({ error: "Operations data is temporarily unavailable." }, { status: 503 });
  return NextResponse.json({ jobs: jobs ?? [], members: members ?? [] });
}

export async function POST(request: Request) {
  if (unsafeRequest(request)) return NextResponse.json({ error: SAFE_ERROR }, { status: 403 });
  const identity = await actor();
  if (!identity) return NextResponse.json({ error: "Staff access is required." }, { status: 403 });
  try {
    const input = parseCreateJobInput(await request.json());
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
  try {
    const command = parseJobCommand(await request.json());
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
