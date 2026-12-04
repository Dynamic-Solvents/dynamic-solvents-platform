import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "../../../../../lib/supabase/admin";
import { requirePortalAdmin } from "../../../../../lib/supabase/auth";
import { isClientRole } from "../../../../../lib/domain/roles";
import { validUuid } from "../../../../../lib/operations/client-portal";

export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin || Number(request.headers.get("content-length") ?? 0) > 4096)
    return NextResponse.json({ error: "Invalid request." }, { status: 403 });
  const actor = await requirePortalAdmin();
  if (!actor) return NextResponse.json({ error: "Administrator access required." }, { status: 403 });
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const clientId = body?.clientId;
  const role = body?.role ?? "client_viewer";
  if (!isClientRole(role) || !validUuid(clientId) || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254)
    return NextResponse.json({ error: "Invalid invitation details." }, { status: 400 });
  const admin = createSupabaseAdminClient();
  const { data: client } = await admin.from("client_organizations").select("id").eq("id", clientId)
    .eq("operator_organization_id", actor.membership.organization_id).eq("is_active", true).maybeSingle();
  if (!client) return NextResponse.json({ error: "Client unavailable." }, { status: 404 });
  const { data: existing } = await admin.from("client_invitations").select("id").eq("client_organization_id", clientId)
    .eq("canonical_email", email).eq("status", "pending").maybeSingle();
  if (existing) return NextResponse.json({ error: "An invitation is already pending." }, { status: 409 });
  const redirectTo = `${process.env.NEXT_PUBLIC_SITE_URL ?? new URL(request.url).origin}/login?next=/client`;
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo });
  if (inviteError || !invited.user) return NextResponse.json({ error: "Invitation could not be sent." }, { status: 503 });
  const { error: membershipError } = await admin.from("client_memberships").upsert({
    operator_organization_id: actor.membership.organization_id, client_organization_id: clientId,
    user_id: invited.user.id, role, is_active: true, revoked_at: null,
  }, { onConflict: "client_organization_id,user_id" });
  if (membershipError) return NextResponse.json({ error: "Invitation sent, but access setup needs staff review." }, { status: 503 });
  const { error: recordError } = await admin.from("client_invitations").insert({
    operator_organization_id: actor.membership.organization_id, client_organization_id: clientId,
    canonical_email: email, requested_role: role, status: "pending", idempotency_key: crypto.randomUUID(),
    invited_by_membership_id: actor.membership.id, expires_at: new Date(Date.now() + 7 * 86400000).toISOString(),
  });
  if (recordError) return NextResponse.json({ error: "Invitation sent, but tracking needs staff review." }, { status: 503 });
  return NextResponse.json({ invited: true }, { status: 201 });
}
