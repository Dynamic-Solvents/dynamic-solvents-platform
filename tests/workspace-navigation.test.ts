import assert from "node:assert/strict";
import test from "node:test";
import { safeQueueReturnPath } from "../lib/operations/workspace-navigation";
import { requiredReadinessCodes } from "../lib/operations/readiness";

test("job return links preserve validated queue context and discard unrelated parameters", () => {
  assert.equal(safeQueueReturnPath("/operations?view=all&status=dispatched&q=Acme+Import&page=3&pageSize=50&unknown=x"), "/operations?view=all&status=dispatched&q=Acme+Import&page=3&pageSize=50");
  assert.equal(safeQueueReturnPath("/operations?owner=00000000-0000-4000-8000-000000000001"), "/operations?owner=00000000-0000-4000-8000-000000000001");
  assert.equal(safeQueueReturnPath("/operations/shipments?q=DS-2041&status=ready&sort=client&evil=1"), "/operations/shipments?status=ready&q=DS-2041&sort=client");
  assert.equal(safeQueueReturnPath("/operations/shipments"), "/operations/shipments");
});
test("job return links reject external destinations and malformed queue filters", () => {
  for (const value of [null, "https://evil.example/operations", "//evil.example/operations", "javascript:alert(1)", "/operations/jobs/123", "/operations#section", "/operations?status=unknown", "/operations?page=0", "/operations?pageSize=10", "/operations?owner=someone", "/operations?q=%3Cscript%3E", "/operations/shipments?sort=sideways", "/operations/shipments/../jobs/1", "/operations?q=" + "x".repeat(81)]) {
    assert.equal(safeQueueReturnPath(value), "/operations", String(value));
  }
});
test("readiness follows the selected movement service and direction, with job fallback only when absent", () => {
  assert.deepEqual(requiredReadinessCodes({ service_type: "containerised", direction: "import" }, {}), ["cargo_checked", "carrier_release", "customs_cleared", "terminal_available"]);
  assert.deepEqual(requiredReadinessCodes({ service_type: "containerised", direction: "export" }, {}), ["cargo_checked", "empty_container_collected", "customs_cleared", "vgm_cutoff", "terminal_acceptance"]);
  assert.deepEqual(requiredReadinessCodes({ service_type: "bulk", direction: "local" }, { service_type: "reefer", direction: "import" }), ["cargo_checked"]);
  assert.deepEqual(requiredReadinessCodes({}, { service_type: "reefer", direction: "import" }), ["cargo_checked", "carrier_release", "customs_cleared", "terminal_available", "reefer_setpoint"]);
});
test("special handling requirements belong to the movement and do not duplicate reefer checks", () => {
  assert.deepEqual(requiredReadinessCodes({ service_type: "reefer", handling_requirements: ["reefer", "dangerous_goods", "bonded"] }, {}), ["cargo_checked", "reefer_setpoint", "dangerous_goods_docs", "bonded_docs"]);
  assert.deepEqual(requiredReadinessCodes({ service_type: "bulk", handling_requirements: ["reefer"] }, {}), ["cargo_checked", "reefer_setpoint"]);
  assert.deepEqual(requiredReadinessCodes({ service_type: "bulk" }, { handling_requirements: ["dangerous_goods", "bonded"] }), ["cargo_checked"]);
});
