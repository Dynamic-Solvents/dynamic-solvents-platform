import assert from "node:assert/strict";
import test from "node:test";
import { partnerCommitments } from "../lib/operations/commitments";
test("accepted amounts remain separate by currency and invalid/unsafe amounts are surfaced",()=>{
 const report=partnerCommitments([{snapshot:{amountMinor:10000,currency:"ZAR"}},{snapshot:{amountMinor:25000,currency:"ZAR"}},{snapshot:{amountMinor:300,currency:"USD"}},{snapshot:{amountMinor:NaN,currency:"ZAR"}},{snapshot:{amountMinor:10,currency:"ZZZ"}}]);
 assert.deepEqual(report.totals,[{currency:"ZAR",amountMinor:35000},{currency:"USD",amountMinor:300}]);assert.equal(report.invalid,2);
 const huge=partnerCommitments([{snapshot:{amountMinor:Number.MAX_SAFE_INTEGER,currency:"ZAR"}},{snapshot:{amountMinor:1,currency:"ZAR"}}]);assert.equal(huge.invalid,1);assert.ok(Number.isSafeInteger(huge.totals[0].amountMinor));
});
