import {
  CLIENT_MEMBERSHIP_ROLES,
  PORTAL_ROLES,
  type ClientMembershipRole,
  type PortalRole,
} from "./generated";

export const STAFF_ROLES = PORTAL_ROLES;
export const CLIENT_ROLES = CLIENT_MEMBERSHIP_ROLES;

export const D034_ROLE_DISPLAY_NAMES = {
  admin: "Admin",
  director: "Director",
  ops_controller: "Ops controller",
  staff: "Staff",
  driver: "Driver",
  client_admin: "Client admin",
  client_viewer: "Client viewer",
} as const satisfies Record<PortalRole | ClientMembershipRole, string>;

export const ROLE_DISPLAY_NAMES = D034_ROLE_DISPLAY_NAMES;

// Drivers use the existing movement-token flow, not staff portal invitations.
export const PORTAL_SIGN_IN_ROLES = STAFF_ROLES.filter(role => role !== "driver");
export const INVITABLE_STAFF_ROLES = PORTAL_SIGN_IN_ROLES;
export type InvitableStaffRole = (typeof INVITABLE_STAFF_ROLES)[number];

export const ASSIGNABLE_STAFF_ROLES = STAFF_ROLES;
export type AssignableStaffRole = PortalRole;
export function isStaffRole(value: unknown): value is PortalRole {
  return STAFF_ROLES.some(role => role === value);
}
export function isInvitableStaffRole(value: unknown): value is InvitableStaffRole {
  return INVITABLE_STAFF_ROLES.some(role => role === value);
}
export function isClientRole(value: unknown): value is ClientMembershipRole {
  return CLIENT_ROLES.some(role => role === value);
}
