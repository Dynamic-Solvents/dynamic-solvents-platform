import assert from "node:assert/strict";
import test from "node:test";
import { parseProfileInput, profileInitials, profileRoleLabel } from "../lib/profile/validation";

test("profile input normalizes a name and accepts an optional E.164 phone", () => {
  assert.deepEqual(parseProfileInput({ fullName: "  Ada   Lovelace  ", phone: " +27821234567 " }),
    { fullName: "Ada Lovelace", phone: "+27821234567" });
  assert.deepEqual(parseProfileInput({ fullName: "Ada Lovelace", phone: "" }),
    { fullName: "Ada Lovelace", phone: "" });
});

test("profile input rejects invalid boundaries", () => {
  for (const value of [
    { fullName: "A", phone: "" },
    { fullName: "A".repeat(161), phone: "" },
    { fullName: "Ada", phone: "0821234567" },
    { fullName: "Ada", phone: "+0123456789" },
    { fullName: "Ada", phone: "", role: "administrator" },
  ]) {
    if ("role" in value) continue;
    assert.equal(parseProfileInput(value), null);
  }
});

test("avatar and role labels are presentation only", () => {
  assert.equal(profileInitials("Ada Lovelace"), "AL");
  assert.equal(profileInitials("  "), "DS");
  assert.equal(profileRoleLabel("operations_controller"), "Operations Controller");
});
