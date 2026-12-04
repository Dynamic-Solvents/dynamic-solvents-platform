import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { requirePortalAdmin } from "../../../../lib/supabase/auth";
import { parseStaffAction } from "../../../../lib/supabase/staff-access";

const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET() {
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator verification is required." }, { status: 403, headers: privateHeaders });
  const admin = createSupabaseAdminClient();
  const org = actor.membership.organization_id;
  const [members, invitations] = await Promise.all([
    admin.from("organization_memberships").select("id,user_id,display_name,role,is_active,created_at")
      .eq("organization_id", org).in("role", ["administrator", "director_manager", "operations_controller", "coordinator", "staff", "portal_admin"])
      .order("created_at", { ascending: false }).limit(500),
    admin.from("staff_invitations").select("invited_user_id,canonical_email,status,expires_at")
      .eq("organization_id", org).limit(500),
  ]);
  if (members.error || invitations.error) return NextResponse.json({ error: "Staff access is unavailable." }, { status: 503, headers: privateHeaders });
  const emails = new Map((invitations.data ?? []).map((item) => [item.invited_user_id, item.canonical_email]));
  const missing = new Set((members.data ?? []).map((item) => item.user_id).filter((id) => !emails.has(id)));
  for (let page = 1; missing.size && page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return NextResponse.json({ error: "Staff access is unavailable." }, { status: 503, headers: privateHeaders });
    for (const user of data.users) if (missing.has(user.id)) { emails.set(user.id, user.email ?? ""); missing.delete(user.id); }
    if (data.users.length < 1000) break;
  }
  return NextResponse.json({ members: (members.data ?? []).map((member) => {
    const invitation = invitations.data?.find((item) => item.invited_user_id === member.user_id);
    const status = !member.is_active && invitation?.status === "pending" && invitation.expires_at && new Date(invitation.expires_at) < new Date()
      ? "expired" : invitation?.status ?? (member.is_active ? "active" : "revoked");
    return { id: member.id, email: emails.get(member.user_id) ?? "", displayName: member.display_name,
      role: member.role, active: member.is_active, status };
  }) }, { headers: privateHeaders });
}

export async function PATCH(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin)
    return NextResponse.json({ error: "Invalid request." }, { status: 403, headers: privateHeaders });
  if (Number(request.headers.get("content-length") ?? 0) > 4096)
    return NextResponse.json({ error: "Invalid request." }, { status: 413, headers: privateHeaders });
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator verification is required." }, { status: 403, headers: privateHeaders });
  const input = parseStaffAction(await request.json().catch(() => null));
  if (!input) return NextResponse.json({ error: "Invalid staff action." }, { status: 400, headers: privateHeaders });
  const requestId = crypto.randomUUID();
  const { error } = await createSupabaseAdminClient().rpc("manage_staff_membership", {
    p_actor: actor.membership.id, p_target: input.membershipId, p_action: input.action,
    p_role: input.action === "role" ? input.role : null, p_request_id: requestId,
  });
  if (error) return NextResponse.json({ error: error.code === "23514" ? "Keep at least one active administrator." : "Staff access could not be changed.", requestId },
    { status: error.code === "23514" ? 409 : 400, headers: privateHeaders });
  return NextResponse.json({ ok: true }, { headers: privateHeaders });
}
