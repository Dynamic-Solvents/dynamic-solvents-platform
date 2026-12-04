import {
  CLIENT_MEMBERSHIP_ROLES,
  PORTAL_ROLES,
  type ClientMembershipRole,
  type PortalRole,
  type ShipmentStatus,
} from "./generated";

/** Exact persisted vocabularies, not an authorization allow-list. */
export const STAFF_ROLES = PORTAL_ROLES;
export const CLIENT_ROLES = CLIENT_MEMBERSHIP_ROLES;

// D-034 presentation codes only. These are not database role values or grants.
export const D034_ROLE_DISPLAY_NAMES = {
  admin: "Admin",
  director: "Director",
  ops_controller: "Ops controller",
  staff: "Staff",
  driver: "Driver",
  client_admin: "Client admin",
  client_viewer: "Client viewer",
} as const;

// TODO(WP-2): Replace the legacy keys when the approved role rename lands.
export const ROLE_DISPLAY_NAMES = {
  administrator: D034_ROLE_DISPLAY_NAMES.admin,
  portal_admin: D034_ROLE_DISPLAY_NAMES.admin,
  director_manager: D034_ROLE_DISPLAY_NAMES.director,
  operations_controller: D034_ROLE_DISPLAY_NAMES.ops_controller,
  coordinator: D034_ROLE_DISPLAY_NAMES.staff,
  staff: D034_ROLE_DISPLAY_NAMES.staff,
  driver: D034_ROLE_DISPLAY_NAMES.driver,
  finance_read_only: "Finance (read only)",
  client_admin: D034_ROLE_DISPLAY_NAMES.client_admin,
  viewer: D034_ROLE_DISPLAY_NAMES.client_viewer,
} satisfies Record<PortalRole | ClientMembershipRole, string>;

// TODO(WP-2): Remove the former application names after role consumers align.
export const LEGACY_PORTAL_ROLE_MAP = {
  director: "director_manager",
  manager: "director_manager",
  finance: "finance_read_only",
} as const satisfies Record<string, PortalRole>;

// TODO(WP-2): Remove the former TypeScript spellings after callers are aligned.
export const LEGACY_SHIPMENT_STATUS_MAP = {
  collected_or_gate_confirmed: "collected_gate_confirmed",
  delivered_or_returned: "delivered_returned",
} as const satisfies Record<string, ShipmentStatus>;

// This is the existing invitation/role-change allowance, not every staff role.
export const ASSIGNABLE_STAFF_ROLES = ["staff", "portal_admin"] as const satisfies readonly PortalRole[];
export type AssignableStaffRole = (typeof ASSIGNABLE_STAFF_ROLES)[number];
