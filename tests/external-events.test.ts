import assert from "node:assert/strict";
import test from "node:test";

import {
  DomainError,
  compareExternalEvents,
  createExternalEvent,
  getSourceAuthority,
  isValidIso6346ContainerNumber,
  reconcileExternalEvent,
  type ExternalEvent,
} from "../lib/operations/index";

const event = (overrides: Partial<ExternalEvent> = {}): ExternalEvent =>
  createExternalEvent({
    id: "evt-1",
    sourceSystem: "transnet",
    sourceChannel: "edi",
    providerEventId: "TPT-100",
    containerNumber: "MSCU6639870",
    shipmentReference: "shipment-1",
    terminalCode: "ZADUR-DCT",
    eventType: "terminal_available",
    eventClassification: "actual",
    effectiveAt: "2026-09-01T08:00:00+02:00",
    sourceTimezone: "Africa/Johannesburg",
    ingestedAt: "2026-09-01T06:01:00.000Z",
    changeType: "original",
    rawPayloadHash: `sha256:${"a".repeat(64)}`,
    evidenceReference: "evidence-1",
    parserVersion: "1.0.0",
    fieldConfidence: { terminalAvailable: 1 },
    matchMethod: "container_terminal_booking",
    reconciliationStatus: "pending",
    ...overrides,
  });

test("validates ISO 6346 container check digits and normalizes the identifier", () => {
  assert.equal(isValidIso6346ContainerNumber("MSCU 663987-0"), true);
  assert.equal(isValidIso6346ContainerNumber("MSCU6639871"), false);
  assert.equal(event({ containerNumber: "mscu 663987-0" }).containerNumber, "MSCU6639870");
});

test("rejects invalid canonical event input", () => {
  assert.throws(
    () => event({ containerNumber: "MSCU6639871" }),
    (error: unknown) => error instanceof DomainError && error.code === "INVALID_INPUT",
  );
  assert.throws(
    () => event({ effectiveAt: "yesterday" }),
    (error: unknown) => error instanceof DomainError && error.code === "INVALID_INPUT",
  );
  assert.throws(
    () => event({ rawPayloadHash: "sha256:not-a-digest" }),
    (error: unknown) => error instanceof DomainError && error.code === "INVALID_INPUT",
  );
  assert.throws(
    () => event({ sourceTimezone: "Cape Town" }),
    (error: unknown) => error instanceof DomainError && error.code === "INVALID_INPUT",
  );
  assert.throws(
    () => event({ changeType: "correction", supersedesEventId: undefined }),
    (error: unknown) => error instanceof DomainError && error.code === "INVALID_INPUT",
  );
  assert.throws(
    () => event({ fieldConfidence: { terminalAvailable: 1.1 } }),
    (error: unknown) => error instanceof DomainError && error.code === "INVALID_INPUT",
  );
  assert.throws(
    () => event({
      containerNumber: undefined,
      bookingReference: undefined,
      billOfLadingReference: undefined,
      shipmentReference: undefined,
      vesselImo: undefined,
      vesselName: undefined,
    }),
    (error: unknown) => error instanceof DomainError && error.code === "INVALID_INPUT",
  );
});

test("deep-freezes canonical events and confidence data", () => {
  const created = event();
  assert.ok(Object.isFrozen(created));
  assert.ok(Object.isFrozen(created.fieldConfidence));
});

test("accepts vessel-level observations without inventing a container", () => {
  const vesselEvent = event({
    containerNumber: undefined,
    shipmentReference: undefined,
    vesselName: "Example Vessel",
    voyageReference: "V001",
    eventType: "vessel_eta",
  });
  assert.equal(vesselEvent.containerNumber, undefined);
  assert.equal(vesselEvent.vesselName, "Example Vessel");
});

test("assigns authority by source and event ownership", () => {
  assert.equal(getSourceAuthority("transnet", "terminal_available"), 100);
  assert.equal(getSourceAuthority("shipping_line", "carrier_release_confirmed"), 100);
  assert.equal(getSourceAuthority("ais", "vessel_arrived"), 20);
  assert.equal(getSourceAuthority("transnet", "customs_cleared"), 0);
});

test("detects duplicate provider IDs and payloads", () => {
  const original = event();
  assert.deepEqual(reconcileExternalEvent([original], event({ id: "evt-2" })), {
    decision: "duplicate",
    candidate: event({ id: "evt-2" }),
    relatedEventId: "evt-1",
    reason: "provider_event_id",
  });
  assert.equal(
    reconcileExternalEvent(
      [original],
      event({ id: "evt-3", providerEventId: "TPT-101" }),
    ).decision,
    "duplicate",
  );
});

test("rejects stale events and estimated values that would replace actual facts", () => {
  const actual = event();
  assert.equal(
    reconcileExternalEvent(
      [actual],
      event({ id: "evt-2", providerEventId: "TPT-102", rawPayloadHash: `sha256:${"b".repeat(64)}`, effectiveAt: "2026-08-31T08:00:00+02:00" }),
    ).decision,
    "stale",
  );
  assert.equal(
    reconcileExternalEvent(
      [actual],
      event({ id: "evt-3", providerEventId: "TPT-103", rawPayloadHash: `sha256:${"c".repeat(64)}`, eventClassification: "estimated", effectiveAt: "2026-09-02T08:00:00+02:00" }),
    ).decision,
    "conflict",
  );
});

test("prevents lower-authority sources replacing authoritative facts", () => {
  const authoritative = event();
  const portalObservation = event({
    id: "evt-2",
    sourceSystem: "internal",
    sourceChannel: "portal_automation",
    providerEventId: "SCRAPE-1",
    rawPayloadHash: `sha256:${"b".repeat(64)}`,
    effectiveAt: "2026-09-02T08:00:00+02:00",
  });
  const comparison = compareExternalEvents(authoritative, portalObservation);
  assert.equal(comparison.preferredEventId, "evt-1");
  assert.equal(reconcileExternalEvent([authoritative], portalObservation).decision, "conflict");
});

test("rejects impossible gate and loading sequences", () => {
  const gateOut = event({ id: "evt-out", providerEventId: "OUT", rawPayloadHash: `sha256:${"d".repeat(64)}`, eventType: "gate_out" });
  assert.equal(reconcileExternalEvent([], gateOut).decision, "impossible_sequence");

  const loaded = event({ id: "evt-load", providerEventId: "LOAD", rawPayloadHash: `sha256:${"e".repeat(64)}`, eventType: "container_loaded" });
  assert.equal(reconcileExternalEvent([], loaded).decision, "impossible_sequence");

  const gateIn = event({ id: "evt-in", providerEventId: "IN", rawPayloadHash: `sha256:${"f".repeat(64)}`, eventType: "export_gate_in" });
  assert.equal(reconcileExternalEvent([gateIn], loaded).decision, "apply");
});

test("accepts corrections as append-only events linked to their predecessor", () => {
  const original = event();
  const correction = event({
    id: "evt-2",
    providerEventId: "TPT-102",
    rawPayloadHash: `sha256:${"b".repeat(64)}`,
    changeType: "correction",
    supersedesEventId: "evt-1",
    effectiveAt: "2026-09-02T08:00:00+02:00",
  });
  assert.equal(reconcileExternalEvent([original], correction).decision, "apply");
  assert.equal(original.reconciliationStatus, "pending");
});
