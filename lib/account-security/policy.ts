export const PRIVILEGED_STAFF_ROLES = new Set(["administrator", "portal_admin", "director_manager"]);

export function requiresStaffMfa(role: string): boolean {
  return PRIVILEGED_STAFF_ROLES.has(role);
}

export function hasStaffAccess(role: string, level: string | null | undefined): boolean {
  return !requiresStaffMfa(role) || level === "aal2";
}

export function parseTotpCode(value: FormDataEntryValue | null): string | null {
  if (typeof value !== "string") return null;
  const code = value.trim();
  return /^[0-9]{6}$/.test(code) ? code : null;
}

export function parseNewEmail(value: FormDataEntryValue | null, currentEmail: string): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || email === currentEmail.toLowerCase()) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

const ALLOWED_RETURN_PATHS = new Set(["/operations", "/client", "/settings", "/assignments", "/driver"]);
const OPERATIONS_JOB_PATH = /^\/operations\/jobs\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function safeWorkspaceReturnPath(value: unknown): string {
  if (typeof value !== "string" || value.includes("\\") || value.includes("?") || value.includes("#")) return "/operations";
  return ALLOWED_RETURN_PATHS.has(value) || OPERATIONS_JOB_PATH.test(value) ? value : "/operations";
}

export function safeSecurityReturnPath(value: unknown): string {
  const path = safeWorkspaceReturnPath(value);
  return path !== "/operations" || value === "/operations" ? path : "/settings";
}
