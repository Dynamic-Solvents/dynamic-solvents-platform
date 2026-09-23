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

export type ExternalSourceSystem =
  | "transnet"
  | "shipping_line"
  | "sars"
  | "clearing_agent"
  | "internal"
  | "ais";

export type ExternalSourceChannel =
  | "api"
  | "edi"
  | "sftp"
  | "mailbox"
  | "scheduled_report"
  | "portal_export"
  | "email"
  | "portal_automation"
  | "manual_verification"
  | "ocr"
  | "ais_feed";

export type ExternalEventType =
  | "container_discharged"
  | "terminal_available"
  | "terminal_unavailable"
  | "terminal_hold_applied"
  | "terminal_hold_released"
  | "stack_opened"
  | "stack_closed"
  | "appointment_created"
  | "appointment_amended"
  | "appointment_cancelled"
  | "gate_in"
  | "export_gate_in"
  | "gate_out"
  | "container_loaded"
  | "container_shut_out"
  | "vessel_eta"
  | "vessel_arrived"
  | "vessel_departed"
  | "vessel_rolled"
  | "last_free_date_changed"
  | "storage_commenced"
  | "terminal_disruption"
  | "carrier_release_confirmed"
  | "customs_cleared"
  | "driver_assigned"
  | "delivery_completed";

export type ExternalEventClassification = "actual" | "estimated" | "planned";
export type ExternalEventChangeType = "original" | "amendment" | "correction" | "cancellation" | "reversal";
export type ExternalEventMatchMethod =
  | "container_terminal_booking"
  | "container_terminal_bill_of_lading"
  | "container_terminal_time_window"
  | "manual_verified";
export type ExternalEventReconciliationStatus =
  | "pending"
  | "applied"
  | "duplicate"
  | "conflict"
  | "stale"
  | "rejected";

export interface ExternalEvent {
  readonly id: string;
  readonly sourceSystem: ExternalSourceSystem;
  readonly sourceChannel: ExternalSourceChannel;
  readonly providerEventId?: string;
  readonly containerNumber?: string;
  readonly bookingReference?: string;
  readonly billOfLadingReference?: string;
  readonly shipmentReference?: string;
  readonly terminalCode?: string;
  readonly facilityCode?: string;
  readonly vesselName?: string;
  readonly vesselImo?: string;
  readonly voyageReference?: string;
  readonly eventType: ExternalEventType;
  readonly reason?: string;
  readonly eventClassification: ExternalEventClassification;
  readonly effectiveAt: string;
  readonly sourceTimezone: string;
  readonly ingestedAt: string;
  readonly publishedAt?: string;
  readonly changeType: ExternalEventChangeType;
  readonly rawPayloadHash: string;
  readonly evidenceReference: string;
  readonly parserVersion: string;
  readonly fieldConfidence: Readonly<Record<string, number>>;
  readonly matchMethod: ExternalEventMatchMethod;
  readonly reconciliationStatus: ExternalEventReconciliationStatus;
  readonly supersedesEventId?: string;
}

export type AdapterHealth = "healthy" | "degraded" | "stale" | "failed" | "disabled";

export interface AdapterSyncState {
  readonly sourceIdentifier: string;
  readonly lastSuccessfulConnectionAt?: string;
  readonly cursor?: string;
  readonly feedLagSeconds?: number;
  readonly recordsRetrieved: number;
  readonly recordsApplied: number;
  readonly recordsConflicted: number;
  readonly recordsRejected: number;
  readonly authenticationExpiresAt?: string;
  readonly health: AdapterHealth;
  readonly failureReason?: string;
}
