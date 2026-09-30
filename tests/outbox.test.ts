import assert from "node:assert/strict";
import test from "node:test";

import {
  claimOutboxWork,
  evaluateFeedHealth,
  failOutboxWork,
  recoverAbandonedOutboxLocks,
  scheduleAlertEscalation,
  type OutboxItem,
} from "../lib/operations/outbox";

const pendingItem = (overrides: Partial<OutboxItem> = {}): OutboxItem => ({
  id: "outbox-1",
  topic: "critical_alert.created",
  idempotencyKey: "alert-1:created",
  payload: { alertId: "alert-1" },
  status: "pending",
  attempts: 0,
  availableAt: "2026-08-05T08:00:00.000Z",
  createdAt: "2026-08-05T08:00:00.000Z",
  ...overrides,
});

test("claims due pending and failed work in stable order without mutating inputs", () => {
  const source = [
    pendingItem({ id: "later", availableAt: "2026-08-05T08:02:00.000Z" }),
    pendingItem({ id: "future", availableAt: "2026-08-05T09:00:00.000Z" }),
    pendingItem({ id: "first", status: "failed", availableAt: "2026-08-05T08:01:00.000Z" }),
  ] as const;

  const result = claimOutboxWork(source, {
    workerId: "worker-1",
    asOf: "2026-08-05T08:10:00.000Z",
    limit: 2,
    lockDurationMs: 60_000,
  });

  assert.deepEqual(result.claimed.map(({ id }) => id), ["first", "later"]);
  assert.equal(result.items.find(({ id }) => id === "future")?.status, "pending");
  assert.equal(result.claimed[0]?.lockedBy, "worker-1");
  assert.equal(result.claimed[0]?.lockExpiresAt, "2026-08-05T08:11:00.000Z");
  assert.equal(source[2].status, "failed");
  assert.ok(Object.isFrozen(result.items));
});

test("recovers expired processing locks while leaving active locks untouched", () => {
  const expired = pendingItem({
    id: "expired",
    status: "processing",
    lockedBy: "dead-worker",
    lockedAt: "2026-08-05T07:55:00.000Z",
    lockExpiresAt: "2026-08-05T08:00:00.000Z",
  });
  const active = pendingItem({
    id: "active",
    status: "processing",
    lockedBy: "live-worker",
    lockedAt: "2026-08-05T08:04:00.000Z",
    lockExpiresAt: "2026-08-05T08:09:00.000Z",
  });

  const result = recoverAbandonedOutboxLocks([expired, active], "2026-08-05T08:05:00.000Z");

  assert.deepEqual(result.recoveredIds, ["expired"]);
  assert.equal(result.items[0]?.status, "failed");
  assert.equal(result.items[0]?.availableAt, "2026-08-05T08:05:00.000Z");
  assert.equal(result.items[0]?.lockedBy, undefined);
  assert.equal(result.items[1], active);
});

test("uses bounded exponential retry and dead-letters at the attempt limit", () => {
  const claimed = pendingItem({
    status: "processing",
    lockedBy: "worker-1",
    lockedAt: "2026-08-05T08:00:00.000Z",
    lockExpiresAt: "2026-08-05T08:05:00.000Z",
  });
  const retry = failOutboxWork(claimed, {
    asOf: "2026-08-05T08:01:00.000Z",
    error: "provider unavailable",
    maxAttempts: 3,
    baseDelayMs: 60_000,
    maxDelayMs: 90_000,
  });
  assert.equal(retry.status, "failed");
  assert.equal(retry.attempts, 1);
  assert.equal(retry.availableAt, "2026-08-05T08:02:00.000Z");

  const dead = failOutboxWork({ ...claimed, attempts: 2 }, {
    asOf: "2026-08-05T08:01:00.000Z",
    error: "permanent failure",
    maxAttempts: 3,
    baseDelayMs: 60_000,
    maxDelayMs: 90_000,
  });
  assert.equal(dead.status, "dead_letter");
  assert.equal(dead.attempts, 3);
  assert.equal(dead.deadLetteredAt, "2026-08-05T08:01:00.000Z");
  assert.equal(claimed.status, "processing");
});

test("schedules an idempotent escalation exactly fifteen minutes after alert creation", () => {
  const item = scheduleAlertEscalation({
    outboxId: "outbox-escalation-1",
    alertId: "alert-1",
    shipmentId: "shipment-1",
    escalationStep: 1,
    recipientId: "backup-1",
    alertCreatedAt: "2026-08-05T08:00:00.000Z",
  });

  assert.equal(item.availableAt, "2026-08-05T08:15:00.000Z");
  assert.equal(item.idempotencyKey, "alert-escalation:alert-1:1");
  assert.equal(item.topic, "critical_alert.escalation_due");
  assert.ok(Object.isFrozen(item.payload));
});

test("reports stale, zero-volume, unhealthy, and credential-expiry feed conditions", () => {
  const result = evaluateFeedHealth({
    sourceId: "transnet-report",
    asOf: "2026-08-05T10:00:00.000Z",
    lastSuccessfulConnectionAt: "2026-08-05T08:00:00.000Z",
    expectedMaximumLagMs: 60 * 60_000,
    recordsRetrieved: 0,
    minimumExpectedRecords: 1,
    authenticationExpiresAt: "2026-08-05T10:20:00.000Z",
    credentialWarningWindowMs: 30 * 60_000,
    adapterHealth: "degraded",
    failureReason: "schema drift",
  });

  assert.equal(result.status, "unhealthy");
  assert.deepEqual(result.issues.map(({ code }) => code), [
    "adapter_unhealthy",
    "feed_stale",
    "zero_volume",
    "credentials_expiring",
  ]);
  assert.ok(result.issues.every(Object.isFrozen));
});

test("treats a current healthy feed with expected volume as healthy", () => {
  const result = evaluateFeedHealth({
    sourceId: "carrier-api",
    asOf: "2026-08-05T10:00:00.000Z",
    lastSuccessfulConnectionAt: "2026-08-05T09:45:00.000Z",
    expectedMaximumLagMs: 60 * 60_000,
    recordsRetrieved: 12,
    minimumExpectedRecords: 1,
    adapterHealth: "healthy",
  });
  assert.equal(result.status, "healthy");
  assert.deepEqual(result.issues, []);
});
