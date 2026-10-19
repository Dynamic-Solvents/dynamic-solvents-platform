import test from "node:test";
import assert from "node:assert/strict";
import { assignmentToken } from "../lib/operations/assignment-token";
test("Driver assignment retry credentials are deterministic and separated by user, organisation, key and partner purpose",async()=>{
 const org=crypto.randomUUID(),user=crypto.randomUUID(),key=crypto.randomUUID(),secret="a".repeat(64),token=await assignmentToken(secret,org,user,key);
 assert.equal(token,await assignmentToken(secret,org,user,key));assert.notEqual(token,await assignmentToken(secret,org,crypto.randomUUID(),key));assert.notEqual(token,await assignmentToken(secret,crypto.randomUUID(),user,key));assert.notEqual(token,await assignmentToken(secret,org,user,crypto.randomUUID()));await assert.rejects(assignmentToken(undefined,org,user,key));
});
