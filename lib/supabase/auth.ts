import { redirect } from "next/navigation";
import { canInviteStaff } from "./admin-access";
import { createSupabaseServerClient } from "./server";

export type StaffMembership = {
  id: string;
  organization_id: string;
  role: string;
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
    .in("role", ["portal_admin", "staff", "administrator", "director_manager", "operations_controller", "coordinator"])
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
    .in("role", ["portal_admin", "staff", "administrator", "director_manager", "operations_controller", "coordinator"])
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
  if (error || !canInviteStaff(identity.membership.role, data?.currentLevel)) return null;
  return identity;
}
