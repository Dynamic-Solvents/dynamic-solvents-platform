import { DomainError } from "./errors";
import { freeze, parseInstant, requireNonEmpty } from "./validation";

export type OutboxStatus = "pending" | "processing" | "failed" | "sent" | "dead_letter";

export interface OutboxItem {
  readonly id: string;
  readonly topic: string;
  readonly idempotencyKey: string;
  readonly payload: Readonly<Record<string, unknown>>;
  readonly status: OutboxStatus;
  readonly attempts: number;
  readonly availableAt: string;
  readonly createdAt: string;
  readonly lockedBy?: string;
  readonly lockedAt?: string;
  readonly lockExpiresAt?: string;
  readonly lastError?: string;
  readonly deadLetteredAt?: string;
}

export interface ClaimOutboxOptions {
  readonly workerId: string;
  readonly asOf: string;
  readonly limit: number;
  readonly lockDurationMs: number;
}

export interface ClaimOutboxResult {
  readonly items: readonly OutboxItem[];
  readonly claimed: readonly OutboxItem[];
}

function requirePositiveInteger(value: number, field: string): number {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new DomainError("INVALID_INPUT", `${field} must be a positive integer.`, { field, value });
  }
  return value;
}

function freezeItem(item: OutboxItem): OutboxItem {
  return freeze({ ...item, payload: freeze({ ...item.payload }) }) as OutboxItem;
}

function clearLock(item: OutboxItem): Omit<OutboxItem, "lockedAt" | "lockedBy" | "lockExpiresAt"> {
  const copy: Record<string, unknown> = { ...item };
  delete copy.lockedAt;
  delete copy.lockedBy;
  delete copy.lockExpiresAt;
  return copy as Omit<OutboxItem, "lockedAt" | "lockedBy" | "lockExpiresAt">;
}

export function claimOutboxWork(
  items: readonly OutboxItem[],
  options: ClaimOutboxOptions,
): ClaimOutboxResult {
  const now = parseInstant(options.asOf, "asOf");
  const limit = requirePositiveInteger(options.limit, "limit");
  const lockDurationMs = requirePositiveInteger(options.lockDurationMs, "lockDurationMs");
  const workerId = requireNonEmpty(options.workerId, "workerId");

  const dueIds = new Set(
    items
      .filter(
        (item) =>
          (item.status === "pending" || item.status === "failed") &&
          parseInstant(item.availableAt, `outbox.${item.id}.availableAt`) <= now,
      )
      .toSorted((left, right) => {
        const byAvailability = Date.parse(left.availableAt) - Date.parse(right.availableAt);
        if (byAvailability !== 0) return byAvailability;
        const byCreation = Date.parse(left.createdAt) - Date.parse(right.createdAt);
        return byCreation !== 0 ? byCreation : left.id.localeCompare(right.id);
      })
      .slice(0, limit)
      .map(({ id }) => id),
  );

  const updated = items.map((item) => {
    if (!dueIds.has(item.id)) return item;
    return freezeItem({
      ...item,
      status: "processing",
      lockedBy: workerId,
      lockedAt: options.asOf,
      lockExpiresAt: new Date(now + lockDurationMs).toISOString(),
    });
  });
  const claimed = [...updated]
    .filter((item) => dueIds.has(item.id))
    .toSorted((left, right) => Date.parse(left.availableAt) - Date.parse(right.availableAt));

  return freeze({ items: freeze(updated), claimed: freeze(claimed) });
}

export interface RecoverLocksResult {
  readonly items: readonly OutboxItem[];
  readonly recoveredIds: readonly string[];
}

export function recoverAbandonedOutboxLocks(
  items: readonly OutboxItem[],
  asOf: string,
): RecoverLocksResult {
  const now = parseInstant(asOf, "asOf");
  const recoveredIds: string[] = [];
  const updated = items.map((item) => {
    if (
      item.status !== "processing" ||
      !item.lockExpiresAt ||
      parseInstant(item.lockExpiresAt, `outbox.${item.id}.lockExpiresAt`) > now
    ) {
      return item;
    }
    recoveredIds.push(item.id);
    return freezeItem({
      ...clearLock(item),
      status: "failed",
      availableAt: asOf,
      lastError: "Processing lock expired before completion.",
    });
  });
  return freeze({ items: freeze(updated), recoveredIds: freeze(recoveredIds) });
}

export interface FailOutboxOptions {
  readonly asOf: string;
  readonly error: string;
  readonly maxAttempts: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
}

export function failOutboxWork(item: OutboxItem, options: FailOutboxOptions): OutboxItem {
  if (item.status !== "processing") {
    throw new DomainError("INVALID_INPUT", "Only processing outbox work can fail.", {
      outboxId: item.id,
      status: item.status,
    });
  }
  const now = parseInstant(options.asOf, "asOf");
  const maxAttempts = requirePositiveInteger(options.maxAttempts, "maxAttempts");
  const baseDelayMs = requirePositiveInteger(options.baseDelayMs, "baseDelayMs");
  const maxDelayMs = requirePositiveInteger(options.maxDelayMs, "maxDelayMs");
  const error = requireNonEmpty(options.error, "error");
  const attempts = item.attempts + 1;
  const rest = clearLock(item);

  if (attempts >= maxAttempts) {
    return freezeItem({
      ...rest,
      status: "dead_letter",
      attempts,
      lastError: error,
      deadLetteredAt: options.asOf,
    });
  }

  const delay = Math.min(baseDelayMs * 2 ** (attempts - 1), maxDelayMs);
  return freezeItem({
    ...rest,
    status: "failed",
    attempts,
    lastError: error,
    availableAt: new Date(now + delay).toISOString(),
  });
}

export interface ScheduleAlertEscalationInput {
  readonly outboxId: string;
  readonly alertId: string;
  readonly shipmentId: string;
  readonly escalationStep: number;
  readonly recipientId: string;
  readonly alertCreatedAt: string;
}

const alertEscalationDelayMs = 15 * 60_000;

export function scheduleAlertEscalation(input: ScheduleAlertEscalationInput): OutboxItem {
  const createdAt = parseInstant(input.alertCreatedAt, "alertCreatedAt");
  const escalationStep = requirePositiveInteger(input.escalationStep, "escalationStep");
  const alertId = requireNonEmpty(input.alertId, "alertId");
  const payload = freeze({
    alertId,
    shipmentId: requireNonEmpty(input.shipmentId, "shipmentId"),
    escalationStep,
    recipientId: requireNonEmpty(input.recipientId, "recipientId"),
  });
  return freeze({
    id: requireNonEmpty(input.outboxId, "outboxId"),
    topic: "critical_alert.escalation_due",
    idempotencyKey: `alert-escalation:${alertId}:${escalationStep}`,
    payload,
    status: "pending",
    attempts: 0,
    availableAt: new Date(createdAt + alertEscalationDelayMs).toISOString(),
    createdAt: input.alertCreatedAt,
  });
}

export type FeedAdapterHealth = "healthy" | "degraded" | "failed";
export type FeedHealthIssueCode =
  | "adapter_unhealthy"
  | "feed_never_connected"
  | "feed_stale"
  | "zero_volume"
  | "credentials_expiring"
  | "credentials_expired";

export interface FeedHealthInput {
  readonly sourceId: string;
  readonly asOf: string;
  readonly lastSuccessfulConnectionAt?: string;
  readonly expectedMaximumLagMs: number;
  readonly recordsRetrieved: number;
  readonly minimumExpectedRecords: number;
  readonly adapterHealth: FeedAdapterHealth;
  readonly failureReason?: string;
  readonly authenticationExpiresAt?: string;
  readonly credentialWarningWindowMs?: number;
}

export interface FeedHealthIssue {
  readonly code: FeedHealthIssueCode;
  readonly message: string;
}

export interface FeedHealthResult {
  readonly sourceId: string;
  readonly status: "healthy" | "unhealthy";
  readonly issues: readonly FeedHealthIssue[];
  readonly evaluatedAt: string;
}

export function evaluateFeedHealth(input: FeedHealthInput): FeedHealthResult {
  const now = parseInstant(input.asOf, "asOf");
  requireNonEmpty(input.sourceId, "sourceId");
  const maximumLag = requirePositiveInteger(input.expectedMaximumLagMs, "expectedMaximumLagMs");
  if (!Number.isSafeInteger(input.recordsRetrieved) || input.recordsRetrieved < 0) {
    throw new DomainError("INVALID_INPUT", "recordsRetrieved must be a non-negative integer.");
  }
  if (!Number.isSafeInteger(input.minimumExpectedRecords) || input.minimumExpectedRecords < 0) {
    throw new DomainError("INVALID_INPUT", "minimumExpectedRecords must be a non-negative integer.");
  }

  const issues: FeedHealthIssue[] = [];
  const addIssue = (code: FeedHealthIssueCode, message: string) => {
    issues.push(freeze({ code, message }));
  };
  if (input.adapterHealth !== "healthy") {
    addIssue("adapter_unhealthy", input.failureReason?.trim() || `Adapter is ${input.adapterHealth}.`);
  }
  if (!input.lastSuccessfulConnectionAt) {
    addIssue("feed_never_connected", "The feed has no successful connection.");
  } else if (now - parseInstant(input.lastSuccessfulConnectionAt, "lastSuccessfulConnectionAt") > maximumLag) {
    addIssue("feed_stale", "The last successful connection is older than the allowed feed lag.");
  }
  if (input.recordsRetrieved < input.minimumExpectedRecords) {
    addIssue("zero_volume", "The feed returned fewer records than its configured minimum.");
  }
  if (input.authenticationExpiresAt) {
    const expiresAt = parseInstant(input.authenticationExpiresAt, "authenticationExpiresAt");
    if (expiresAt <= now) {
      addIssue("credentials_expired", "The adapter credentials have expired.");
    } else {
      const warningWindow = input.credentialWarningWindowMs ?? 0;
      if (!Number.isSafeInteger(warningWindow) || warningWindow < 0) {
        throw new DomainError("INVALID_INPUT", "credentialWarningWindowMs must be non-negative.");
      }
      if (expiresAt - now <= warningWindow) {
        addIssue("credentials_expiring", "The adapter credentials expire within the warning window.");
      }
    }
  }

  return freeze({
    sourceId: input.sourceId,
    status: issues.length === 0 ? "healthy" : "unhealthy",
    issues: freeze(issues),
    evaluatedAt: input.asOf,
  });
}
