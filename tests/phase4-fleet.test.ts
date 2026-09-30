import assert from "node:assert/strict";
import test from "node:test";
import { disabledEzitrackAdapter, fleetFreshness } from "../lib/phase4/fleet";
import { adapterState } from "../lib/phase4/health";

test("fleet observations expose unavailable and stale states honestly", async () => {
  const now = "2026-09-22T12:00:00Z";
  assert.equal(fleetFreshness(null, now, now, 15), "unavailable");
  assert.equal(fleetFreshness("2026-09-22T11:55:00Z", now, now, 15), "fresh");
  assert.equal(fleetFreshness("2026-09-22T11:30:00Z", now, now, 15), "stale");
  assert.equal(fleetFreshness("2026-09-22T11:55:00Z", "2026-09-22T11:30:00Z", now, 15), "stale");
  await assert.rejects(disabledEzitrackAdapter.fetchObservations(null), /disabled/);
});
test("source health does not turn failed or stale feeds into fresh data", () => {
  const now = "2026-09-22T12:00:00Z";
  assert.equal(adapterState(null, now), "disabled");
  assert.equal(adapterState({ enabled: true, last_success_at: null, last_attempt_at: null, last_error: null, expected_interval_minutes: 15 }, now), "unavailable");
  assert.equal(adapterState({ enabled: true, last_success_at: "2026-09-22T11:00:00Z", last_attempt_at: null, last_error: null, expected_interval_minutes: 15 }, now), "stale");
  assert.equal(adapterState({ enabled: true, last_success_at: "2026-09-22T11:55:00Z", last_attempt_at: "2026-09-22T11:58:00Z", last_error: "sync failed", expected_interval_minutes: 15 }, now), "failed");
});
