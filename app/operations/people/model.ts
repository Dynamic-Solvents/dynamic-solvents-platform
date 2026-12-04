import type { PortalRole } from "../../../lib/domain/generated";

export type MemberStatus = "Active" | "Invited" | "Expired" | "Revoked";
export type AccessEvent = { kind: string; at: string; memberId: string };
export type PeopleMember = {
  id: string;
  name: string;
  email: string;
  role: PortalRole;
  status: MemberStatus;
  lastAction?: AccessEvent;
};
export type PeopleSnapshot = { members: PeopleMember[]; recent: AccessEvent[] };
export const ACCESS_ACTIONS = {
  staff_access_granted: "Access granted",
  staff_role_changed: "Role changed",
  staff_access_revoked: "Access revoked",
  staff_invitation_accepted: "Invitation accepted",
} as const;
export function actionLabel(kind: string) {
  return Object.entries(ACCESS_ACTIONS).find(([key]) => key === kind)?.[1] ?? "Access updated";
}

export function memberStatus(active: boolean, invitation?: { status: string; expires_at: string | null }, now = Date.now()): MemberStatus {
  if (active) return "Active";
  if (invitation?.status === "pending")
    return invitation.expires_at && Date.parse(invitation.expires_at) <= now ? "Expired" : "Invited";
  return "Revoked";
}
