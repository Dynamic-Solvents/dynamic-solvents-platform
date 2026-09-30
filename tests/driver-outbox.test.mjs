import assert from "node:assert/strict";
import test from "node:test";
import {flushReports} from "../public/driver/outbox.mjs";
const row=(id,grantId="a")=>({report:{id,grantId},state:"pending",proof:{base64:"proof"},queuedAt:`2026-09-22T12:00:0${id}Z`});
test("lost response retains stable identifier and proof; acknowledged retry removes local file",async()=>{
  let stored=row("1");const sent=[];
  await flushReports([stored],"a",async(body)=>{sent.push(body.report.id);throw new Error("network");},async(v)=>{stored=v;});
  assert.equal(stored.state,"pending");assert.ok(stored.proof);
  await flushReports([stored],"a",async(body)=>{sent.push(body.report.id);return {ok:true};},async(v)=>{stored=v;});
  assert.deepEqual(sent,["1","1"]);assert.equal(stored.state,"synced");assert.equal(stored.proof,null);
});
test("denied replay stops subsequent sends and never routes old assignment reports to new access",async()=>{
  const saved=[],sent=[];
  await flushReports([row("1"),row("2"),row("3","b")],"a",async(body)=>{sent.push(body.report.id);return {ok:false,status:403,error:"Revoked"};},async(v)=>saved.push(v));
  assert.deepEqual(sent,["1"]);assert.equal(saved[0].state,"failed");assert.ok(saved[0].proof);
  sent.length=0;
  await flushReports([row("1")],"b",async(body)=>{sent.push(body.report.id);return {ok:true};},async()=>{});
  assert.equal(sent.length,0);
});
