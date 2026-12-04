import { isInvitableStaffRole, type InvitableStaffRole } from "../domain/roles";

export type { StaffRole } from "./staff-access";

export function parseInvitation(value: unknown): { email: string; role: InvitableStaffRole } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => key !== "email" && key !== "role")) return null;
  if (typeof record.email !== "string" || !isInvitableStaffRole(record.role)) return null;
  const email = record.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return { email, role: record.role };
}
