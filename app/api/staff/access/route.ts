import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { requirePeopleAdmin } from "../../../../lib/supabase/auth";
import { parseStaffAction } from "../../../../lib/supabase/staff-access";

const headers = { "Cache-Control": "private, no-store" };

export async function PATCH(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403, headers });
  if (Number(request.headers.get("content-length") ?? "0") > 4096)
    return NextResponse.json({ error: "Invalid request." }, { status: 413, headers });
  const actor = await requirePeopleAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator verification is required." }, { status: 403, headers });
  const raw = await request.text();
  if (raw.length > 4096) return NextResponse.json({ error: "Invalid request." }, { status: 413, headers });
  let payload: unknown;
  try { payload = JSON.parse(raw); } catch { payload = null; }
  const input = parseStaffAction(payload);
  if (!input) return NextResponse.json({ error: "Invalid staff action." }, { status: 400, headers });

  const db = createSupabaseAdminClient();
  const refs = { p_actor: actor.membership.id, p_membership: input.membershipId };
  const { error } = input.action === "role"
    ? await db.rpc("command_change_staff_role", { ...refs, p_new_role: input.role })
    : await db.rpc("command_revoke_staff_access", refs);
  if (error) {
    const lastAdmin = error.code === "23514";
    return NextResponse.json({ error: lastAdmin ? "Keep at least one active Admin." : "Staff access could not be changed." },
      { status: lastAdmin ? 409 : error.code === "42501" ? 403 : 400, headers });
  }
  return NextResponse.json({ ok: true }, { headers });
}
