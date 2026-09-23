import { DomainError } from "./errors";
import { freeze, parseInstant, requireNonEmpty as requireText } from "./validation";
import type {
  ExternalEvent,
  ExternalEventType,
  ExternalSourceSystem,
} from "./types";

// ISO 6346 maps letters to values while skipping multiples of 11.
const ISO_6346_LETTER_VALUES: Readonly<Record<string, number>> = freeze({
  A: 10, B: 12, C: 13, D: 14, E: 15, F: 16, G: 17, H: 18, I: 19,
  J: 20, K: 21, L: 23, M: 24, N: 25, O: 26, P: 27, Q: 28, R: 29,
  S: 30, T: 31, U: 32, V: 34, W: 35, X: 36, Y: 37, Z: 38,
});

const TERMINAL_EVENTS = new Set<ExternalEventType>([
  "container_discharged", "terminal_available", "terminal_unavailable",
  "terminal_hold_applied", "terminal_hold_released", "stack_opened", "stack_closed",
  "appointment_created", "appointment_amended", "appointment_cancelled", "gate_in",
  "export_gate_in", "gate_out", "container_loaded", "container_shut_out",
  "last_free_date_changed", "storage_commenced", "terminal_disruption",
]);
const SHIPPING_LINE_EVENTS = new Set<ExternalEventType>([
  "carrier_release_confirmed", "vessel_eta", "vessel_arrived", "vessel_departed", "vessel_rolled",
]);
const CUSTOMS_EVENTS = new Set<ExternalEventType>(["customs_cleared"]);
const INTERNAL_EVENTS = new Set<ExternalEventType>(["driver_assigned", "delivery_completed"]);

function normalizeContainerNumber(value: string): string {
  return value.toUpperCase().replace(/[\s-]/g, "");
}

export function isValidIso6346ContainerNumber(value: string): boolean {
  const normalized = normalizeContainerNumber(value);
  if (!/^[A-Z]{4}\d{7}$/.test(normalized)) return false;
  const body = normalized.slice(0, 10);
  const sum = [...body].reduce((total, character, index) => {
    const numeric = /\d/.test(character) ? Number(character) : ISO_6346_LETTER_VALUES[character];
    return total + numeric * (2 ** index);
  }, 0);
  return (sum % 11) % 10 === Number(normalized[10]);
}

function validateTimezone(value: string): string {
  const timezone = requireText(value, "sourceTimezone");
  try {
    new Intl.DateTimeFormat("en-ZA", { timeZone: timezone }).format();
  } catch {
    throw new DomainError("INVALID_INPUT", "sourceTimezone must be an IANA timezone.", { value });
  }
  return timezone;
}

function validateDateTime(value: string, field: string): void {
  parseInstant(value, field);
  if (!/[Tt]/.test(value)) {
    throw new DomainError("INVALID_INPUT", `${field} must be an ISO date-time.`, { field, value });
  }
}

export function createExternalEvent(input: ExternalEvent): ExternalEvent {
  const containerNumber = input.containerNumber ? normalizeContainerNumber(input.containerNumber) : undefined;
  if (containerNumber && !isValidIso6346ContainerNumber(containerNumber)) {
    throw new DomainError("INVALID_INPUT", "containerNumber must be a valid ISO 6346 identifier.", { containerNumber });
  }
  if (!containerNumber && !input.bookingReference && !input.billOfLadingReference
      && !input.shipmentReference && !input.vesselImo && !input.vesselName) {
    throw new DomainError("INVALID_INPUT", "At least one shipment, equipment, booking, bill, or vessel identifier is required.");
  }
  validateDateTime(input.effectiveAt, "effectiveAt");
  validateDateTime(input.ingestedAt, "ingestedAt");
  if (input.publishedAt) validateDateTime(input.publishedAt, "publishedAt");
  if (input.changeType !== "original" && !input.supersedesEventId) {
    throw new DomainError("INVALID_INPUT", "A correction, cancellation, or reversal must identify the superseded event.");
  }
  const rawPayloadHash = requireText(input.rawPayloadHash, "rawPayloadHash").toLowerCase().replace(/^sha256:/, "");
  if (!/^[0-9a-f]{64}$/.test(rawPayloadHash)) {
    throw new DomainError("INVALID_INPUT", "rawPayloadHash must be a SHA-256 digest.", { rawPayloadHash });
  }
  const confidence = Object.entries(input.fieldConfidence).reduce<Record<string, number>>((copy, [field, score]) => {
    if (!field.trim() || !Number.isFinite(score) || score < 0 || score > 1) {
      throw new DomainError("INVALID_INPUT", "fieldConfidence values must be between zero and one.", { field });
    }
    return { ...copy, [field]: score };
  }, {});
  return freeze({
    ...input,
    id: requireText(input.id, "id"),
    containerNumber,
    terminalCode: input.terminalCode?.trim() || undefined,
    sourceTimezone: validateTimezone(input.sourceTimezone),
    rawPayloadHash,
    evidenceReference: requireText(input.evidenceReference, "evidenceReference"),
    parserVersion: requireText(input.parserVersion, "parserVersion"),
    fieldConfidence: freeze(confidence),
  });
}

export function getSourceAuthority(source: ExternalSourceSystem, eventType: ExternalEventType): number {
  if (source === "transnet" && TERMINAL_EVENTS.has(eventType)) return 100;
  if (source === "shipping_line" && SHIPPING_LINE_EVENTS.has(eventType)) return 100;
  if ((source === "sars" || source === "clearing_agent") && CUSTOMS_EVENTS.has(eventType)) return 100;
  if (source === "internal" && INTERNAL_EVENTS.has(eventType)) return 100;
  if (source === "ais" && ["vessel_eta", "vessel_arrived", "vessel_departed"].includes(eventType)) return 20;
  if (source === "internal") return 40;
  return 0;
}

export interface ExternalEventComparison {
  readonly preferredEventId: string;
  readonly reason: "actual_over_estimate" | "source_authority" | "newer_effective_time" | "same_precedence";
}

export function compareExternalEvents(existing: ExternalEvent, candidate: ExternalEvent): ExternalEventComparison {
  if (existing.eventClassification === "actual" && candidate.eventClassification !== "actual") {
    return freeze({ preferredEventId: existing.id, reason: "actual_over_estimate" });
  }
  if (candidate.eventClassification === "actual" && existing.eventClassification !== "actual") {
    return freeze({ preferredEventId: candidate.id, reason: "actual_over_estimate" });
  }
  const existingAuthority = getSourceAuthority(existing.sourceSystem, existing.eventType);
  const candidateAuthority = getSourceAuthority(candidate.sourceSystem, candidate.eventType);
  if (existingAuthority !== candidateAuthority) {
    return freeze({
      preferredEventId: existingAuthority > candidateAuthority ? existing.id : candidate.id,
      reason: "source_authority",
    });
  }
  const delta = Date.parse(candidate.effectiveAt) - Date.parse(existing.effectiveAt);
  return freeze({
    preferredEventId: delta > 0 ? candidate.id : existing.id,
    reason: delta === 0 ? "same_precedence" : "newer_effective_time",
  });
}

export type ReconciliationDecision = "apply" | "duplicate" | "stale" | "conflict" | "impossible_sequence";
export interface ExternalEventReconciliation {
  readonly decision: ReconciliationDecision;
  readonly candidate: ExternalEvent;
  readonly relatedEventId?: string;
  readonly reason: string;
}

function sameSubject(left: ExternalEvent, right: ExternalEvent): boolean {
  return left.containerNumber === right.containerNumber
    && left.terminalCode === right.terminalCode
    && left.eventType === right.eventType;
}

function impossibleSequence(events: readonly ExternalEvent[], candidate: ExternalEvent): ExternalEvent | undefined {
  if (!candidate.containerNumber) return undefined;
  const relevant = events.filter((item) =>
    item.containerNumber === candidate.containerNumber && item.terminalCode === candidate.terminalCode,
  );
  if (candidate.eventType === "gate_out") {
    return relevant.find((item) => item.eventType === "gate_in" || item.eventType === "export_gate_in") ? undefined : candidate;
  }
  if (candidate.eventType === "container_loaded") {
    return relevant.find((item) => item.eventType === "export_gate_in") ? undefined : candidate;
  }
  return undefined;
}

export function reconcileExternalEvent(
  existingEvents: readonly ExternalEvent[],
  candidate: ExternalEvent,
): ExternalEventReconciliation {
  const providerDuplicate = candidate.providerEventId
    ? existingEvents.find((event) => event.sourceSystem === candidate.sourceSystem
      && event.sourceChannel === candidate.sourceChannel
      && event.providerEventId === candidate.providerEventId)
    : undefined;
  if (providerDuplicate) return freeze({ decision: "duplicate", candidate, relatedEventId: providerDuplicate.id, reason: "provider_event_id" });
  const payloadDuplicate = existingEvents.find((event) => event.rawPayloadHash === candidate.rawPayloadHash);
  if (payloadDuplicate) return freeze({ decision: "duplicate", candidate, relatedEventId: payloadDuplicate.id, reason: "payload_hash" });

  if (candidate.changeType !== "original") {
    const superseded = existingEvents.find((event) => event.id === candidate.supersedesEventId);
    if (!superseded) return freeze({ decision: "conflict", candidate, reason: "superseded_event_not_found" });
    return freeze({ decision: "apply", candidate, relatedEventId: superseded.id, reason: "append_only_change" });
  }

  if (impossibleSequence(existingEvents, candidate)) {
    return freeze({ decision: "impossible_sequence", candidate, reason: "required_predecessor_missing" });
  }

  const current = existingEvents
    .filter((event) => sameSubject(event, candidate) && event.changeType !== "cancellation" && event.changeType !== "reversal")
    .sort((left, right) => Date.parse(right.effectiveAt) - Date.parse(left.effectiveAt))[0];
  if (!current) return freeze({ decision: "apply", candidate, reason: "new_fact" });

  const comparison = compareExternalEvents(current, candidate);
  if (comparison.preferredEventId === candidate.id) {
    return freeze({ decision: "apply", candidate, relatedEventId: current.id, reason: comparison.reason });
  }
  if (comparison.reason === "newer_effective_time") {
    return freeze({ decision: "stale", candidate, relatedEventId: current.id, reason: "older_effective_time" });
  }
  return freeze({ decision: "conflict", candidate, relatedEventId: current.id, reason: comparison.reason });
}
