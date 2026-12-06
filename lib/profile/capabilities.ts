export type WorkspaceCapabilities = {
  canAccessStaffWorkspace: boolean;
  canManageStaffAccounts: boolean;
  canManageClientAccounts: boolean;
  canManageFleet: boolean;
  canManageCareers: boolean;
  canManageDutySchedule: boolean;
  canViewExternalAccounts: boolean;
  canViewDirectorOverview: boolean;
  canApproveOutsourcing: boolean;
  canTriageEnquiries: boolean;
};

const PORTAL_ADMINS = new Set(["administrator"]);
const DIRECTOR_ROLES = new Set(["administrator", "director"]);

/** Build the presentation capabilities on the server from the verified membership and MFA state. */
export function workspaceCapabilities(kind: "staff" | "client" | "driver", role: string, assuranceLevel: string | null): WorkspaceCapabilities {
  const staff = kind === "staff" && ["administrator", "director", "coordinator"].includes(role);
  const verifiedAdmin = staff && PORTAL_ADMINS.has(role) && assuranceLevel === "aal2";
  const manager = staff && DIRECTOR_ROLES.has(role) && assuranceLevel === "aal2";
  return {
    canAccessStaffWorkspace: staff && (!["administrator", "director"].includes(role) || assuranceLevel === "aal2"),
    canManageStaffAccounts: verifiedAdmin,
    canManageClientAccounts: verifiedAdmin,
    canManageFleet: verifiedAdmin,
    canManageCareers: verifiedAdmin,
    canManageDutySchedule: verifiedAdmin,
    canViewExternalAccounts: verifiedAdmin,
    canViewDirectorOverview: manager,
    canApproveOutsourcing: staff && role === "director" && assuranceLevel === "aal2",
    canTriageEnquiries: manager,
  };
}
