import { createSupabaseAdminClient } from "../supabase/admin";
import { createSupabaseServerClient } from "../supabase/server";

export type ClientScope = { userId: string; operatorId: string; clientId: string; role: string };

export async function getClientScope(): Promise<ClientScope | null> {
  const session = await createSupabaseServerClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return null;
  const admin = createSupabaseAdminClient();
  const { data: membership } = await admin.from("client_memberships")
    .select("operator_organization_id,client_organization_id,role,client_organizations!inner(is_active)")
    .eq("user_id", user.id).eq("is_active", true).is("revoked_at", null)
    .eq("client_organizations.is_active", true).limit(1).maybeSingle();
  if (!membership) return null;
  // The delivery binds new entitlements to Auth user IDs. An email change must
  // not turn a pending invitation into an untracked legacy membership.
  const { data: delivery, error: deliveryError } = await admin.from("client_invitation_delivery").select("invitation_id")
    .eq("organization_id", membership.operator_organization_id).eq("client_organization_id", membership.client_organization_id)
    .eq("invited_user_id", user.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (deliveryError) return null;
  let invitationQuery = admin.from("client_invitations").select("id,status,expires_at")
    .eq("operator_organization_id", membership.operator_organization_id)
    .eq("client_organization_id", membership.client_organization_id)
    .order("created_at", { ascending: false }).limit(1);
  invitationQuery = delivery ? invitationQuery.eq("id", delivery.invitation_id)
    : invitationQuery.eq("canonical_email", (user.email ?? "").trim().toLowerCase());
  const { data: invitation, error: invitationError } = await invitationQuery.maybeSingle();
  if (invitationError) return null;
  if (invitation?.status === "revoked" || invitation?.status === "expired") return null;
  if (invitation?.status === "pending") {
    if (Date.parse(invitation.expires_at) <= Date.now()) return null;
    // The authenticated RPC verifies email/password setup and never revives a
    // revoked membership. Entitlement alone is insufficient for pending access.
    const { data, error } = await session.rpc("accept_client_invitation");
    if (error || typeof data !== "number" || data < 1) return null;
  }
  return { userId: user.id, operatorId: membership.operator_organization_id,
    clientId: membership.client_organization_id, role: membership.role };
}

export function validUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
