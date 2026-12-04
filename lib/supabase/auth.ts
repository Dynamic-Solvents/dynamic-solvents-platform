import { redirect } from "next/navigation";
import { PORTAL_SIGN_IN_ROLES } from "../domain/roles";
import type { PortalRole } from "../domain/generated";
import { canInviteStaff, isPortalAdminRole } from "./admin-access";
import { createSupabaseServerClient } from "./server";

export type StaffMembership = {
  id: string;
  organization_id: string;
  role: PortalRole;
  display_name: string;
};

export type StaffIdentity = { userId: string; email: string; membership: StaffMembership };

export async function getStaffMembership(): Promise<StaffIdentity | null> {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return null;

  const { data: membership } = await client
    .from("organization_memberships")
    .select("id, organization_id, role, display_name")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .in("role", PORTAL_SIGN_IN_ROLES)
    .limit(1)
    .maybeSingle();
  if (!membership) return null;
  return { userId: user.id, email: user.email ?? "", membership };
}

export async function requireStaffMembership(): Promise<StaffIdentity> {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect("/login?next=/operations");

  const { data: membership } = await client
    .from("organization_memberships")
    .select("id, organization_id, role, display_name")
    .eq("user_id", user.id)
    .eq("is_active", true)
    .in("role", PORTAL_SIGN_IN_ROLES)
    .limit(1)
    .maybeSingle();
  if (!membership) redirect("/login?error=unauthorised");
  return { userId: user.id, email: user.email ?? "", membership };
}

export async function requirePortalAdmin() {
  const identity = await getStaffMembership();
  if (!identity) return null;
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !isPortalAdminRole(identity.membership.role) || data?.currentLevel !== "aal2") return null;
  return identity;
}

export async function requirePeopleAdmin() {
  const identity = await requirePortalAdmin();
  return identity && canInviteStaff(identity.membership.role, "aal2") ? identity : null;
}
