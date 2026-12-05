import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseRequest } from "../lib/client/request";
import { HomeScreen, RequestScreen, ShipmentScreen, TeamScreen } from "../app/portal/surfaces";

const key = randomUUID();
const basic = { submissionKey:key, reference:"PO-019", requestType:"quote", service:"bulk", origin:"Cape Town",
  destination:"Paarl", cargo:"Synthetic cargo", requestedDate:"2026-12-08", deadlineKind:"date_only", deadlineDate:"2026-12-09" };
const parse = (fields: Record<string,unknown>) => parseRequest((key)=>fields[key]);
test("Structured quotes, bookings and changes validate dates and required shipping fields",()=>{
  assert.equal(parse(basic)?.payload.deadlineTime, null);
  assert.equal(parse({ ...basic, requestedDate:"2026-02-30" }), null);
  assert.equal(parse({ ...basic, deadlineDate:"2026-12-01" }), null);
  assert.equal(parse({ ...basic, requestedDate:49 }), null);
  assert.equal(parse({ ...basic, requestType:"toString" }), null);
  assert.equal(parse({ ...basic, requestType:"booking", service:"containerised" }), null);
  assert.equal(parse({ ...basic, requestType:"booking", service:"reefer", containerCount:"2", containerSize:"40" })?.payload.containerCount, 2);
  assert.equal(parse({ ...basic, deadlineKind:"time_given", deadlineTime:"24:00" }), null);
  assert.equal(parse({ ...basic, deadlineKind:"time_given", deadlineTime:"13:00" })?.payload.deadlineTime, "13:00");
  assert.equal(parse({ ...basic, requestType:"change", jobId:key, notes:"New delivery entrance" })?.payload.jobId, key);
  assert.equal(parse({ ...basic, requestType:"change", jobId:"other", notes:"New delivery entrance" }), null);
  assert.equal(parse({ ...basic, requestType:"change", jobId:key, notes:"Short" }), null);
});
test("Portal surfaces use scoped requests, guarded team controls and named-confirmation states",()=>{
  const identity = { displayName:"Harbourline Fresh",role:"client_admin" };
  const viewer = { ...identity,role:"client_viewer" };
  const job = { id:key, reference:"JOB-2041", status:"dispatched", direction:"domestic", service:"bulk", confirmed_eta:"2026-12-08T12:30:00Z" };
  const action = async()=>({ message:"Saved" });
  const home = renderToStaticMarkup(createElement(HomeScreen,{ identity:viewer,jobs:[job],requests:[] }));
  assert.match(home,/ETA not confirmed yet/);
  assert.doesNotMatch(home,/Request work|href="\/portal\/team"/);
  const shipment = renderToStaticMarkup(createElement(ShipmentScreen,{ identity,job:{...job,eta_confirmed_by:"Coordinator A. Jacobs"},updates:[],documents:[{id:key,display_name:"Delivery note"}] }));
  assert.match(shipment,/Confirmed by Coordinator A. Jacobs/);
  assert.match(shipment,/Download Delivery note/);
  const request = renderToStaticMarkup(createElement(RequestScreen,{ identity,action,jobs:[],submissionKey:key }));
  assert.match(request,/No deadline/);
  assert.match(request,/Sending a request does not book a shipment/);
  const team = renderToStaticMarkup(createElement(TeamScreen,{ identity,action,members:[],invites:[{id:key,email:"synthetic@example.invalid",role:"client_viewer",status:"pending",delivery_state:"failed"}] }));
  assert.match(team,/Delivery failed/);
  assert.doesNotMatch(team,/value="staff"/);
});
