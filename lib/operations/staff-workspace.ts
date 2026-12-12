import type { StatusTone } from "../../app/ds/components";
import { SHIPMENT_STATUSES, type ClientMembershipRole, type PortalRole } from "../domain/generated";

export const STAFF_SCREENS = [
  { id: "today", label: "Today", path: "/staff/today" },
  { id: "intake", label: "Intake & review", path: "/staff/intake" },
  { id: "jobs", label: "Shipments", path: "/staff/jobs" },
  { id: "deadlines", label: "Port deadlines", path: "/staff/deadlines" },
] as const;
export type StaffScreen = typeof STAFF_SCREENS[number]["id"];
/** Active shipment stages in order; closed and cancelled stay off the board. */
export const ACTIVE_STAGES = SHIPMENT_STATUSES.filter(stage => stage !== "closed" && stage !== "cancelled");
export const STAGE_LABELS: Readonly<Record<string, string>> = {
  received: "Received", needs_verification: "Needs verification", planned: "Planned",
  awaiting_prerequisites: "Awaiting prerequisites", ready_for_action: "Ready for action",
  transport_booked: "Transport booked", driver_dispatched: "Driver dispatched",
  collected_gate_confirmed: "Collected · gate confirmed", delivered_returned: "Delivered · returned",
  closed: "Closed", cancelled: "Cancelled",
};
export const STAGE_SHORT: Readonly<Record<string, string>> = {
  received: "Received", needs_verification: "Verify", planned: "Planned", awaiting_prerequisites: "Prereqs",
  ready_for_action: "Ready", transport_booked: "Booked", driver_dispatched: "Dispatched",
  collected_gate_confirmed: "Collected", delivered_returned: "Delivered",
};

/** Case-insensitive match on reference, title, owner, backup and stage, for searching the loaded page. */
export function matchesSearch(item: Pick<StaffWorkspaceItem, "title" | "reference" | "owner" | "backup" | "state">, query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [item.title, item.reference, item.owner, item.backup, item.state]
    .some(value => value?.toLowerCase().includes(needle));
}

export function staffQueuePage(value: string | string[] | undefined) {
  if (typeof value !== "string" || !/^[1-9][0-9]{0,6}$/.test(value)) return 1;
  const page = Number(value);
  return Math.min(page, 10_000);
}

export function canOpenStaffWorkspace(role: unknown, assurance: unknown) {
  return role === "staff" || role === "ops_controller"
    || ((role === "admin" || role === "director") && assurance === "aal2");
}

export function staffNavigation(role: PortalRole | ClientMembershipRole, assurance: unknown) {
  return canOpenStaffWorkspace(role, assurance) ? STAFF_SCREENS : [];
}

export const CLOCK_LABELS: Readonly<Record<string, string>> = {
  terminal_storage: "Terminal storage", carrier_demurrage: "Carrier demurrage",
  detention: "Carrier detention", last_free: "Last free time", customs: "Customs",
  appointment: "Appointment", vgm: "VGM", documentation: "Documentation",
};

export type StaffWorkspaceItem = {
  id: string;
  recordId: string;
  kind: "deadline" | "alert" | "intake" | "job";
  lane: string;
  title: string;
  reference: string;
  owner: string | null;
  ownerId: string | null;
  backup: string | null;
  backupId: string | null;
  dueAt: string | null;
  timelineAt: string | null;
  escalation: number;
  tone: StatusTone;
  state: string;
  jobId: string | null;
  canVerify?: boolean;
  version?: number;
  jobStage?: string;
};

export function ownershipGap(item: Pick<StaffWorkspaceItem, "owner" | "backup" | "ownerId" | "backupId">) {
  if (!item.owner?.trim() || !item.ownerId) return "Owner missing";
  if (!item.backup?.trim() || !item.backupId || item.backupId === item.ownerId) return "Backup missing";
  return null;
}

export function dueTime(value: string | null) {
  const time = value === null ? NaN : Date.parse(value);
  return Number.isFinite(time) ? time : null;
}

export function deadlineState(dueAt: string | null, now: number) {
  const due = dueTime(dueAt);
  if (due === null) return { tone: "time_unknown" as const, label: "Time unknown" };
  if (due <= now) return { tone: "critical" as const, label: "Overdue" };
  return { tone: "ready" as const, label: "Upcoming" };
}

export function rankWork(items: readonly StaffWorkspaceItem[], now: number) {
  function urgency(item: StaffWorkspaceItem) {
    const due = dueTime(item.dueAt);
    if (due !== null && due <= now) return 0;
    if (item.tone === "critical") return 1;
    if (ownershipGap(item) || item.tone === "time_unknown") return 2;
    if (item.tone === "high") return 3;
    return 4;
  }
  return [...items].sort((a,b) =>
    urgency(a) - urgency(b) || b.escalation - a.escalation
    || (dueTime(a.dueAt) ?? Number.MAX_SAFE_INTEGER) - (dueTime(b.dueAt) ?? Number.MAX_SAFE_INTEGER)
    || (dueTime(a.timelineAt) ?? Number.MAX_SAFE_INTEGER) - (dueTime(b.timelineAt) ?? Number.MAX_SAFE_INTEGER)
    || a.id.localeCompare(b.id));
}

export function matchesQueue(item: StaffWorkspaceItem, filter: "all" | "mine" | "unassigned", staffId: string) {
  if (filter === "unassigned") return Boolean(ownershipGap(item));
  if (filter === "mine") return item.ownerId === staffId || item.backupId === staffId;
  return true;
}
