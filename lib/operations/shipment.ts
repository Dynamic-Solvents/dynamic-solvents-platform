import { DomainError } from "./errors";
import type {
  AuditEvent,
  Shipment,
  ShipmentDirection,
  ShipmentStatus,
  UserRole,
} from "./types";
import { freeze, parseInstant, requireNonEmpty } from "./validation";

const lifecycle: readonly ShipmentStatus[] = [
  "received",
  "needs_verification",
  "planned",
  "awaiting_prerequisites",
  "ready_for_action",
  "transport_booked",
  "driver_dispatched",
  "collected_or_gate_confirmed",
  "delivered_or_returned",
  "closed",
];

const readinessCommon = [
  "verifiedReadinessSource",
  "lastFreeDeadline",
  "timezone",
  "primaryOwnerId",
  "backupOwnerId",
  "pickupTaskId",
  "escalationPolicyId",
] as const;

const managerialRoles: readonly UserRole[] = ["administrator", "director", "manager"];

export interface CreateShipmentInput {
  readonly id: string;
  readonly direction: ShipmentDirection;
  readonly reference: string;
  readonly createdAt: string;
}

export interface TransitionContext {
  readonly actorId: string;
  readonly actorRole?: UserRole;
  readonly occurredAt: string;
  readonly managerOverrideReason?: string;
}

export interface TransitionResult {
  readonly shipment: Shipment;
  readonly auditEvent: AuditEvent;
}

export function createShipment(input: CreateShipmentInput): Shipment {
  parseInstant(input.createdAt, "createdAt");
  return freeze({
    id: requireNonEmpty(input.id, "id"),
    direction: input.direction,
    reference: requireNonEmpty(input.reference, "reference"),
    status: "received" as const,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  });
}

export function getMissingReadinessRequirements(shipment: Shipment): readonly string[] {
  const missing: string[] = readinessCommon.filter((field) => !shipment[field]);

  if (shipment.verifiedReadinessSource) {
    if (!shipment.verifiedReadinessSource.documentId.trim()) missing.push("verifiedReadinessSource.documentId");
    if (!shipment.verifiedReadinessSource.verifiedBy.trim()) missing.push("verifiedReadinessSource.verifiedBy");
    if (!Number.isFinite(Date.parse(shipment.verifiedReadinessSource.verifiedAt))) {
      missing.push("verifiedReadinessSource.verifiedAt");
    }
  }
  if (shipment.timezone) {
    try {
      new Intl.DateTimeFormat("en-ZA", { timeZone: shipment.timezone }).format();
    } catch {
      missing.push("timezone");
    }
  }
  if (shipment.primaryOwnerId && shipment.primaryOwnerId === shipment.backupOwnerId) {
    missing.push("backupOwnerId");
  }

  if (shipment.direction === "import") {
    if (!shipment.importRequirements?.carrierReleaseConfirmed) missing.push("importRequirements.carrierReleaseConfirmed");
    if (!shipment.importRequirements?.customsCleared) missing.push("importRequirements.customsCleared");
    if (!shipment.importRequirements?.terminalAvailable) missing.push("importRequirements.terminalAvailable");
  } else {
    if (!shipment.exportRequirements?.emptyContainerCollected) missing.push("exportRequirements.emptyContainerCollected");
    if (!shipment.exportRequirements?.customsCleared) missing.push("exportRequirements.customsCleared");
    if (!shipment.exportRequirements?.vgmCutoffConfirmed) missing.push("exportRequirements.vgmCutoffConfirmed");
    if (!shipment.exportRequirements?.terminalAcceptanceConfirmed) missing.push("exportRequirements.terminalAcceptanceConfirmed");
  }

  return freeze([...missing]);
}

function assertValidTransition(current: ShipmentStatus, next: ShipmentStatus): void {
  const currentIndex = lifecycle.indexOf(current);
  const nextIndex = lifecycle.indexOf(next);
  if (nextIndex !== currentIndex + 1) {
    throw new DomainError(
      "INVALID_STATUS_TRANSITION",
      `Cannot move a shipment from ${current} to ${next}.`,
      { current, next },
    );
  }
}

function closureUpdate(shipment: Shipment, context: TransitionContext): Partial<Shipment> {
  if ((shipment.closureEvidenceIds?.length ?? 0) > 0) return {};

  const reason = context.managerOverrideReason?.trim();
  const canOverride = context.actorRole && managerialRoles.includes(context.actorRole);
  if (!reason || !canOverride) {
    throw new DomainError(
      "CLOSURE_EVIDENCE_REQUIRED",
      "Closing a shipment requires evidence or a reasoned manager override.",
      { shipmentId: shipment.id },
    );
  }

  return {
    closedByOverride: freeze({
      actorId: context.actorId,
      reason,
      occurredAt: context.occurredAt,
    }),
  };
}

export function transitionShipment(
  shipment: Shipment,
  nextStatus: ShipmentStatus,
  context: TransitionContext,
): TransitionResult {
  requireNonEmpty(context.actorId, "actorId");
  parseInstant(context.occurredAt, "occurredAt");
  assertValidTransition(shipment.status, nextStatus);

  if (nextStatus === "ready_for_action") {
    const missing = getMissingReadinessRequirements(shipment);
    if (missing.length > 0) {
      throw new DomainError(
        "READINESS_REQUIREMENTS_MISSING",
        "The shipment cannot be marked ready until all operational safeguards are verified.",
        { shipmentId: shipment.id, missing },
      );
    }
    parseInstant(shipment.lastFreeDeadline!, "lastFreeDeadline");
  }

  const closing = nextStatus === "closed" ? closureUpdate(shipment, context) : {};
  const nextShipment: Shipment = freeze({
    ...shipment,
    ...closing,
    status: nextStatus,
    updatedAt: context.occurredAt,
  });
  const metadata = context.managerOverrideReason
    ? freeze<Record<string, string>>({
        managerOverrideReason: context.managerOverrideReason.trim(),
      })
    : freeze<Record<string, string>>({});
  const auditEvent: AuditEvent = freeze({
    type: "shipment.status_changed",
    shipmentId: shipment.id,
    actorId: context.actorId,
    occurredAt: context.occurredAt,
    previousStatus: shipment.status,
    nextStatus,
    metadata,
  });

  return freeze({ shipment: nextShipment, auditEvent });
}

export function canDriverAccessShipment(shipment: Shipment, driverId: string): boolean {
  return shipment.assignedDriverId === requireNonEmpty(driverId, "driverId");
}
