import { redirect } from "next/navigation";
import { canInviteStaff } from "./admin-access";
import { createSupabaseServerClient } from "./server";
import { hasStaffAccess, requiresStaffMfa } from "../account-security/policy";
import { safeWorkspaceReturnPath } from "../account-security/policy";

export type StaffMembership = {
  id: string;
  organization_id: string;
  role: string;
  display_name: string;
};

export type StaffIdentity = { userId: string; email: string; membership: StaffMembership };

export async function getPreMfaStaffMembership(): Promise<StaffIdentity | null> {
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) return null;

  return findPreMfaStaffMembership(client, user.id, user.email ?? "");
}

async function findPreMfaStaffMembership(client: Awaited<ReturnType<typeof createSupabaseServerClient>>, userId: string, email: string): Promise<StaffIdentity | null> {

  const { data: memberships } = await client
    .from("organization_memberships")
    .select("id, organization_id, role, display_name")
    .eq("user_id", userId)
    .eq("is_active", true)
    .in("role", ["portal_admin", "staff", "administrator", "director_manager", "operations_controller", "coordinator"]);
  const membership = memberships?.find(item => requiresStaffMfa(item.role)) ?? memberships?.[0];
  if (!membership) return null;
  return { userId, email, membership };
}

export async function getStaffMembership(): Promise<StaffIdentity | null> {
  const identity = await getPreMfaStaffMembership();
  if (!identity) return null;
  if (!requiresStaffMfa(identity.membership.role)) return identity;
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  return !error && hasStaffAccess(identity.membership.role, data?.currentLevel) ? identity : null;
}

export async function requireStaffMembership(returnPath = "/operations"): Promise<StaffIdentity> {
  const safeReturnPath = safeWorkspaceReturnPath(returnPath);
  const client = await createSupabaseServerClient();
  const { data: { user } } = await client.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(safeReturnPath)}`);
  const identity = await findPreMfaStaffMembership(client, user.id, user.email ?? "");
  if (!identity) redirect("/login?error=unauthorised");
  if (requiresStaffMfa(identity.membership.role)) {
    const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !hasStaffAccess(identity.membership.role, data?.currentLevel))
      redirect(`/account-security?next=${encodeURIComponent(safeReturnPath)}`);
  }
  return identity;
}

export async function requirePortalAdmin() {
  const identity = await getStaffMembership();
  if (!identity) return null;
  const client = await createSupabaseServerClient();
  const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error || !canInviteStaff(identity.membership.role, data?.currentLevel)) return null;
  return identity;
}
