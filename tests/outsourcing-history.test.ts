import test from "node:test";
import assert from "node:assert/strict";
import { appointmentSnapshot,appointmentChanges } from "../lib/operations/outsourcing-history";
test("revision comparison lists exact changed appointment fields and strips unrelated private fields",()=>{
 const before=appointmentSnapshot({amount_minor:123,currency:"ZAR",scope:"First route",recipient_email:"private@example.test",token_hash:"private"});
 const after=appointmentSnapshot({amount_minor:456,currency:"ZAR",scope:"Revised route",source_document_id:"reviewed-quote"});
 assert.equal("token_hash" in before,false);assert.equal("recipient_email" in before,false);assert.deepEqual(appointmentChanges(before,after).map(row=>row.field),["amount_minor","scope","source_document_id"]);assert.deepEqual(appointmentChanges(before,before),[]);
});
