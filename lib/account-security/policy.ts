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

export function safeSecurityReturnPath(value: unknown): string {
  return typeof value === "string" && ALLOWED_RETURN_PATHS.has(value) ? value : "/settings";
}
