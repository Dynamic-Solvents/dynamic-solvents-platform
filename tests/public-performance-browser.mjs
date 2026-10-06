import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import {writeFile} from 'node:fs/promises';
const proxyURL = process.env.SEO_BROWSER_PROXY ? new URL(process.env.SEO_BROWSER_PROXY) : null;
const proxy = proxyURL ? {server:proxyURL.origin,username:decodeURIComponent(proxyURL.username),password:decodeURIComponent(proxyURL.password)} : undefined;
const contextOptions = {ignoreHTTPSErrors:Boolean(proxyURL)};
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH || '/usr/bin/chromium',args:['--no-sandbox'],proxy});
const results=[];
const origin=process.env.SEO_CHECK_ORIGIN || 'http://localhost:8787';
const outputDirectory = process.env.SEO_CHECK_OUTPUT || '/workspace/outputs/dynamic-solvents-seo';
const token=['eyJhbGciOiJIUzI1NiJ9',Buffer.from(JSON.stringify({sub:'00000000-0000-4000-8000-000000000001',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url'),'test'].join('.');
try {
 for(const viewport of [{width:390,height:844},{width:1440,height:1000}]) {
  const context=await browser.newContext({...contextOptions,viewport}); const page=await context.newPage();const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
  await page.goto(origin,{waitUntil:'networkidle'});
  assert(!requests.some(u=>/InviteSessionHandoff|ScrollTrigger|\/gsap|\/api\/auth\/config|login-.*\.css/.test(u)), 'No initial authentication or decorative motion downloads');
  assert(await page.locator('h1').isVisible());
  await page.screenshot({path:`${outputDirectory}/phase2-home-${viewport.width}.png`});
  await page.mouse.wheel(0,500); await page.waitForTimeout(800);
  assert(requests.some(u=>u.includes('ScrollTrigger')),'Scrolling loads motion');
  for(const route of ['/services/containerised','/contact','/request-a-quote']) {
   assert.equal((await page.goto(origin+route,{waitUntil:'networkidle'})).status(),200);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false);
  }
  await page.goto(origin+'/services',{waitUntil:'networkidle'});
  await page.locator('main a[href="/services/containerised"]').first().click();await page.waitForURL('**/services/containerised');
  assert(await page.locator('nav[aria-label=Breadcrumb]').isVisible());
  assert.deepEqual(errors,[]); results.push({test:'public page and motion',viewport:viewport.width,passed:true});await context.close();
 }
 const reduced=await browser.newContext({...contextOptions,reducedMotion:'reduce'});const reducedPage=await reduced.newPage();const reducedRequests=[];
 reducedPage.on('request',r=>reducedRequests.push(r.url()));await reducedPage.goto(origin,{waitUntil:'networkidle'});await reducedPage.mouse.wheel(0,700);await reducedPage.waitForTimeout(600);assert(!reducedRequests.some(u=>/ScrollTrigger|\/gsap/.test(u)));await reduced.close();results.push({test:'reduced motion',passed:true});
 const saved=await browser.newContext(contextOptions);
 await saved.addInitScript(() => Object.defineProperty(navigator, 'connection', {value:Object.assign(new EventTarget(),{saveData:true}),configurable:true}));
 const savedPage=await saved.newPage(), savedRequests=[];
 savedPage.on('request',r=>savedRequests.push(r.url()));await savedPage.goto(origin+'/#public-main',{waitUntil:'networkidle'});await savedPage.mouse.wheel(0,600);await savedPage.waitForTimeout(600);
 assert.equal(new URL(savedPage.url()).hash,'#public-main');assert(!savedRequests.some(u=>/ScrollTrigger|\/gsap|\/api\/auth\/config|InviteSessionHandoff/.test(u)));assert(await savedPage.locator('h1').isVisible());
 await saved.close();results.push({test:'save-data and ordinary anchor',passed:true});
 for (const kind of ['contact','quote']) {
  const context=await browser.newContext(contextOptions), page=await context.newPage(), payloads=[];
  await page.route('**/api/enquiries',r=>{
   payloads.push(r.request().postDataJSON());
   return r.fulfill(payloads.length===1?{status:400,json:{ok:false,code:'VALIDATION_ERROR',fieldErrors:{name:'Test validation response'}}}:{json:{ok:true}});
  });
  await page.goto(origin+(kind==='contact'?'/contact':'/request-a-quote'),{waitUntil:'networkidle'});
  await page.locator(`[name="name"]`).fill('Performance test');await page.locator('[name="email"]').fill('performance-test@example.invalid');
  if(kind==='contact') await page.locator('[name="message"]').fill('This is a mocked browser verification, never sent to the company.');
  else {
   for(const [name,value] of Object.entries({company:'Test company',phone:'0218739008',cargo:'Test cargo',collection:'Test collection',delivery:'Test delivery',date:'2026-10-20'}))await page.locator(`[name="${name}"]`).fill(value);
   await page.locator('[name="serviceType"]').selectOption('Containerised delivery');await page.locator('[name="bonded"]').check();
  }
  await page.locator('[name="consent"]').check();await page.getByRole('button',{name:'Send enquiry',exact:true}).click();
  await page.getByRole('button',{name:'Full name: Test validation response'}).click();assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('name')),'name');
  await page.locator('[name="name"]').fill('Corrected performance test');await page.getByRole('button',{name:'Send enquiry',exact:true}).click();
  await page.getByRole('status').filter({hasText:'Thank you. Your enquiry has been received'}).waitFor();
  assert.equal(payloads.length,2);assert.equal(payloads[1].kind,kind);assert.equal(payloads[1].consent,true);assert.equal(payloads[1].idempotencyKey,payloads[0].idempotencyKey);
  if(kind==='quote'){assert.equal(payloads[1].serviceType,'Containerised delivery');assert.equal(payloads[1].bonded,true);}
  results.push({test:'mocked '+kind+' validation and submission',passed:true});await context.close();
 }
 for(const mode of ['invite','recovery','expired','retry','storage','chunk-error']) {
  const context=await browser.newContext(contextOptions); const page=await context.newPage();let configCalls=0;
  if(mode==='chunk-error') await page.route('**/assets/InviteSessionHandoff-*.js',r=>r.abort());
  await page.route('**/api/auth/config',async route=>{
   configCalls++; assert.equal(new URL(page.url()).hash,'','Tokens scrubbed before network');
   if(mode==='retry'&&configCalls===1) return route.fulfill({status:503,body:'unavailable'});
   await route.fulfill({json:{url:'https://auth.public-performance.invalid',publishableKey:'test-key'}});
  });
  await page.route('https://auth.public-performance.invalid/**',r=>r.fulfill({json:{id:'00000000-0000-4000-8000-000000000001',aud:'authenticated',role:'authenticated',email:'performance-test@example.invalid',created_at:'2026-01-01T00:00:00Z'}}));
  await page.route('**/api/auth/session',r=>r.fulfill({json:{authenticated:mode!=='storage'}}));
  await page.route(url=>url.pathname.startsWith('/login'),r=>r.fulfill({contentType:'text/html',body:'<h1>Test sign-in destination</h1>'}));
  const hash=mode==='expired'?'type=invite&error=access_denied&error_code=otp_expired':`type=${mode==='recovery'?'recovery':'invite'}&access_token=${token}&refresh_token=test-refresh`;
  await page.goto(origin+'/?utm_source=performance-test#'+hash);
  if(mode==='retry') {await page.getByText('The connection was interrupted. Try again while this page is open.').waitFor();assert(page.url().includes('?utm_source=performance-test'));await page.getByRole('button',{name:'Try again'}).click();}
  if(mode==='chunk-error') {await page.getByText('Once your connection is restored, reopen the original invitation or recovery link from your email.').waitFor();assert.equal(new URL(page.url()).hash,'');}
  else if(mode==='storage') {await page.getByText('Your browser did not keep the sign-in session.',{exact:false}).waitFor();assert.equal(new URL(page.url()).hash,'');}
  else {await page.waitForURL('**/login'+(mode==='expired'?'?error=link':mode==='recovery'?'/reset':'/setup'));}
  assert.equal(configCalls,['expired','chunk-error'].includes(mode)?0:mode==='retry'?2:1);results.push({test:'authentication '+mode,passed:true});await context.close();
 }
} finally {await browser.close();await writeFile(`${outputDirectory}/phase2-browser-check.json`,JSON.stringify(results,null,2));}
console.log(JSON.stringify(results));
