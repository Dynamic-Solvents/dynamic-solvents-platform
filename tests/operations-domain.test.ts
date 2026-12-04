import assert from "node:assert/strict";
import test from "node:test";

import {
  DomainError,
  acknowledgeAlert,
  calculateDeadlineExposure,
  canDriverAccessShipment,
  createShipment,
  createCriticalAlert,
  detectDuplicateSource,
  escalateAlert,
  getMissingReadinessRequirements,
  transitionShipment,
  type Alert,
  type SourceDocumentFingerprint,
} from "../lib/operations/index";

const baseShipment = () =>
  createShipment({
    id: "shipment-1",
    direction: "import",
    reference: "CPT8006642",
    createdAt: "2026-08-04T14:06:00.000Z",
  });

const readyShipment = () => ({
  ...baseShipment(),
  status: "awaiting_prerequisites" as const,
  verifiedReadinessSource: {
    documentId: "document-1",
    verifiedBy: "user-1",
    verifiedAt: "2026-08-05T08:00:00.000Z",
  },
  lastFreeDeadline: "2026-08-06T14:00:00.000Z",
  timezone: "Africa/Johannesburg",
  primaryOwnerId: "coordinator-1",
  backupOwnerId: "coordinator-2",
  pickupTaskId: "task-1",
  escalationPolicyId: "policy-1",
  importRequirements: {
    carrierReleaseConfirmed: true,
    customsCleared: true,
    terminalAvailable: true,
  },
});

test("creates an immutable shipment in the received state", () => {
  const shipment = baseShipment();
  assert.equal(shipment.status, "received");
  assert.equal(shipment.direction, "import");
  assert.ok(Object.isFrozen(shipment));
});

test("reports every missing import readiness requirement", () => {
  assert.deepEqual(getMissingReadinessRequirements(baseShipment()), [
    "verifiedReadinessSource",
    "lastFreeDeadline",
    "timezone",
    "primaryOwnerId",
    "backupOwnerId",
    "pickupTaskId",
    "escalationPolicyId",
    "importRequirements.carrierReleaseConfirmed",
    "importRequirements.customsCleared",
    "importRequirements.terminalAvailable",
  ]);
});

test("requires export-specific cut-offs before marking an export ready", () => {
  const shipment = {
    ...readyShipment(),
    direction: "export" as const,
    exportRequirements: {
      emptyContainerCollected: true,
      customsCleared: true,
      vgmCutoffConfirmed: false,
      terminalAcceptanceConfirmed: true,
    },
    importRequirements: undefined,
  };

  assert.deepEqual(getMissingReadinessRequirements(shipment), [
    "exportRequirements.vgmCutoffConfirmed",
  ]);
});

test("rejects hollow verification data, invalid timezones, and self-backup ownership", () => {
  const invalid = {
    ...readyShipment(),
    verifiedReadinessSource: {
      documentId: " ",
      verifiedBy: "user-1",
      verifiedAt: "not-a-date",
    },
    timezone: "Cape Town",
    backupOwnerId: "coordinator-1",
  };
  assert.deepEqual(getMissingReadinessRequirements(invalid), [
    "verifiedReadinessSource.documentId",
    "verifiedReadinessSource.verifiedAt",
    "timezone",
    "backupOwnerId",
  ]);
});

test("refuses readiness until all safety-critical data is verified", () => {
  const awaitingPrerequisites = {
    ...baseShipment(),
    status: "awaiting_prerequisites" as const,
  };
  assert.throws(
    () => transitionShipment(awaitingPrerequisites, "ready_for_action", {
      actorId: "user-1",
      occurredAt: "2026-08-05T08:00:00.000Z",
    }),
    (error: unknown) =>
      error instanceof DomainError && error.code === "READINESS_REQUIREMENTS_MISSING",
  );
});

test("moves a valid shipment to ready without mutating the original", () => {
  const original = readyShipment();
  const result = transitionShipment(original, "ready_for_action", {
    actorId: "user-1",
    occurredAt: "2026-08-05T08:15:00.000Z",
  });

  assert.equal(original.status, "awaiting_prerequisites");
  assert.equal(result.shipment.status, "ready_for_action");
  assert.equal(result.auditEvent.type, "shipment.status_changed");
  assert.ok(Object.isFrozen(result.shipment));
});

test("blocks invalid lifecycle jumps", () => {
  assert.throws(
    () => transitionShipment(baseShipment(), "closed", {
      actorId: "user-1",
      occurredAt: "2026-08-05T08:00:00.000Z",
    }),
    (error: unknown) =>
      error instanceof DomainError && error.code === "INVALID_STATUS_TRANSITION",
  );
});

test("requires evidence for closure unless a manager records an override reason", () => {
  const delivered = { ...readyShipment(), status: "delivered_returned" as const };

  assert.throws(
    () => transitionShipment(delivered, "closed", {
      actorId: "user-1",
      occurredAt: "2026-08-05T08:00:00.000Z",
    }),
    (error: unknown) =>
      error instanceof DomainError && error.code === "CLOSURE_EVIDENCE_REQUIRED",
  );

  const closed = transitionShipment(delivered, "closed", {
    actorId: "manager-1",
    actorRole: "director_manager",
    managerOverrideReason: "Terminal system unavailable; gate-out verified by controller.",
    occurredAt: "2026-08-05T08:00:00.000Z",
  });
  assert.equal(closed.shipment.status, "closed");
});

test("calculates deadline exposure independently by clock type and configured rate", () => {
  const exposure = calculateDeadlineExposure(
    [
      { id: "clock-1", type: "terminal_storage", deadline: "2026-08-01T10:00:00.000Z", dailyRateMinor: 500_000, currency: "ZAR" },
      { id: "clock-2", type: "demurrage", deadline: "2026-08-02T10:00:00.000Z", dailyRateMinor: 275_000, currency: "ZAR" },
      { id: "clock-3", type: "detention", deadline: "2026-08-05T10:00:00.000Z", dailyRateMinor: 100_000, currency: "ZAR" },
    ],
    "2026-08-03T10:00:00.000Z",
  );

  assert.deepEqual(exposure.map(({ type, chargeableDays, estimatedCostMinor }) => ({ type, chargeableDays, estimatedCostMinor })), [
    { type: "terminal_storage", chargeableDays: 2, estimatedCostMinor: 1_000_000 },
    { type: "demurrage", chargeableDays: 1, estimatedCostMinor: 275_000 },
    { type: "detention", chargeableDays: 0, estimatedCostMinor: 0 },
  ]);
});

test("detects duplicate source documents using immutable provider identifiers or content hashes", () => {
  const existing: readonly SourceDocumentFingerprint[] = [
    { id: "doc-1", provider: "microsoft_graph", externalId: "message-123", contentHash: "sha256:a" },
  ];
  assert.deepEqual(detectDuplicateSource(existing, { provider: "microsoft_graph", externalId: "message-123", contentHash: "sha256:b" }), {
    duplicate: true,
    matchedDocumentId: "doc-1",
    matchedBy: "external_id",
  });
  const contentDuplicate = detectDuplicateSource(existing, {
    provider: "manual_upload",
    contentHash: "sha256:a",
  });
  assert.equal(contentDuplicate.duplicate, true);
  if (contentDuplicate.duplicate) {
    assert.equal(contentDuplicate.matchedBy, "content_hash");
  }
});

const alert = (): Alert => ({
  id: "alert-1",
  shipmentId: "shipment-1",
  status: "pending",
  severity: "critical",
  createdAt: "2026-08-05T08:00:00.000Z",
  acknowledgeBy: "2026-08-05T08:15:00.000Z",
  escalationStep: 0,
  escalationPath: ["coordinator-1", "backup-1", "manager-1", "director-1"],
});

test("creates critical alerts with a fixed fifteen-minute acknowledgement window", () => {
  const created = createCriticalAlert({
    id: "alert-2",
    shipmentId: "shipment-1",
    createdAt: "2026-08-05T08:00:00.000Z",
    escalationPath: ["coordinator-1", "backup-1", "manager-1", "director-1"],
  });
  assert.equal(created.acknowledgeBy, "2026-08-05T08:15:00.000Z");
  assert.equal(created.status, "pending");
  assert.equal(created.severity, "critical");
  assert.ok(Object.isFrozen(created.escalationPath));
});

test("escalates a critical alert only after its acknowledgement deadline", () => {
  assert.equal(escalateAlert(alert(), "2026-08-05T08:14:59.000Z").escalated, false);
  const result = escalateAlert(alert(), "2026-08-05T08:15:00.000Z");
  assert.equal(result.escalated, true);
  assert.equal(result.alert.escalationStep, 1);
  assert.equal(result.notifyUserId, "backup-1");
  assert.equal(result.alert.acknowledgeBy, "2026-08-05T08:30:00.000Z");
});

test("acknowledgement is immutable and prevents further escalation", () => {
  const acknowledged = acknowledgeAlert(alert(), "coordinator-1", "2026-08-05T08:04:00.000Z");
  assert.equal(acknowledged.status, "acknowledged");
  assert.equal(alert().status, "pending");
  assert.equal(escalateAlert(acknowledged, "2026-08-05T09:00:00.000Z").escalated, false);
});

test("drivers can access only their assigned shipments", () => {
  const shipment = { ...baseShipment(), assignedDriverId: "driver-1" };
  assert.equal(canDriverAccessShipment(shipment, "driver-1"), true);
  assert.equal(canDriverAccessShipment(shipment, "driver-2"), false);
});
