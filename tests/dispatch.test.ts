import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DispatchBoard } from "../app/staff/dispatch/DispatchBoard";
import { canApproveDispatch,dispatchIntent,dispatchBlockers,dispatchDenial,type DispatchCard } from "../lib/operations/dispatch";

const card:DispatchCard={id:"synthetic",sequence_number:1,status:"ready",movement_version:2,job_version:3,
  job_number:"WO-2041",owner:"A. Jacobs",backup:"L. Mokoena",vehicle_reference:"DS-04",readiness:{missing:[],assigned:true}};
test("readiness is visible, with no override and only authorised actions",()=>{
  for(const [role,level,allowed] of [["admin","aal1",false],["admin","aal2",true],["ops_controller","aal1",true],
    ["director","aal2",false],["staff","aal2",false],["driver","aal2",false],["client_admin","aal2",false],["client_viewer","aal2",false]] as const){
    assert.equal(canApproveDispatch(role,level),allowed);
    assert.equal(dispatchIntent(card,role,level),allowed?"dispatch":null);
  }
  const locked:DispatchCard={...card,readiness:{missing:["customs_cleared","carrier_release"],assigned:false}};
  assert.deepEqual(dispatchBlockers(locked),["Customs cleared","Carrier release received and reviewed","Current vehicle and driver assignment"]);
  assert.equal(dispatchIntent(locked,"admin","aal2"),null);
  assert.equal(dispatchIntent({...card,status:"planned"},"ops_controller","aal1"),"mark_ready");
  assert.equal(dispatchIntent({...card,status:"dispatched"},"admin","aal2"),null);
  assert.equal(dispatchIntent({...card,readiness:null},"admin","aal2"),null);
  assert.match(dispatchDenial("stale").message,/changed/);
  assert.equal(dispatchDenial("forbidden").status,403);
  const view=renderToStaticMarkup(createElement(DispatchBoard,{cards:[locked],role:"admin",level:"aal2",action:async()=>({ok:true,message:"Saved"})}));
  assert.match(view,/Customs cleared/);
  assert.match(view,/Before this truck can roll/);
  assert.doesNotMatch(view,/Dispatch movement|override/i);
});
