// Generated from local Supabase Postgres enums by npm run gen:types. Do not edit.

export const PORTAL_ROLES = [
  "administrator",
  "director_manager",
  "operations_controller",
  "coordinator",
  "driver",
  "finance_read_only",
  "portal_admin",
  "staff",
] as const;
export type PortalRole = (typeof PORTAL_ROLES)[number];

export const CLIENT_MEMBERSHIP_ROLES = [
  "client_admin",
  "viewer",
] as const;
export type ClientMembershipRole = (typeof CLIENT_MEMBERSHIP_ROLES)[number];

export const SHIPMENT_STATUSES = [
  "received",
  "needs_verification",
  "planned",
  "awaiting_prerequisites",
  "ready_for_action",
  "transport_booked",
  "driver_dispatched",
  "collected_gate_confirmed",
  "delivered_returned",
  "closed",
  "cancelled",
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];
