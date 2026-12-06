import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

// Browser-only fixtures hold real public RSC requests. They never replace pending/readiness,
// patch history, submit a form, touch a private route's APIs or contact an external service.
const base = process.env.DS_PUBLIC_PREVIEW ?? "http://127.0.0.1:4190";
const output = path.dirname(new URL(import.meta.url).pathname);
const results = [];
const errors = [];
const screenshots = path.join(output, "consent-loading-captures");
await fs.mkdir(screenshots, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const record = (name, evidence) => { results.push({ name, result: "passed", ...evidence }); console.log(`PASS ${name}`); };
const acknowledged = { schemaVersion: 1, noticeVersion: "2026-10-02-essential-only", choice: "acknowledged", expiresAt: Date.now() + 180 * 86400000 };

async function fresh({ width = 1440, height = 900, choice = acknowledged, reducedMotion = "no-preference", javaScriptEnabled = true, blockedStorage = false, saveData = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion, javaScriptEnabled });
  if (javaScriptEnabled) await context.addInitScript(({ choice, blockedStorage, saveData }) => {
    if (choice) localStorage.setItem("ds.cookie-choice.v1", JSON.stringify(choice));
    if (blockedStorage) {
      Storage.prototype.getItem = function() { throw new DOMException("Disabled storage", "SecurityError"); };
      Storage.prototype.setItem = function() { throw new DOMException("Disabled storage", "SecurityError"); };
    }
    if (saveData) {
      const connection = new EventTarget();
      connection.saveData = true;
      Object.defineProperty(navigator, "connection", { configurable: true, value: connection });
    }
  }, { choice, blockedStorage, saveData });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push({ url: page.url(), message: error.message }));
  await page.route("**/api/**", route => route.abort());
  // Production prefetch can make a page ready before the delayed click request.
  // Prevent viewport prefetch in this isolated fixture to test a genuinely cold
  // transition; leave the router and its real pending/readiness states intact.
  await page.route('**/*.rsc*', route => route.abort());
  await page.goto(base + "/", { waitUntil: "networkidle", timeout: 90000 });
  if (javaScriptEnabled) await page.waitForFunction(() => !!document.querySelector(".ps-navigation-enhanced"), { timeout: 10000 }).catch(() => {});
  return { context, page };
}

async function hold(page, pathname) {
  let request;
  let release;
  let reached;
  const gate = new Promise(resolve => { release = resolve; });
  const arrived = new Promise((resolve, reject) => {
    const deadline = setTimeout(() => reject(new Error(`No genuine RSC request reached ${pathname}`)), 15000);
    reached = () => { clearTimeout(deadline); resolve(); };
  });
  // vinext dev uses .rsc; a production Worker also serves dynamic RSC on
  // the destination URL. Hold both real request forms, including prefetch.
  const pattern = url => url.origin === new URL(base).origin && (url.pathname === pathname || url.pathname === pathname + '.rsc');
  await page.route(pattern, async route => {
    request = { url: route.request().url(), headers: route.request().headers() };
    reached();
    await gate;
    await route.continue().catch(() => {});
  });
  return { arrived, release: () => release(), request: () => request, pattern };
}

const pending = async page => page.locator("#public-site").getAttribute("data-public-pending");
const token = async page => page.locator("#public-site").getAttribute("data-public-pending-token");
const visibleLoader = page => page.locator(".ps-navigation-loading:not([hidden])");
const contact = page => page.locator('.ps-desktop-nav a[href="/contact"]');
const coverage = page => page.locator('.ps-desktop-nav a[href="/coverage"]');

const orbitTransform = page => page.locator('[data-loader-truck-orbit]').evaluate(el => getComputedStyle(el).transform);
async function fullSurface(page) {
  const layout = await visibleLoader(page).evaluate(el => {
    const box = el.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height, viewport: [innerWidth, innerHeight], parent: el.parentElement.tagName, inert: document.getElementById('public-site').inert, overflow: document.body.style.overflow, logo: el.querySelector('.ps-loader-logo').getAttribute('href'), road: getComputedStyle(el.querySelector('.ps-loader-road')).transform };
  });
  assert.deepEqual([layout.x,layout.y,layout.width,layout.height],[0,0,...layout.viewport]);
  assert.equal(layout.parent,'BODY'); assert.equal(layout.inert,true); assert.equal(layout.overflow,'hidden');
  assert.equal(layout.logo,'/dynamic-solvents-logo.png'); assert.equal(layout.road,'none');
  return layout;
}
async function released(page) {
  await page.waitForFunction(() => !document.getElementById('public-site')?.hasAttribute('data-public-pending'));
  assert.equal(await visibleLoader(page).count(),0);
  assert.equal(await page.locator('#public-site').evaluate(el => el.inert),false);
  assert.notEqual(await page.evaluate(() => document.body.style.overflow),'hidden');
}
try {
  for (const [width,height] of [[1440,900],[390,844],[844,390],[320,720]]) {
    const {context,page}=await fresh({width,height});
    const gate=await hold(page,'/contact');
    const link=width<1100 || height<=500 ? page.locator('.ps-footer-group a[href="/contact"]') : contact(page);
    await link.scrollIntoViewIfNeeded(); await link.click(); await gate.arrived;
    await page.waitForFunction(() => document.getElementById('public-site')?.dataset.publicPending==='true');
    await page.waitForTimeout(100); assert.equal(await visibleLoader(page).count(),0);
    await visibleLoader(page).waitFor({state:'visible'}); const layout=await fullSurface(page);
    await page.waitForTimeout(200); const first=await orbitTransform(page);
    await page.screenshot({path:path.join(screenshots,`pending-full-${width}x${height}-first.png`)});
    await page.waitForTimeout(850); const second=await orbitTransform(page); assert.notEqual(first,second);
    await page.screenshot({path:path.join(screenshots,`pending-full-${width}x${height}-orbit.png`)});
    if(width===1440) { await page.waitForTimeout(8100); await fullSurface(page); assert.equal(await pending(page),'true'); }
    gate.release(); await page.waitForFunction(() => document.getElementById('public-site')?.dataset.page==='contact');
    await released(page);
    record(`full pending viewport, genuine threshold, orbit and immediate release ${width}x${height}`,{layout,first,second,longPendingMs:width===1440?8100:0});
    await context.close();
  }
  {
    const {context,page}=await fresh(); const gate=await hold(page,'/coverage');
    await coverage(page).click(); await gate.arrived; await page.waitForTimeout(80);
    assert.equal(await visibleLoader(page).count(),0); gate.release();
    await page.waitForFunction(() => document.getElementById('public-site')?.dataset.page==='coverage'); await released(page);
    record('fast ready navigation skips branding',{heldMs:80}); await context.close();
  }
  {
    const {context,page}=await fresh(); const first=await hold(page,'/contact'); const second=await hold(page,'/coverage');
    await contact(page).click(); await first.arrived; const firstToken=await token(page);
    // Rapid second intent precedes the inert full-screen surface.
    await coverage(page).click(); await second.arrived;
    await page.waitForFunction(old => document.getElementById('public-site')?.dataset.publicPendingToken!==old,firstToken);
    const secondToken=await token(page); first.release(); await page.waitForTimeout(200);
    assert.equal(await token(page),secondToken); assert.equal(await pending(page),'true');
    second.release(); await page.waitForFunction(() => document.getElementById('public-site')?.dataset.page==='coverage'); await released(page);
    record('rapid cross-Link reversal retains latest owner',{firstToken,secondToken}); await context.close();
  }
  {
    const {context,page}=await fresh();
    // Give browser Back a real prior public document rather than the fresh context's about:blank.
    await page.goto(base+'/about',{waitUntil:'networkidle'});
    await page.goto(base+'/',{waitUntil:'networkidle'});
    const gate=await hold(page,'/contact');
    await contact(page).click(); await gate.arrived; await visibleLoader(page).waitFor({state:'visible'});
    const y=await page.evaluate(() => scrollY); await page.goBack({waitUntil:'domcontentloaded'});
    await released(page); assert.equal(await page.evaluate(() => scrollY),y);
    gate.release(); await page.waitForTimeout(200);
    assert.equal(new URL(page.url()).pathname,'/about'); assert.equal(await visibleLoader(page).count(),0);
    record('browser Back cancels pending and releases inert/scroll',{scrollY:y}); await context.close();
  }
  for (const preferences of [{reducedMotion:'reduce'},{saveData:true}]) {
    const {context,page}=await fresh(preferences); const gate=await hold(page,'/contact');
    await contact(page).click(); await gate.arrived; await visibleLoader(page).waitFor({state:'visible'}); await fullSurface(page);
    assert.equal(await visibleLoader(page).getAttribute('data-motion'),'static');
    const first=await orbitTransform(page); await page.waitForTimeout(400); assert.equal(await orbitTransform(page),first);
    gate.release(); await page.waitForFunction(() => document.getElementById('public-site')?.dataset.page==='contact'); await released(page);
    record(preferences.saveData?'save-data static full-screen status':'reduced-motion static full-screen status',{}); await context.close();
  }
  {
    const {context,page}=await fresh(); const gate=await hold(page,'/contact');
    await contact(page).click(); await gate.arrived; await visibleLoader(page).waitFor({state:'visible'});
    await page.emulateMedia({reducedMotion:'reduce'});
    await page.waitForFunction(() => document.querySelector('.ps-navigation-loading')?.dataset.motion==='static');
    assert.equal(await page.locator('[data-loader-truck-orbit]').evaluate(el => getComputedStyle(el).animationName),'none');
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.waitForFunction(() => document.querySelector('.ps-navigation-loading')?.dataset.motion==='orbit');
    // A document visibility fixture changes only the decorative pause signal.
    await page.evaluate(() => { Object.defineProperty(document,'hidden',{configurable:true,value:true}); document.dispatchEvent(new Event('visibilitychange')); });
    assert.equal(await page.locator('[data-loader-truck-orbit]').evaluate(el => getComputedStyle(el).animationPlayState),'paused');
    gate.release(); await page.waitForFunction(() => document.getElementById('public-site')?.dataset.page==='contact'); await released(page);
    record('live preferences and hidden document pause',{fixture:'visibility signal only; real pending preserved'}); await context.close();
  }
  for (const width of [1440,390,320]) {
    const {context,page}=await fresh({width,height:width===1440?900:844,choice:null});
    const notice=page.locator('.ps-cookie-notice');
    // Timers derive from the first enhanced/readable frame; initial requests are already ready.
    await page.waitForTimeout(3000); assert.equal(await notice.count(),0,'absent before five-second deadline');
    await notice.waitFor({state:'visible'});
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.ps-cookie-notice')).opacity==='1');
    const box=await notice.boundingBox(); if(width===390) assert.ok(box.height>=190 && box.height<=220,JSON.stringify(box));
    const sizes=await notice.locator('.ps-cookie-choice').evaluateAll(bs => bs.map(b=>({width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height})));
    assert.equal(sizes[0].width,sizes[1].width); assert.ok(sizes.every(s=>s.height>=44));
    await page.screenshot({path:path.join(screenshots,`cookie-notice-${width}.png`)});
    await notice.locator('[data-cookie-settings]').click(); await page.locator('.ps-cookie-settings').waitFor({state:'visible'});
    assert.equal(await notice.isVisible(),false); await page.locator('.ps-cookie-essential summary').click();
    await page.screenshot({path:path.join(screenshots,`cookie-settings-${width}.png`)});
    await page.keyboard.press('Escape'); assert.equal(await page.locator('.ps-cookie-settings').getAttribute('open'),null);
    assert.equal(await page.evaluate(() => !!document.activeElement?.hasAttribute('data-cookie-settings')),true);
    await notice.waitFor({state:'visible'}); await notice.locator('.ps-cookie-choice').nth(width===1440?0:1).click();
    await notice.waitFor({state:'detached'}); const saved=await page.evaluate(() => JSON.parse(localStorage.getItem('ds.cookie-choice.v1')));
    assert.deepEqual(Object.keys(saved).sort(),['choice','expiresAt','noticeVersion','schemaVersion']);
    assert.equal(saved.noticeVersion,'2026-10-02-essential-only'); assert.ok(saved.expiresAt>Date.now()+179*86400000);
    await page.locator('.ps-footer [data-cookie-settings]').click(); await page.locator('.ps-cookie-settings').waitFor({state:'visible'});
    await page.keyboard.press('Escape'); await page.reload({waitUntil:'networkidle'}); await page.waitForTimeout(5300);
    assert.equal(await page.locator('.ps-cookie-notice').count(),0);
    record(`five-second compact notice and unchanged saved choices ${width}px`,{box,sizes,choice:saved.choice}); await context.close();
  }
  {
    const {context,page}=await fresh({choice:null});
    await page.locator('.ps-footer [data-cookie-settings]').click();
    await page.locator('.ps-cookie-settings').waitFor({state:'visible'}); assert.equal(await page.locator('.ps-cookie-notice').count(),0);
    await page.keyboard.press('Escape'); const gate=await hold(page,'/contact');
    await contact(page).click(); await gate.arrived; gate.release();
    await page.waitForFunction(() => document.getElementById('public-site')?.dataset.page==='contact');
    await page.waitForTimeout(4200); await page.locator('.ps-cookie-notice').waitFor({state:'visible',timeout:2000});
    record('manual preferences before deadline and shared internal-navigation deadline',{}); await context.close();
  }
  {
    const {context,page}=await fresh({width:390,height:844,choice:null});
    await page.locator('.ps-mobile-menu>summary').click(); await page.waitForTimeout(5500);
    assert.equal(await page.locator('.ps-cookie-notice').isVisible(),false); await page.keyboard.press('Escape');
    await page.locator('.ps-cookie-notice').waitFor({state:'visible'});
    record('menu defers notice until closed without resetting deadline',{}); await context.close();
  }
  {
    const {context,page}=await fresh({choice:null}); const gate=await hold(page,'/contact');
    await contact(page).click(); await gate.arrived; await visibleLoader(page).waitFor({state:'visible'}); await page.waitForTimeout(5500);
    assert.equal(await page.locator('.ps-cookie-notice').isVisible(),false); gate.release();
    await page.waitForFunction(() => document.getElementById('public-site')?.dataset.page==='contact');
    await page.locator('.ps-cookie-notice').waitFor({state:'visible',timeout:1500});
    record('loader defers notice and actual ready route restores overdue notice',{}); await context.close();
  }
  {
    const {context,page}=await fresh({choice:null,blockedStorage:true}); await page.locator('.ps-cookie-notice').waitFor({state:'visible'});
    await page.locator('.ps-cookie-notice .ps-cookie-choice').nth(1).click(); await page.locator('.ps-cookie-notice').waitFor({state:'detached'});
    const gate=await hold(page,'/contact'); await page.evaluate(() => window.__qaCookieDocument='original'); await contact(page).click(); await gate.arrived; gate.release();
    await page.waitForFunction(() => document.getElementById('public-site')?.dataset.page==='contact');
    assert.equal(await page.evaluate(() => window.__qaCookieDocument),'original'); assert.equal(await page.locator('.ps-cookie-notice').count(),0);
    record('blocked storage preserves visit choice during native client navigation',{}); await context.close();
  }
  for (const invalid of [{...acknowledged,expiresAt:Date.now()-1000},{...acknowledged,noticeVersion:'old-notice'},{schemaVersion:500,choice:'invented'}]) {
    const {context,page}=await fresh({choice:invalid}); await page.locator('.ps-cookie-notice').waitFor({state:'visible'});
    record('expired or invalid choice does not acknowledge notice',{invalid}); await context.close();
  }
  {
    const {context,page}=await fresh({choice:null}); await page.goto(base+'/contact',{waitUntil:'networkidle'});
    await page.locator('.ps-cookie-notice').waitFor({state:'visible'}); await page.locator('.ps-contact-form button[type="submit"]').click();
    await page.locator('.form-errors').waitFor({state:'visible'});
    await page.waitForFunction(() => document.querySelector('.ps-cookie-notice')?.hidden);
    assert.equal(await visibleLoader(page).count(),0);
    record('validation feedback remains stable and takes presentation priority',{}); await context.close();
  }
  {
    const {context,page}=await fresh({choice:null}); const second=await context.newPage();
    await second.goto(base+'/legal/cookies',{waitUntil:'networkidle'});
    await second.locator('.ps-footer [data-cookie-settings]').click();
    await second.locator('.ps-cookie-settings .ps-cookie-choice').nth(1).click();
    await page.locator('.ps-footer [data-cookie-settings]').click();
    await page.locator('.ps-cookie-current').waitFor({state:'visible'});
    assert.match(await page.locator('.ps-cookie-current').innerText(),/declined/);
    await page.keyboard.press('Escape');
    await second.evaluate(()=>localStorage.removeItem('ds.cookie-choice.v1'));
    await page.locator('.ps-cookie-notice').waitFor({state:'visible'});
    record('cross-tab choice and removal invalidate the memory fallback',{}); await context.close();
  }
  {
    const {context,page}=await fresh({javaScriptEnabled:false}); assert.equal(await page.locator('.ps-navigation-loading').count(),0);
    await page.locator('.ps-footer [data-cookie-settings]').click(); assert.ok(page.url().endsWith('/legal/cookies#cookie-settings'));
    assert.match(await page.locator('#cookie-settings').innerText(),/no optional/i);
    record('no JavaScript preserves readable policy and native settings fallback',{}); await context.close();
  }
  assert.equal(errors.length,0,JSON.stringify(errors));
  await fs.writeFile(path.join(output,'CONSENT-LOADING-VERIFICATION.json'),JSON.stringify({base,checkedAtUTC:new Date().toISOString(),result:'passed',scope:'Rendered genuine RSC pending and isolated browser consent fixtures; no business submissions',checks:results,pageErrors:errors},null,2)+'\n');
  console.log(JSON.stringify({result:'passed',checks:results.length}));
} catch(error) {
  await fs.writeFile(path.join(output,'CONSENT-LOADING-VERIFICATION.json'),JSON.stringify({base,result:'failed',checks:results,error:String(error),pageErrors:errors},null,2)+'\n'); throw error;
} finally { await browser.close(); }
