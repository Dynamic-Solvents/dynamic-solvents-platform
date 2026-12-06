import assert from "node:assert/strict";
import test from "node:test";
import { parseOutsourcingCommand } from "../lib/operations/outsourcing";
const id="10000000-0000-4000-8000-000000000001";
test("proposal inputs preserve exact costs, offset timestamps and expected revisions",()=>{
  const result=parseOutsourcingCommand({action:"revise",id,revision:2,partnerId:id,movementId:id,sourceDocumentId:id,amountMinor:480000,currency:"zar",requestedPickup:"2026-10-19T09:00:00+02:00",scope:"Cape Town to Paarl, reviewed load",changeSummary:"Pickup changed to 09:00"});
  assert.equal(result.amountMinor,480000);assert.equal(result.currency,"ZAR");assert.equal(result.requestedPickup,"2026-10-19T07:00:00.000Z");assert.equal(result.revision,2);
});
test("decisions require the reviewed revision and reasons for non-approval",()=>{
  assert.deepEqual(parseOutsourcingCommand({action:"approve",id,revision:2}),{action:"approve",id,revision:2,note:""});
  for(const value of [{action:"approve",id},{action:"approve",id,revision:null},{action:"reject",id,revision:1,note:""},{action:"request_changes",id,revision:1,note:"x"},{action:"dispatch",id,revision:1}])assert.throws(()=>parseOutsourcingCommand(value));
});
test("proposal validation rejects fractional minor units, invalid currency and zone-free dates",()=>{
 const input={action:"create",partnerId:id,movementId:id,sourceDocumentId:id,amountMinor:1,currency:"ZAR",requestedPickup:"2026-10-19T09:00:00+02:00",scope:"Reviewed shipment scope",changeSummary:"Initial proposal"};
 for(const override of [{amountMinor:1.1},{amountMinor:0},{amountMinor:Number.MAX_SAFE_INTEGER+1},{currency:"ZZZ"},{requestedPickup:"2026-10-19T09:00:00"},{sourceDocumentId:"unreviewed"}])assert.throws(()=>parseOutsourcingCommand({...input,...override}));
});
test("partner management binds the reviewed version and requires a reason for changes",()=>{
 assert.deepEqual(parseOutsourcingCommand({action:"verify_partner",id,version:2}),{action:"verify_partner",id,version:2});
 assert.deepEqual(parseOutsourcingCommand({action:"deactivate_partner",id,version:2,reason:"Contact withdrawn"}),{action:"deactivate_partner",id,version:2,reason:"Contact withdrawn"});
 for(const input of [{action:"verify_partner",id},{action:"deactivate_partner",id,version:2},{action:"reactivate_partner",id,version:0,reason:"Review"},{action:"update_partner",id,version:2,reason:"Changed"}])assert.throws(()=>parseOutsourcingCommand(input));
});
