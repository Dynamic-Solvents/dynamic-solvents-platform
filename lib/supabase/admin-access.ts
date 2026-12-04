import type { PortalRole } from "../domain/generated";

export const PRIVILEGED_PORTAL_ROLES = ["admin", "director"] as const satisfies readonly PortalRole[];

// Preserve the existing privileged operational routes and MFA flow.
// Staff access management separately requires Admin.
export function isPortalAdminRole(role: string): boolean {
  return PRIVILEGED_PORTAL_ROLES.some(candidate => candidate === role);
}

export function canInviteStaff(role: string, currentLevel: string | null | undefined): boolean {
  return role === "admin" && currentLevel === "aal2";
}
