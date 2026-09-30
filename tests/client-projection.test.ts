import assert from "node:assert/strict";
import test from "node:test";
import { projectClientJob } from "../lib/operations/client-projection";

test("client projection exposes only approved fields even when internal fields exist", () => {
  const source = { id: "job", job_number: "DS-123", customer_reference: "PO-1", service_type: "general_road",
    direction: "domestic", status: "dispatched", created_at: "2026-09-22T00:00:00Z",
    internal_rate_minor: 12345, primary_owner_membership_id: "private", gps_latitude: -26.2,
    notes: "private notes", cargo_summary: "sensitive cargo" };
  assert.deepEqual(projectClientJob(source), { id: "job", reference: "DS-123", customerReference: "PO-1",
    service: "general_road", direction: "domestic", status: "dispatched", createdAt: "2026-09-22T00:00:00Z" });
});
