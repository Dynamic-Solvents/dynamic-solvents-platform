import assert from "node:assert/strict";
import test from "node:test";
import { amountToMinor, formatMinorAmount } from "../lib/operations/money";

test("financial amounts preserve exact decimal precision across currencies", () => {
  assert.equal(amountToMinor("1.01", "ZAR"), 101);
  assert.equal(amountToMinor("12", "JPY"), 12);
  assert.equal(amountToMinor("1.001", "KWD"), 1001);
  assert.equal(amountToMinor("0.29", "USD"), 29);
  assert.match(formatMinorAmount(12, "JPY"), /12/);
  assert.equal(formatMinorAmount(12, "ZZZ"), "12 minor units (ZZZ)");
  for (const [amount, currency] of [["1.001", "ZAR"], ["1.5", "JPY"], ["-1", "ZAR"], ["1e6", "ZAR"], ["9007199254740992", "ZAR"], ["1", "ZZZ"]]) assert.throws(() => amountToMinor(amount, currency));
});
