const STAFF_INVITATION_ROLES = new Set(["portal_admin", "administrator", "director_manager"]);

export function canInviteStaff(role: string, currentLevel: string | null | undefined): boolean {
  return STAFF_INVITATION_ROLES.has(role) && currentLevel === "aal2";
}
