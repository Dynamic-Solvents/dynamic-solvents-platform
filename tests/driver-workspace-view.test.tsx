import test from "node:test";
import assert from "node:assert/strict";
import {renderToStaticMarkup} from "react-dom/server";
import {register} from "node:module";
import type {AssignmentTask} from "../app/assignments/AssignmentList";
register("./support/css-loader.mjs",import.meta.url);
const {AssignmentList}=await import("../app/assignments/AssignmentList");
import {nextDriverStop,operationsContactHref,reportDestination} from "../lib/operations/driver-view";
import {reportIntent} from "../public/driver/report-intent.mjs";
const stops=[{id:"one",name:"Origin",address:"Origin address",type:"pickup",progressStatus:"completed"},{id:"two",name:"Delivery",address:"Delivery address",type:"delivery",progressStatus:"planned"}];
test("Driver next stop follows operational confirmation, and URL intents never submit or select foreign stops",()=>{
 assert.equal(nextDriverStop(stops)?.id,"two");assert.equal(nextDriverStop(stops.map(stop=>({...stop,progressStatus:"completed"}))),null);
 assert.deepEqual(reportIntent("?action=arrived&stop=two",{stops}),{kind:"arrived",stopId:"two"});assert.equal(reportIntent("?action=arrived&stop=foreign",{stops}),null);assert.equal(reportIntent("?action=arrived&assignment=A",{stops,grantId:"B"}),null);assert.deepEqual(reportIntent("?action=arrived&assignment=A&stop=two",{stops,grantId:"A"}),{kind:"arrived",stopId:"two"});assert.equal(reportIntent("?action=dispatch",{stops}),null);
 assert.match(reportDestination("arrived","two"),/action=arrived&stop=two/);assert.throws(()=>reportDestination("dispatch"));
 assert.equal(operationsContactHref("javascript:alert(1)"),null);assert.equal(operationsContactHref("+27 82 123 4567"),"tel:+27821234567");assert.equal(operationsContactHref("office@example.test"),"mailto:office@example.test");
});
test("selected Driver detail renders meaningful current work, route, actions and review states without private source fields",()=>{
 const task:AssignmentTask={grantId:"grant",reference:"DS-TEST",movementStatus:"dispatched",instructions:"Assigned safe instructions",operationsContact:"+27821234567",cargoSummary:"Ten drums",cargoItems:[{name:"Drums",quantity:10,unit:"units"}],stops,reports:[{id:"report",kind:"completion",review:"pending",scan:"quarantined",hasProof:true,observedAt:"2026-10-18T10:00:00Z"}]};
 const html=renderToStaticMarkup(<AssignmentList assignments={[{id:"grant",reference:"DS-TEST",vehicle:"Vehicle",assigneeType:"driver",expiresAt:"2026-10-20T10:00:00Z"}]} initialTask={Object.assign(task,{internalRate:123,rawGps:"private-coordinate"})}/>);
 for(const text of ["Current work","Next stop","Delivery address","Handover quantities","Assigned safe instructions","Report arrival","Report a problem","Reports &amp; proof","pending","Submission queue"])assert.ok(html.includes(text),text);
 assert.equal(html.includes("private-coordinate"),false);assert.equal(html.includes("internalRate"),false);assert.equal(html.includes("All stops confirmed complete"),false);
});
