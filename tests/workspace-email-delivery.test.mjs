import assert from "node:assert/strict";
import test from "node:test";
import { processWorkspaceEmail,workspaceEmail } from "../lib/operations/workspace-email-delivery.mjs";
const env={NEXT_PUBLIC_PORTAL_URL:"https://portal.example.test",EMAIL_FROM:"no-reply@dynamicsolvents.co.za",EMAIL_PROVIDER_API_KEY:"intercepted-test-key"};
const item={id:crypto.randomUUID(),lease_token:crypto.randomUUID(),attempt_count:1};
function client({cancelled=false,bound=true}={}){const calls=[];return {calls,rpc:async(name,args)=>{calls.push({name,args});return {data:name==="claim_workspace_email"?[item]:name==="workspace_email_payload"?cancelled?{cancelled:true}:{to:"client@example.test",workspace:"client",kind:"client_update"}:name==="bind_workspace_email_body"?bound:true,error:null};}};}
test("invalid email configuration fails before queue claims",async()=>{const db=client();await assert.rejects(processWorkspaceEmail({client:db,env:{...env,EMAIL_FROM:"unverified@example.test"}}));assert.equal(db.calls.length,0);});
test("email retry preserves exact provider body and idempotency key without carrying shipment facts",async()=>{
 const db=client(),requests=[];const fetchImpl=async(url,options)=>{requests.push({url,...options});return new Response(JSON.stringify({id:"provider-receipt"}),{status:200});};
 assert.equal((await processWorkspaceEmail({client:db,env,fetchImpl})).sent,1);await processWorkspaceEmail({client:db,env,fetchImpl});
 assert.equal(requests[0].body,requests[1].body);assert.equal(requests[0].headers["Idempotency-Key"],requests[1].headers["Idempotency-Key"]);assert.equal(db.calls.filter(c=>c.name==="bind_workspace_email_body")[0].args.p_hash,db.calls.filter(c=>c.name==="bind_workspace_email_body")[1].args.p_hash);
 assert.ok(JSON.parse(requests[0].body).text.includes("/notifications/client"));assert.ok(!requests[0].body.includes("cargo"));
});
test("withdrawn entitlement cancels and changed body requires review without sending",async()=>{
 for(const options of [{cancelled:true},{bound:false}]){const db=client(options);const result=await processWorkspaceEmail({client:db,env,fetchImpl:()=>{throw new Error("Must not send");}});assert.equal(options.cancelled?result.cancelled:result.review,1);}
});
test("provider uncertainty is not reported as delivery; permanent rejection needs review",async()=>{
 for(const response of [new Response("{}",{status:200}),new Response("",{status:422})]){const db=client();const result=await processWorkspaceEmail({client:db,env,fetchImpl:async()=>response});assert.equal(result.sent,0);assert.equal(result.review,1);}
 const mail=workspaceEmail({to:"driver@example.test",workspace:"driver",kind:"driver_assignment"},env.NEXT_PUBLIC_PORTAL_URL);assert.ok(mail.text.includes("/notifications/driver"));
});
