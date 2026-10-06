const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseExternalInvitation(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).some(k => !["email", "name", "role", "requestId"].includes(k))) return null;
  const email = typeof v.email === "string" ? v.email.trim().toLowerCase() : "";
  const name = typeof v.name === "string" ? v.name.trim().replace(/\s+/g, " ") : "";
  if (!EMAIL.test(email) || email.length > 254 || name.length < 2 || name.length > 160 ||
      (v.role !== "driver" && v.role !== "subcontractor") || typeof v.requestId !== "string" || !UUID.test(v.requestId)) return null;
  return { email, name, role: v.role, requestId: v.requestId };
}

export function parseExternalAction(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (v.action === "link" && typeof v.accessId === "string" && UUID.test(v.accessId) &&
      typeof v.membershipId === "string" && UUID.test(v.membershipId) &&
      Object.keys(v).every(k => ["action", "accessId", "membershipId"].includes(k)))
    return { action: "link" as const, accessId: v.accessId, membershipId: v.membershipId };
  if (v.action === "revoke" && typeof v.membershipId === "string" && UUID.test(v.membershipId) &&
      Object.keys(v).every(k => ["action", "membershipId"].includes(k)))
    return { action: "revoke" as const, membershipId: v.membershipId };
  return null;
}

export function validAccessId(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}
