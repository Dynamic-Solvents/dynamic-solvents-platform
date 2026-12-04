export type WorkspaceCapabilities = {
  canAccessStaffWorkspace: boolean;
  canManageStaffAccounts: boolean;
  canManageClientAccounts: boolean;
  canManageFleet: boolean;
  canManageCareers: boolean;
  canManageDutySchedule: boolean;
  canViewExternalAccounts: boolean;
  canViewDirectorOverview: boolean;
  canTriageEnquiries: boolean;
};

const PORTAL_ADMINS = new Set(["administrator", "portal_admin"]);
const DIRECTOR_ROLES = new Set(["administrator", "portal_admin", "director_manager"]);

/** Build the presentation capabilities on the server from the verified membership and MFA state. */
export function workspaceCapabilities(kind: "staff" | "client" | "driver", role: string, assuranceLevel: string | null): WorkspaceCapabilities {
  const staff = kind === "staff";
  const verifiedAdmin = staff && PORTAL_ADMINS.has(role) && assuranceLevel === "aal2";
  const manager = staff && DIRECTOR_ROLES.has(role) && assuranceLevel === "aal2";
  return {
    canAccessStaffWorkspace: staff,
    canManageStaffAccounts: verifiedAdmin,
    canManageClientAccounts: verifiedAdmin,
    canManageFleet: verifiedAdmin,
    canManageCareers: verifiedAdmin,
    canManageDutySchedule: verifiedAdmin,
    canViewExternalAccounts: manager,
    canViewDirectorOverview: manager,
    canTriageEnquiries: manager,
  };
}
