import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../lib/supabase/admin";
import { requirePortalAdmin } from "../../../../lib/supabase/auth";
import { parseInvitation } from "../../../../lib/supabase/auth-input";

const GENERIC_ERROR = "We could not create that invitation. Check the details or try again later.";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin)
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 403 });
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 4096)
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 413 });
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
  const input = parseInvitation(await request.json().catch(() => null));
  if (!input) return NextResponse.json({ error: GENERIC_ERROR }, { status: 400 });

  const requestId = crypto.randomUUID();
  try {
    const admin = createSupabaseAdminClient();
    const existingInvitation = await admin
      .from("staff_invitations")
      .select("id")
      .eq("organization_id", actor.membership.organization_id)
      .eq("canonical_email", input.email)
      .limit(1)
      .maybeSingle();
    if (existingInvitation.error || existingInvitation.data) {
      return NextResponse.json({ error: GENERIC_ERROR, requestId }, { status: 409 });
    }

    const redirectTo = `${process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin}/login`;
    const { data, error } = await admin.auth.admin.inviteUserByEmail(input.email, {
      redirectTo,
      data: { organization_id: actor.membership.organization_id, requested_role: input.role },
    });
    if (error || !data.user) throw error ?? new Error("Invitation user missing");

    const { error: membershipError } = await admin.from("organization_memberships").insert({
      organization_id: actor.membership.organization_id,
      user_id: data.user.id,
      role: input.role,
      display_name: input.email.split("@")[0].slice(0, 160),
      invited_by: actor.userId,
    });
    if (membershipError) throw membershipError;

    const { error: invitationError } = await admin.from("staff_invitations").insert({
      organization_id: actor.membership.organization_id,
      canonical_email: input.email,
      requested_role: input.role,
      invited_user_id: data.user.id,
      invited_by_membership_id: actor.membership.id,
    });
    if (invitationError) throw invitationError;

    const { error: auditError } = await admin.from("audit_events").insert({
      organization_id: actor.membership.organization_id,
      actor_user_id: actor.userId,
      actor_membership_id: actor.membership.id,
      event_type: "staff_invitation_created",
      entity_type: "auth_user",
      entity_id: data.user.id,
      request_id: requestId,
      metadata: { requested_role: input.role },
    });
    if (auditError) throw auditError;
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Staff invitation failed", { requestId, error });
    return NextResponse.json({ error: GENERIC_ERROR, requestId }, { status: 409 });
  }
}
