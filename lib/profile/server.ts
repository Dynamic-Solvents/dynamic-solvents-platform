import { createSupabaseAdminClient } from "../supabase/admin";
import { getPreMfaStaffMembership } from "../supabase/auth";
import { getClientScope } from "../operations/client-portal";
import { createSupabaseServerClient } from "../supabase/server";
import { workspaceCapabilities, type WorkspaceCapabilities } from "./capabilities";

export type WorkspaceIdentity = {
  kind: "staff" | "client" | "driver";
  userId: string;
  email: string;
  fullName: string;
  phone: string;
  role: string;
  organization: string;
  organizationId?: string;
  capabilities: WorkspaceCapabilities;
};

export async function getWorkspaceIdentity(preferred?: "staff" | "client" | "driver"): Promise<WorkspaceIdentity | null> {
  const session = await createSupabaseServerClient();
  const { data: { user } } = await session.auth.getUser();
  if (!user) return null;
  const admin = createSupabaseAdminClient();
  const clientScope = preferred === "client" ? await getClientScope() : null;
  const staff = preferred === "client" || preferred === "driver" ? null : await getPreMfaStaffMembership();
  const otherClient = preferred === "staff" || preferred === "driver" ? null : staff ? null : await getClientScope();
  const client = clientScope ?? otherClient;
  const { data: driver } = !staff && !client && (!preferred || preferred === "driver")
    ? await admin.from("organization_memberships").select("id,organization_id,role,display_name,phone_e164")
      .eq("user_id", user.id).eq("is_active", true).eq("role", "driver").limit(1).maybeSingle()
    : { data: null };
  if (!staff && !client && !driver) return null;
  let assuranceLevel: string | null = null;
  if (staff) {
    const { data, error } = await session.auth.mfa.getAuthenticatorAssuranceLevel();
    assuranceLevel = error ? null : data?.currentLevel ?? null;
  }
  const orgId = staff?.membership.organization_id ?? driver?.organization_id;
  const [profile, organization, staffContact] = await Promise.all([
    admin.from("user_profiles").select("full_name,phone_e164").eq("user_id", user.id).maybeSingle(),
    orgId
      ? admin.from("organizations").select("name").eq("id", orgId).maybeSingle()
      : admin.from("client_organizations").select("display_name").eq("id", client!.clientId)
        .eq("operator_organization_id", client!.operatorId).eq("is_active", true).maybeSingle(),
    staff
      ? admin.from("organization_memberships").select("phone_e164").eq("id", staff.membership.id)
        .eq("user_id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  if (profile.error || organization.error) throw new Error("Profile details are temporarily unavailable");
  const organizationName = orgId
    ? (organization.data as { name?: string } | null)?.name
    : (organization.data as { display_name?: string } | null)?.display_name;
  if (!organizationName) return null;
  const fallbackName = staff?.membership.display_name ?? driver?.display_name ?? user.email?.split("@")[0] ?? "Member";
  return {
    kind: staff ? "staff" : driver ? "driver" : "client",
    userId: user.id,
    email: user.email ?? "",
    fullName: profile.data?.full_name ?? fallbackName,
    phone: profile.data?.phone_e164 ?? staffContact.data?.phone_e164 ?? driver?.phone_e164 ?? "",
    role: staff?.membership.role ?? (driver ? "driver" : "client"),
    organization: organizationName,
    organizationId:orgId??client?.operatorId,
    capabilities: workspaceCapabilities(staff ? "staff" : driver ? "driver" : "client", staff?.membership.role ?? driver?.role ?? client!.role, assuranceLevel),
  };
}
