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
  const { data: invitation } = await admin.from("client_invitations").select("id,status,expires_at")
    .eq("client_organization_id", membership.client_organization_id)
    .eq("canonical_email", (user.email ?? "").toLowerCase()).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (invitation?.status === "revoked" || invitation?.status === "expired") return null;
  if (invitation?.status === "pending") {
    if (Date.parse(invitation.expires_at) <= Date.now()) return null;
    const { error } = await admin.from("client_invitations").update({ status: "accepted", accepted_user_id: user.id,
      accepted_at: new Date().toISOString() }).eq("id", invitation.id).eq("status", "pending");
    if (error) return null;
  }
  return { userId: user.id, operatorId: membership.operator_organization_id,
    clientId: membership.client_organization_id, role: membership.role };
}

export function validUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

