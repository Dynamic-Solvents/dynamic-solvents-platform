export type ProfileInput = { fullName: string; phone: string };

export function parseProfileInput(input: unknown): ProfileInput | null {
  if (!input || typeof input !== "object") return null;
  const value = input as Record<string, unknown>;
  if (typeof value.fullName !== "string" || typeof value.phone !== "string") return null;
  if (/[\x00-\x1f\x7f]/.test(value.fullName)) return null;
  const fullName = value.fullName.trim().replace(/\s+/g, " ");
  const phone = value.phone.trim();
  if (fullName.length < 2 || fullName.length > 160) return null;
  if (phone && !/^\+[1-9][0-9]{7,14}$/.test(phone)) return null;
  return { fullName, phone };
}

export function profileInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.slice(0, 2).map(part => part[0]?.toLocaleUpperCase()).join("") || "DS";
}

export function profileRoleLabel(role: string): string {
  return role.replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase());
}
