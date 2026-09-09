import { DomainError } from "./errors";
import type { Alert } from "./types.ts";
import { freeze, parseInstant, requireNonEmpty } from "./validation";

const acknowledgementWindowMs = 15 * 60 * 1_000;

export interface CreateCriticalAlertInput {
  readonly id: string;
  readonly shipmentId: string;
  readonly createdAt: string;
  readonly escalationPath: readonly string[];
}

export function createCriticalAlert(input: CreateCriticalAlertInput): Alert {
  const createdAt = parseInstant(input.createdAt, "createdAt");
  if (input.escalationPath.length < 2 || input.escalationPath.some((id) => !id.trim())) {
    throw new DomainError(
      "INVALID_INPUT",
      "A critical alert requires at least a primary and backup escalation recipient.",
      { field: "escalationPath" },
    );
  }

  return freeze({
    id: requireNonEmpty(input.id, "id"),
    shipmentId: requireNonEmpty(input.shipmentId, "shipmentId"),
    status: "pending",
    severity: "critical",
    createdAt: input.createdAt,
    acknowledgeBy: new Date(createdAt + acknowledgementWindowMs).toISOString(),
    escalationStep: 0,
    escalationPath: freeze([...input.escalationPath]),
  });
}

export function acknowledgeAlert(alert: Alert, userId: string, occurredAt: string): Alert {
  if (alert.status !== "pending") {
    throw new DomainError("ALERT_NOT_ACTIONABLE", "Only pending alerts can be acknowledged.", {
      alertId: alert.id,
      status: alert.status,
    });
  }
  parseInstant(occurredAt, "occurredAt");
  return freeze({
    ...alert,
    status: "acknowledged",
    acknowledgedBy: requireNonEmpty(userId, "userId"),
    acknowledgedAt: occurredAt,
  });
}

export interface EscalationResult {
  readonly alert: Alert;
  readonly escalated: boolean;
  readonly notifyUserId?: string;
}

export function escalateAlert(alert: Alert, asOf: string): EscalationResult {
  const now = parseInstant(asOf, "asOf");
  if (alert.status !== "pending" || now < parseInstant(alert.acknowledgeBy, "alert.acknowledgeBy")) {
    return freeze({ alert, escalated: false });
  }

  const nextStep = alert.escalationStep + 1;
  const notifyUserId = alert.escalationPath[nextStep];
  if (!notifyUserId) return freeze({ alert, escalated: false });

  const nextAlert: Alert = freeze({
    ...alert,
    escalationStep: nextStep,
    acknowledgeBy: new Date(now + acknowledgementWindowMs).toISOString(),
  });
  return freeze({ alert: nextAlert, escalated: true, notifyUserId });
}
