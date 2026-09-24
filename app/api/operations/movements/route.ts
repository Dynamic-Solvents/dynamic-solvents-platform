import { NextResponse } from "next/server";
import { DomainError } from "../../../../lib/operations/errors";
import { parseAddMovement, parseMovementAction } from "../../../../lib/operations/movement-input";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { getStaffMembership } from "../../../../lib/supabase/auth";
import { readLimitedJson } from "../../../../lib/enquiries/read-limited-json";

function safe(request: Request) {
  return request.headers.get("origin") === new URL(request.url).origin;
}
function failure(error: unknown) {
  return NextResponse.json({ error: error instanceof DomainError ? error.message : "The movement changed or its prerequisites are incomplete. Reload and try again." },
    { status: error instanceof DomainError ? 400 : 409 });
}
export async function POST(request: Request) {
  if (!safe(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const body = await readLimitedJson(request, 16_384);
  if (!body.ok) return NextResponse.json({ error: "Invalid movement request." }, { status: body.reason === "too_large" ? 413 : 400 });
  try {
    const input = parseAddMovement(body.value);
    const { data, error } = await createSupabaseAdminClient().rpc("add_operations_movement", {
      p_actor: actor.membership.id, p_job: input.jobId, p_expected_version: input.expectedVersion,
      p_input: { stops: input.stops, handlingRequirements: input.handlingRequirements, containerReference: input.containerReference,
        serviceType: input.serviceType, direction: input.direction },
    });
    if (error) throw error;
    return NextResponse.json({ movement: data }, { status: 201 });
  } catch (error) { return failure(error); }
}
export async function PATCH(request: Request) {
  if (!safe(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const body = await readLimitedJson(request, 16_384);
  if (!body.ok) return NextResponse.json({ error: "Invalid movement request." }, { status: body.reason === "too_large" ? 413 : 400 });
  try {
    const input = parseMovementAction(body.value);
    const admin = createSupabaseAdminClient();
    if (input.action === "readiness") {
      const { data, error } = await admin.rpc("record_operations_readiness", { p_actor: actor.membership.id,
        p_movement: input.movementId, p_code: input.code, p_document: input.documentId, p_note: input.note });
      if (error) throw error;
      return NextResponse.json({ id: data });
    }
    if (input.action === "stop_arrive" || input.action === "stop_complete") {
      const { data, error } = await admin.rpc("command_operations_stop", { p_actor: actor.membership.id,
        p_movement: input.movementId, p_stop: input.stopId,
        p_expected_movement_version: input.expectedMovementVersion, p_expected_job_version: input.expectedJobVersion,
        p_command: input.action === "stop_arrive" ? "arrive" : "complete",
        p_report: input.reportId, p_exception_reason: input.exceptionReason });
      if (error) throw error;
      return NextResponse.json({ stop: data });
    }
    const { data, error } = await admin.rpc("command_operations_movement", { p_actor: actor.membership.id,
      p_movement: input.movementId, p_expected_movement_version: input.expectedMovementVersion,
      p_expected_job_version: input.expectedJobVersion, p_command: input.action });
    if (error) throw error;
    return NextResponse.json({ movement: data });
  } catch (error) { return failure(error); }
}
