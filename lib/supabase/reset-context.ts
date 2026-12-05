import "server-only";
import { createSupabaseAdminClient } from "./admin";
import { isPortalAdminRole } from "./admin-access";

export const ROLE_LABELS: Record<string, string> = {
  admin: "Admin", director: "Director", ops_controller: "Operations controller", staff: "Staff", driver: "Driver",
};

export type StaffInvitationContext = { role: string; roleLabel: string; invitedBy: string | null; needsTwoStep: boolean };

/** The pending staff invitation for a signed-in user, if their session came from an invitation link. */
export async function pendingStaffInvitation(userId: string): Promise<StaffInvitationContext | null> {
  const admin = createSupabaseAdminClient();
  const { data, error } = await admin.from("staff_invitations")
    .select("requested_role, organization_id, invited_by_membership_id")
    .eq("invited_user_id", userId).eq("status", "pending").maybeSingle();
  if (error || !data) return null;
  const inviter = await admin.from("organization_memberships").select("display_name")
    .eq("organization_id", data.organization_id).eq("id", data.invited_by_membership_id).maybeSingle();
  const role = String(data.requested_role);
  return {
    role,
    roleLabel: ROLE_LABELS[role] ?? "Staff",
    invitedBy: inviter.data?.display_name?.trim() || null,
    needsTwoStep: isPortalAdminRole(role),
  };
}
