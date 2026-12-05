import { NextResponse } from "next/server";
import { DomainError } from "../../../../lib/operations/errors";
import { parseAddMovement, parseMovementAction } from "../../../../lib/operations/movement-input";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";
import { canApproveDispatch, dispatchDenial } from "../../../../lib/operations/dispatch";
import { getStaffMembership } from "../../../../lib/supabase/auth";

function safe(request: Request) {
  return request.headers.get("origin") === new URL(request.url).origin && Number(request.headers.get("content-length") ?? 0) <= 16384;
}
function failure(error: unknown) {
  return NextResponse.json({ error: error instanceof DomainError ? error.message : "The movement changed or its prerequisites are incomplete. Reload and try again." },
    { status: error instanceof DomainError ? 400 : 409 });
}
export async function POST(request: Request) {
  if (!safe(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  try {
    const input = parseAddMovement(await request.json());
    const { data, error } = await createSupabaseAdminClient().rpc("add_operations_movement", {
      p_actor: actor.membership.id, p_job: input.jobId, p_expected_version: input.expectedVersion,
      p_input: { stops: input.stops, handlingRequirements: input.handlingRequirements, containerReference: input.containerReference },
    });
    if (error) throw error;
    return NextResponse.json({ movement: data }, { status: 201 });
  } catch (error) { return failure(error); }
}
export async function PATCH(request: Request) {
  if (!safe(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  try {
    const input = parseMovementAction(await request.json());
    const admin = createSupabaseAdminClient();
    if (input.action === "readiness") {
      const { data, error } = await admin.rpc("record_operations_readiness", { p_actor: actor.membership.id,
        p_movement: input.movementId, p_code: input.code, p_document: input.documentId, p_note: input.note });
      if (error) throw error;
      return NextResponse.json({ id: data });
    }
    if (input.action === "dispatch" || input.action === "mark_ready") {
      const role = actor.membership.role;
      const assurance = role === "admin" ? await (await createSupabaseServerClient()).auth.mfa.getAuthenticatorAssuranceLevel() : null;
      const level = assurance?.error ? null : assurance?.data?.currentLevel;
      if (input.action === "mark_ready" && !canApproveDispatch(role, level))
        return NextResponse.json({ error: dispatchDenial("forbidden").message }, { status: 403 });
      if (input.action === "dispatch") {
        const result = await admin.rpc("dispatch_movement", { p_actor: actor.membership.id, p_movement: input.movementId,
          p_expected_movement_version: input.expectedMovementVersion, p_expected_job_version: input.expectedJobVersion, p_mfa: level === "aal2" });
        if (result.error) throw result.error;
        if (result.data?.accepted !== true) {
          const denial = dispatchDenial(result.data?.code);
          return NextResponse.json({ error: denial.message }, { status: denial.status });
        }
        return NextResponse.json({ movement: result.data.movement });
      }
    }
    const { data, error } = await admin.rpc("command_operations_movement", { p_actor: actor.membership.id,
      p_movement: input.movementId, p_expected_movement_version: input.expectedMovementVersion,
      p_expected_job_version: input.expectedJobVersion, p_command: input.action });
    if (error) throw error;
    return NextResponse.json({ movement: data });
  } catch (error) { return failure(error); }
}
