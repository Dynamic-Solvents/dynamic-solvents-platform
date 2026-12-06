import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
if(process.env.DS_LIVE_TESTS!=='1') throw new Error('Explicit authorised live-test flag required.');
const base='https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site';
const output=new URL('LIVE-INTAKE.json',import.meta.url);
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:'reduce'});
await context.addInitScript(()=>localStorage.setItem('ds.cookie-choice.v1',JSON.stringify({schemaVersion:1,noticeVersion:'2026-10-02-essential-only',choice:'acknowledged',expiresAt:Date.now()+15552000000})));
const previous=JSON.parse(await fs.readFile(output,'utf8').catch(()=>'{"results":[]}'));
const page=await context.newPage(); const results=[]; const errors=[];page.on('pageerror',e=>errors.push(e.message));
try {
 for(const kind of ['contact','quote']) {
  await page.goto(base+(kind==='contact'?'/contact':'/request-a-quote'),{waitUntil:'networkidle',timeout:60000});
  const form=page.locator('form.ps-'+kind+'-form');
  await form.locator('[name="name"]').fill('Dynamic Solvents release test');
  await form.locator('[name="email"]').fill('gerrardlewu@gmail.com');
  await form.locator('[name="company"]').fill('[TEST] Dynamic Solvents release QA');
  await form.locator('[name="consent"]').check();
  if(kind==='contact') await form.locator('[name="message"]').fill('[TEST] Authorised release verification. Synthetic enquiry only. No booking, quotation or customer action requested. Remove this exact fixture after persistence and retry checks.');
  else {
   await form.locator('[name="phone"]').fill('0218739008');
   await form.locator('[name="serviceType"]').selectOption('Break-bulk & consolidation');
   await form.locator('[name="cargo"]').fill('[TEST] Synthetic two-pallet cargo; no movement requested');
   await form.locator('[name="collection"]').fill('[TEST] Wellington, Western Cape, South Africa');
   await form.locator('[name="delivery"]').fill('[TEST] Cape Town, Western Cape, South Africa');
   await form.locator('[name="date"]').fill('2026-12-01');
   await form.locator('[name="notes"]').fill('[TEST] Authorised release verification only. No quote or booking requested. Remove exact fixture after verification.');
  }
  let reply,payload,status;
  const prior=previous.results.find(r=>r.kind===kind && r.responseStatus===201);
  if(prior && kind==='contact') {
   reply=prior.reply; status=prior.responseStatus;
   payload={kind,idempotencyKey:prior.idempotencyKey,name:'Dynamic Solvents release test',email:'gerrardlewu@gmail.com',company:'[TEST] Dynamic Solvents release QA',phone:'',consent:true,website:'',enquiryType:'General enquiry',message:'[TEST] Authorised release verification. Synthetic enquiry only. No booking, quotation or customer action requested. Remove this exact fixture after persistence and retry checks.'};
  } else {
   const responsePending=page.waitForResponse(r=>r.url()===base+'/api/enquiries'&&r.request().method()==='POST');
   await form.locator('[type="submit"]').click(); const response=await responsePending;
   reply=await response.json(); payload=response.request().postDataJSON(); status=response.status();
   await form.locator('.form-status.success').waitFor({state:'visible'});
  }
  results.push({kind,idempotencyKey:payload.idempotencyKey,responseStatus:status,reply,originalSubmissionReused:!!prior});
  await fs.writeFile(output,JSON.stringify({base,checkedAtUTC:new Date().toISOString(),results,errors,cleanup:'pending exact fixture cleanup'},null,2));
  assert.equal(status,201); assert.equal(reply.ok,true); assert.equal(reply.status,'queued');
  const duplicate=await page.evaluate(async payload=>{const r=await fetch('/api/enquiries',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});return{status:r.status,body:await r.json()};},payload);
  assert.equal(duplicate.status,201); assert.equal(duplicate.body.enquiryId,reply.enquiryId);
  // Conflict uses the same key and changed substantive content, before any retries.
  if(kind==='contact') {
   const conflict=await page.evaluate(async payload=>{const r=await fetch('/api/enquiries',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});return{status:r.status,body:await r.json()};},{...payload,message:payload.message+' Changed fixture.'});
   assert.equal(conflict.status,409); assert.equal(conflict.body.code,'IDEMPOTENCY_CONFLICT');
  }
  results.at(-1).duplicate='same enquiry ID'; results.at(-1).strictSuccess='rendered';
 }
 const anonymous=await page.evaluate(async()=>{const r=await fetch('/api/operations/enquiries');return r.status;}); assert.ok([401,403].includes(anonymous));
 assert.equal(errors.length,0,JSON.stringify(errors));
 await fs.writeFile(output,JSON.stringify({base,checkedAtUTC:new Date().toISOString(),results,anonymousStaffApi:anonymous,errors,cleanup:'pending exact fixture cleanup',delivery:'No shared production worker invoked; verify queue separately'},null,2));
 console.log(JSON.stringify({results,anonymousStaffApi:anonymous}));
} finally {await browser.close();}
