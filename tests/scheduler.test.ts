import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { ENQUIRY_CRON,runEnquiryTick,type EnquirySchedulerEnv } from "../worker/enquiry-scheduler";
import type { WorkerClient } from "../supabase/functions/_shared/notification-worker";

const env:EnquirySchedulerEnv={ENQUIRY_CRON_ENABLED:"1",EMAIL_PROVIDER_API_KEY:"synthetic-test-key",
  EMAIL_FROM:"no-reply@dynamicsolvents.co.za",NEXT_PUBLIC_PORTAL_URL:"https://workspace.example.invalid"};

function simulated(ready:boolean,withRows:boolean){
  const calls:string[]=[];
  const mail:RequestInit[]=[];
  const enquiry=randomUUID();
  const escalation={id:randomUUID(),enquiry_id:enquiry,organization_id:randomUUID(),level:2,user_id:randomUUID(),lease_token:randomUUID()};
  const initial={id:randomUUID(),enquiry_id:enquiry,recipient:"info@dynamicsolvents.co.za",kind:"contact",subject:"Not for email",lease_token:randomUUID()};
  const customer={...initial,id:randomUUID(),recipient:"fixture@example.invalid",lease_token:randomUUID()};
  const client:WorkerClient={
    rpc:async(name)=>{
      calls.push(name);
      switch(name){
        case "wp6_enquiry_scheduler_ready":return {data:ready,error:null};
        case "escalate_due_enquiries":return {data:withRows?1:0,error:null};
        case "claim_enquiry_notifications":return {data:withRows?[initial]:[],error:null};
        case "claim_customer_enquiry_confirmations":return {data:withRows?[customer]:[],error:null};
        case "claim_wp6_enquiry_escalation":return {data:withRows?[escalation]:[],error:null};
        default:return {data:true,error:null};
      }
    },
    from:()=>{throw new Error("No unscoped table lookup");},
    auth:{admin:{getUserById:async(id)=>{
      assert.equal(id,escalation.user_id);
      return {data:{user:{email:"duty@example.invalid"}},error:null};
    }}},
  };
  const send:typeof fetch=async(url,init)=>{
    assert.equal(String(url),"https://api.resend.com/emails");
    assert.ok(init);mail.push(init);
    return Response.json({id:"synthetic-provider-receipt"});
  };
  return {client,send,calls,mail,enquiry,escalation};
}

test("only the configured 5-minute Cloudflare event can run, and it refuses concurrent legacy cron",async()=>{
  const sandbox=simulated(false,true);
  assert.equal(ENQUIRY_CRON,"*/5 * * * *");
  assert.equal((await runEnquiryTick("0 * * * *",env,sandbox)).state,"disabled");
  assert.equal((await runEnquiryTick(ENQUIRY_CRON,{...env,ENQUIRY_CRON_ENABLED:"0"},sandbox)).state,"disabled");
  assert.deepEqual(sandbox.calls,[]);
  assert.equal((await runEnquiryTick(ENQUIRY_CRON,env,sandbox)).state,"handoff_not_ready");
  assert.deepEqual(sandbox.calls,["wp6_enquiry_scheduler_ready"]);
  assert.equal(sandbox.mail.length,0);
  const config=readFileSync(new URL("../vite.config.ts",import.meta.url),"utf8");
  const entry=readFileSync(new URL("../worker/index.ts",import.meta.url),"utf8");
  assert.ok(config.includes('triggers: { crons: ["*/5 * * * *"] }'));
  assert.match(entry,/async scheduled\(event:/);
});

test("scheduled tick uses committed outboxes and never invokes mail when no enqueue committed",async()=>{
  const failedInsert=simulated(true,false);
  assert.deepEqual(await runEnquiryTick(ENQUIRY_CRON,env,failedInsert),{state:"ran",processed:0,failed:0});
  assert.deepEqual(failedInsert.calls,[
    "wp6_enquiry_scheduler_ready","escalate_due_enquiries","claim_customer_enquiry_confirmations",
    "claim_enquiry_notifications","claim_wp6_enquiry_escalation",
  ]);
  assert.equal(failedInsert.mail.length,0);
  const committed=simulated(true,true);
  assert.deepEqual(await runEnquiryTick(ENQUIRY_CRON,env,committed),{state:"ran",processed:1,failed:0});
  assert.equal(committed.mail.length,3);
  assert.ok(committed.calls.indexOf("escalate_due_enquiries")<committed.calls.indexOf("claim_wp6_enquiry_escalation"));
  assert.ok(committed.calls.includes("finish_wp6_enquiry_escalation"));
  const delivery=committed.mail[2],body=JSON.parse(String(delivery.body));
  assert.deepEqual(body.to,["duty@example.invalid"]);
  assert.equal(new Headers(delivery.headers).get("Idempotency-Key"),`wp6-enquiry-${committed.escalation.id}`);
  assert.match(body.subject,/Duty director/);
  assert.doesNotMatch(JSON.stringify(committed.mail),/Not for email/);
});

test("safe outcome boundary records one event without running a scheduler or mailer", async (t) => {
  const { observeApi, observeTick } = await import("../worker/outcomes");
  const records: string[] = [];
  t.mock.method(console, "info", (entry: string) => records.push(entry));
  await observeApi("/api/enquiries", async () => new Response(null, { status: 201 }));
  assert.equal(records.length, 0);
  for (const state of ["disabled", "handoff_not_ready", "ran"] as const) {
    await observeTick(async () => ({ state, failed: 0 }));
  }
  await assert.rejects(observeTick(async () => ({ state: "ran", failed: 1 })), /queue errors/);
  const fail = async () => { throw new Error("private upstream detail"); };
  await assert.rejects(observeTick(fail), /^Error: Enquiry scheduler failed$/);
  await observeApi("/api/enquiries", async () => new Response("private", { status: 429 }));
  await observeApi("/api/careers/applications", fail);
  const events = records.map(line => JSON.parse(line));
  assert.deepEqual(events.map(e => [e.route, e.status, e.outcome]), [
    ["enquiry_scheduler", 204, "disabled"], ["enquiry_scheduler", 204, "handoff_not_ready"],
    ["enquiry_scheduler", 200, "ran"], ["enquiry_scheduler", 500, "queue_errors"],
    ["enquiry_scheduler", 500, "failed"], ["enquiries", 429, "error"], ["career_applications", 500, "error"],
  ]);
  for (const e of events) {
    assert.deepEqual(Object.keys(e).sort(), ["id", "outcome", "route", "status"]);
    assert.match(e.id, /^[a-f0-9-]{36}$/);
  }
  assert.equal(new Set(events.map(e => e.id)).size, events.length);
});
