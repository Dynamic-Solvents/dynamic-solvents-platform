export type ShipmentDirection = "import" | "export";

export type ShipmentStatus =
  | "received"
  | "needs_verification"
  | "planned"
  | "awaiting_prerequisites"
  | "ready_for_action"
  | "transport_booked"
  | "driver_dispatched"
  | "collected_or_gate_confirmed"
  | "delivered_or_returned"
  | "closed";

export type UserRole =
  | "administrator"
  | "director"
  | "manager"
  | "operations_controller"
  | "coordinator"
  | "driver"
  | "finance";

export interface VerifiedReadinessSource {
  readonly documentId: string;
  readonly verifiedBy: string;
  readonly verifiedAt: string;
}

export interface ImportRequirements {
  readonly carrierReleaseConfirmed: boolean;
  readonly customsCleared: boolean;
  readonly terminalAvailable: boolean;
}

export interface ExportRequirements {
  readonly emptyContainerCollected: boolean;
  readonly customsCleared: boolean;
  readonly vgmCutoffConfirmed: boolean;
  readonly terminalAcceptanceConfirmed: boolean;
}

export interface Shipment {
  readonly id: string;
  readonly direction: ShipmentDirection;
  readonly reference: string;
  readonly status: ShipmentStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly verifiedReadinessSource?: VerifiedReadinessSource;
  readonly lastFreeDeadline?: string;
  readonly timezone?: string;
  readonly primaryOwnerId?: string;
  readonly backupOwnerId?: string;
  readonly pickupTaskId?: string;
  readonly escalationPolicyId?: string;
  readonly importRequirements?: ImportRequirements;
  readonly exportRequirements?: ExportRequirements;
  readonly assignedDriverId?: string;
  readonly closureEvidenceIds?: readonly string[];
  readonly closedByOverride?: {
    readonly actorId: string;
    readonly reason: string;
    readonly occurredAt: string;
  };
}

export interface AuditEvent {
  readonly type: "shipment.status_changed";
  readonly shipmentId: string;
  readonly actorId: string;
  readonly occurredAt: string;
  readonly previousStatus: ShipmentStatus;
  readonly nextStatus: ShipmentStatus;
  readonly metadata: Readonly<Record<string, string>>;
}

export type DeadlineClockType = "terminal_storage" | "demurrage" | "detention";

export interface DeadlineClock {
  readonly id: string;
  readonly type: DeadlineClockType;
  readonly deadline: string;
  readonly dailyRateMinor: number;
  readonly currency: string;
}

export interface DeadlineExposure extends DeadlineClock {
  readonly chargeableDays: number;
  readonly estimatedCostMinor: number;
  readonly overdue: boolean;
}

export interface SourceDocumentFingerprint {
  readonly id?: string;
  readonly provider: string;
  readonly externalId?: string;
  readonly contentHash: string;
}

export interface Alert {
  readonly id: string;
  readonly shipmentId: string;
  readonly status: "pending" | "acknowledged" | "resolved";
  readonly severity: "warning" | "critical";
  readonly createdAt: string;
  readonly acknowledgeBy: string;
  readonly escalationStep: number;
  readonly escalationPath: readonly string[];
  readonly acknowledgedBy?: string;
  readonly acknowledgedAt?: string;
}
