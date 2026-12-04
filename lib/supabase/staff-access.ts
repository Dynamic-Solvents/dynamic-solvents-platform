import { ASSIGNABLE_STAFF_ROLES, type AssignableStaffRole } from "../domain/roles";

export type StaffRole = AssignableStaffRole;
export type StaffAction =
  | { action: "role"; membershipId: string; role: StaffRole }
  | { action: "revoke"; membershipId: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function canChangeStaffRole(role: unknown): role is StaffRole {
  return ASSIGNABLE_STAFF_ROLES.some((candidate) => candidate === role);
}

export function parseStaffAction(value: unknown): StaffAction | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (typeof input.membershipId !== "string" || !UUID.test(input.membershipId)) return null;
  if (input.action === "role" && canChangeStaffRole(input.role) && Object.keys(input).every((key) => ["action", "membershipId", "role"].includes(key)))
    return { action: "role", membershipId: input.membershipId, role: input.role };
  if (input.action === "revoke" && Object.keys(input).every((key) => ["action", "membershipId"].includes(key)))
    return { action: input.action, membershipId: input.membershipId };
  return null;
}
