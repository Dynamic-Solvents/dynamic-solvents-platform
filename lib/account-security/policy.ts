export const PRIVILEGED_STAFF_ROLES = new Set(["administrator", "director"]);

export function requiresStaffMfa(role: string): boolean {
  return PRIVILEGED_STAFF_ROLES.has(role);
}

export function hasStaffAccess(role: string, level: string | null | undefined): boolean {
  return ["administrator", "director", "coordinator"].includes(role) && (!requiresStaffMfa(role) || level === "aal2");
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

const ALLOWED_RETURN_PATHS = new Set(["/operations/intake", "/operations/careers", "/assignments/manage", "/operations", "/operations/overview", "/operations/people", "/operations/administration", "/operations/approvals", "/operations/outsourcing", "/operations/partners", "/operations/director", "/operations/fleet", "/operations/tools", "/operations/sources", "/operations/notifications", "/notifications/staff", "/notifications/client", "/notifications/driver", "/operations/enquiries", "/operations/enquiries/triage", "/client", "/client/bookings", "/client/documents", "/settings", "/assignments", "/assignments/submissions", "/driver"]);
const OPERATIONS_JOB_PATH = /^\/operations\/jobs\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const CLIENT_JOB_PATH = /^\/client\/jobs\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function safeWorkspaceReturnPath(value: unknown): string {
  if (typeof value !== "string" || value.includes("\\") || value.includes("#") || !value.startsWith("/") || value.startsWith("//")) return "/operations";
  if (!value.includes("?")) return ALLOWED_RETURN_PATHS.has(value) || OPERATIONS_JOB_PATH.test(value) || CLIENT_JOB_PATH.test(value) ? value : "/operations";
  const url = new URL(value, "https://workspace.invalid");
  if (url.pathname !== "/settings" || [...url.searchParams.keys()].some(key => key !== "section" && key !== "next")) return "/operations";
  if ([...url.searchParams.keys()].some(key => url.searchParams.getAll(key).length !== 1)) return "/operations";
  const section = url.searchParams.get("section");
  if (section && !["profile", "security", "preferences"].includes(section)) return "/operations";
  const next = url.searchParams.get("next");
  if (next && (next.includes("?") || safeWorkspaceReturnPath(next) !== next || next.startsWith("/settings"))) return "/operations";
  return url.pathname + url.search;
}

export function safeSecurityReturnPath(value: unknown): string {
  const path = safeWorkspaceReturnPath(value);
  return path !== "/operations" || value === "/operations" ? path : "/settings";
}
