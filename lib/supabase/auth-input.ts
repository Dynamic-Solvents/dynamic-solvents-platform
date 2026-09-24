import { canChangeStaffRole, type StaffRole } from "./staff-access";

export type { StaffRole };

export function parseInvitation(value: unknown): { email: string; role: StaffRole; requestId: string } | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some((key) => key !== "email" && key !== "role" && key !== "requestId")) return null;
  if (typeof record.email !== "string" || typeof record.role !== "string" || !canChangeStaffRole(record.role) ||
      typeof record.requestId !== "string" || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(record.requestId)) return null;
  const email = record.email.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return { email, role: record.role, requestId: record.requestId };
}

export function parseNewPassword(password: unknown, confirmation: unknown): string | null {
  if (typeof password !== "string" || password.length < 12 || password.length > 128 ||
      !/\S/u.test(password) || password !== confirmation) return null;
  return password;
}

export function parseAccountName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.normalize("NFC").trim().replace(/\s+/gu, " ");
  const length = Array.from(name).length;
  if (length < 2 || length > 160 || /[\p{Cc}\p{Cf}]/u.test(name)) return null;
  return name;
}
