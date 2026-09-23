import assert from "node:assert/strict";
import test from "node:test";

import { parseCreateJobInput, parseJobCommand } from "../lib/operations/job-input";

const validJob = {
  clientName: "Go Chill",
  customerReference: "CPT8006642",
  serviceType: "containerised",
  direction: "export",
  cargoSummary: "Citrus, one 40-foot reefer",
  containerReference: "",
  handlingRequirements: ["reefer", "export"],
  primaryOwnerId: "11111111-1111-4111-8111-111111111111",
  backupOwnerId: "22222222-2222-4222-8222-222222222222",
  stops: [
    { type: "pickup", name: "Kings Rest Depot", address: "Bayhead, Durban" },
    { type: "delivery", name: "Durban Container Terminal", address: "Durban" },
  ],
};

test("accepts a multi-stop job while keeping the container reference optional", () => {
  const parsed = parseCreateJobInput(validJob);
  assert.equal(parsed.containerReference, undefined);
  assert.equal(parsed.stops.length, 2);
  assert.deepEqual(parsed.handlingRequirements, ["reefer", "export"]);
});

test("supports non-container road work and rejects incomplete routes", () => {
  const bulk = parseCreateJobInput({
    ...validJob,
    serviceType: "bulk",
    direction: "domestic",
    cargoSummary: "Bulk solvent delivery",
    handlingRequirements: ["dangerous_goods"],
    stops: [
      { type: "pickup", name: "Dynamic Solvents", address: "Durban" },
      { type: "delivery", name: "Customer site", address: "Pietermaritzburg" },
    ],
  });
  assert.equal(bulk.serviceType, "bulk");
  assert.equal(bulk.direction, "domestic");

  assert.throws(() => parseCreateJobInput({ ...validJob, stops: validJob.stops.slice(0, 1) }));
});

test("rejects self-backup ownership and unsupported handling values", () => {
  assert.throws(() => parseCreateJobInput({
    ...validJob,
    backupOwnerId: validJob.primaryOwnerId,
  }));
  assert.throws(() => parseCreateJobInput({
    ...validJob,
    handlingRequirements: ["unrestricted_note"],
  }));
});

test("parses version-checked lifecycle commands", () => {
  assert.deepEqual(parseJobCommand({
    jobId: "33333333-3333-4333-8333-333333333333",
    expectedVersion: 4,
    action: "plan",
  }), {
    jobId: "33333333-3333-4333-8333-333333333333",
    expectedVersion: 4,
    action: "plan",
  });
  assert.throws(() => parseJobCommand({
    jobId: "33333333-3333-4333-8333-333333333333",
    expectedVersion: 0,
    action: "close",
  }));
});
