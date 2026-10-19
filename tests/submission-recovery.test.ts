import test from "node:test";
import assert from "node:assert/strict";
import { recoveryStorageKey,restoreCommand,confirmedCommandResult } from "../lib/operations/submission-recovery";
test("durable retry retains exact original key/body and rejects identity, endpoint and age changes",()=>{
 const scope={userId:crypto.randomUUID(),organizationId:crypto.randomUUID(),scope:"movement:123",endpoint:"/api/operations/movements",method:"POST"};
 const value={version:1,...scope,key:crypto.randomUUID(),body:JSON.stringify({expectedVersion:2,stops:["original"]}),createdAt:1000},raw=JSON.stringify(value);
 assert.deepEqual(restoreCommand(raw,scope,2000),value);assert.equal(restoreCommand(null,scope),null);
 assert.throws(()=>restoreCommand(raw,{...scope,userId:crypto.randomUUID()},2000),/safely restored/);assert.throws(()=>restoreCommand(raw,{...scope,endpoint:"/api/operations/jobs"},2000));assert.throws(()=>restoreCommand(raw,scope,86401001));assert.throws(()=>restoreCommand("corrupt",scope,2000));
 assert.notEqual(recoveryStorageKey(scope.userId,scope.organizationId,scope.scope),recoveryStorageKey("another",scope.organizationId,scope.scope));
});

test("only durable resource receipts confirm a retry; legacy staff paths are narrowly allowlisted",()=>{
 const id=crypto.randomUUID();assert.equal(confirmedCommandResult({id,replayed:true}),true);assert.equal(confirmedCommandResult({job:{id},replayed:false}),true);
 for(const value of [{ok:true},{id},{id:"fake",replayed:true},{error:"unconfirmed"},null])assert.equal(confirmedCommandResult(value),false);
 const expected={userId:crypto.randomUUID(),organizationId:crypto.randomUUID(),scope:"staff-change",endpoint:"/api/staff/access",method:"PATCH"};const stored=JSON.stringify({version:1,...expected,key:crypto.randomUUID(),body:"{}",createdAt:1000});assert.ok(restoreCommand(stored,expected,2000));
 const other={...expected,endpoint:"/api/staff/other"};assert.throws(()=>restoreCommand(JSON.stringify({...JSON.parse(stored),endpoint:other.endpoint}),other,2000));
});
