import { NextResponse } from "next/server";
import { submissionKey } from "../../../../lib/operations/submissions";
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
  const key=submissionKey(request);
  if(!key)return NextResponse.json({error:"A submission identifier is required."},{status:400});
  try {
    const input = parseAddMovement(body.value);
    const { data, error } = await createSupabaseAdminClient().rpc("submit_workspace_command", {
      p_actor:actor.membership.id,p_submission_id:key,p_kind:"movement.add",p_input:input,
    });
    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (error) { return failure(error); }
}
export async function PATCH(request: Request) {
  if (!safe(request)) return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await getStaffMembership();
  if (!actor) return NextResponse.json({ error: "Staff access required." }, { status: 403 });
  const body = await readLimitedJson(request, 16_384);
  if (!body.ok) return NextResponse.json({ error: "Invalid movement request." }, { status: body.reason === "too_large" ? 413 : 400 });
  const key=submissionKey(request);
  if(!key)return NextResponse.json({error:"A submission identifier is required."},{status:400});
  try {
    const input = parseMovementAction(body.value);
    const {data,error}=await createSupabaseAdminClient().rpc("submit_workspace_command",{
      p_actor:actor.membership.id,p_submission_id:key,p_kind:"movement",p_input:input,
    });
    if(error)throw error;
    return NextResponse.json(data);
  } catch(error){return failure(error);}
}
