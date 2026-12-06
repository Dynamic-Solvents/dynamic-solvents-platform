import assert from "node:assert/strict";
import test from "node:test";
import { outsourcingToken,outsourcingTokenHash,outsourcingOrigin } from "../lib/operations/outsourcing-links.mjs";
import { processOutsourcingDelivery,outsourcingEmail } from "../lib/operations/outsourcing-delivery.mjs";
const env={OUTSOURCING_LINK_SECRET:"1".repeat(64),EMAIL_PROVIDER_API_KEY:"test-provider-key",EMAIL_FROM:"notifications@notify.dynamicsolvents.co.za",NEXT_PUBLIC_PORTAL_URL:"https://portal.example.test"};
const id="11111111-1111-4111-8111-111111111111",linkKey="22222222-2222-4222-8222-222222222222";
async function fixture(kind="offer") {
 const token=await outsourcingToken(env.OUTSOURCING_LINK_SECRET,kind,linkKey);
 const payload={kind,linkKey,tokenHash:await outsourcingTokenHash(token),to:"partner@example.test",recipientName:"Contact",expiresAt:"2026-10-20T07:00:00Z",terms:kind==="offer"?{shipmentReference:"DS-1",revision:1,scope:"Reviewed route",amountMinor:480000,currency:"ZAR",requestedPickup:"2026-10-19T07:00:00Z"}:{shipmentReference:"DS-1"}};
 const calls=[];
 const client={rpc:async(name,args)=>{calls.push({name,args});return{name,data:name==="claim_outsourcing_delivery"?[{id,lease_token:linkKey,attempt_count:1}]:name==="outsourcing_delivery_payload"?payload:true,error:null};}};
 return{client,payload,calls,token};
}
test("commercial and execution capabilities differ, reproduce only with the same secret, and require an HTTPS origin",async()=>{
 const commercial=await outsourcingToken(env.OUTSOURCING_LINK_SECRET,"offer",linkKey),execution=await outsourcingToken(env.OUTSOURCING_LINK_SECRET,"execution",linkKey);
 assert.match(commercial,/^[a-f0-9]{64}$/);assert.notEqual(commercial,execution);assert.equal(commercial,await outsourcingToken(env.OUTSOURCING_LINK_SECRET,"offer",linkKey));
 assert.notEqual(commercial,await outsourcingToken("2".repeat(64),"offer",linkKey));
 await assert.rejects(outsourcingToken("weak","offer",linkKey));
 for(const url of ["http://portal.example.test","https://user:password@portal.example.test","https://portal.example.test/path","https://portal.example.test/?token=x"])assert.throws(()=>outsourcingOrigin(url));
});
test("delivery validates configuration before claiming any database work",async()=>{
 const f=await fixture();for(const override of [{OUTSOURCING_LINK_SECRET:""},{EMAIL_PROVIDER_API_KEY:""},{EMAIL_FROM:"bad\r\nemail"},{NEXT_PUBLIC_PORTAL_URL:"http://portal.example.test"}])await assert.rejects(processOutsourcingDelivery({client:f.client,env:{...env,...override},fetchImpl:async()=>{throw new Error("Must not send");}}));
 assert.equal(f.calls.length,0);
});
test("provider retry uses identical content and idempotency key; acceptance is distinct from partner response",async()=>{
 const f=await fixture(),requests=[];
 const fetcher=async(url,options)=>{requests.push({url,options});if(requests.length===1)throw new Error("Lost network response");return new Response(JSON.stringify({id:"provider-1"}),{status:200});};
 assert.equal((await processOutsourcingDelivery({client:f.client,env,fetchImpl:fetcher})).pending,1);
 assert.equal((await processOutsourcingDelivery({client:f.client,env,fetchImpl:fetcher})).sent,1);
 assert.deepEqual(requests[0],requests[1]);
 assert.equal(f.calls[0].args.p_limit,5);
 const message=JSON.parse(requests[0].options.body);assert.ok(message.text.includes("/partner-offer#"));assert.ok(message.text.includes("4800")||message.text.includes("4 800")||message.text.includes("4,800"));
 const finishes=f.calls.filter(call=>call.name==="finish_outsourcing_delivery");assert.equal(finishes[0].args.p_sent,false);assert.equal(finishes[1].args.p_sent,true);assert.ok(!f.calls.some(call=>call.name==="respond_outsourcing_offer"));
});
test("key changes and invalidated offers never send a mismatched or obsolete credential",async()=>{
 const f=await fixture();let sends=0;
 const result=await processOutsourcingDelivery({client:f.client,env:{...env,OUTSOURCING_LINK_SECRET:"2".repeat(64)},fetchImpl:async()=>{sends++;return new Response();}});
 assert.equal(sends,0);assert.equal(result.review,1);
 const original=f.client.rpc;f.client.rpc=async(name,args)=>name==="outsourcing_delivery_payload"?{data:null,error:{code:"23514"}}:original(name,args);
 await processOutsourcingDelivery({client:f.client,env,fetchImpl:async()=>{sends++;return new Response();}});assert.equal(sends,0);
});
test("execution mail excludes commercial terms and uses the one-time reporting path",async()=>{
 const f=await fixture("execution"),message=outsourcingEmail(f.payload,env.NEXT_PUBLIC_PORTAL_URL,f.token);
 assert.ok(message.text.includes("/driver/#"));assert.ok(!message.text.includes("480000"));assert.ok(!message.text.includes("Partner transport cost"));assert.ok(!message.text.includes("Reviewed route"));
});
test("permanent provider rejection and unidentifiable acceptance require review",async()=>{
 for(const response of [new Response("rejected",{status:400}),new Response("{}",{status:200})]){
  const f=await fixture();const result=await processOutsourcingDelivery({client:f.client,env,fetchImpl:async()=>response});assert.equal(result.review,1);assert.equal(result.sent,0);
 }
});
test("a lost database finish acknowledgement is surfaced without claiming delivery success",async()=>{
 const f=await fixture(),original=f.client.rpc;f.client.rpc=async(name,args)=>name==="finish_outsourcing_delivery"?{data:false,error:null}:original(name,args);
 const result=await processOutsourcingDelivery({client:f.client,env,fetchImpl:async()=>new Response(JSON.stringify({id:"provider-1"}),{status:200})});assert.equal(result.sent,0);assert.equal(result.leaseLost,1);
});
