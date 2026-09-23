export type StaffRole = "portal_admin" | "staff";

export function parseInvitation(value: unknown): { email: string; role: StaffRole } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => key !== "email" && key !== "role")) return null;
  if (typeof record.email !== "string" || (record.role !== "portal_admin" && record.role !== "staff")) return null;
  const email = record.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return { email, role: record.role };
}
