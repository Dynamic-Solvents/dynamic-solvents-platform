import { chromium } from "@playwright/test";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import assert from "node:assert/strict";
import path from "node:path";

const base = process.env.DS_PUBLIC_PREVIEW ?? "http://127.0.0.1:4192";
const output = path.dirname(new URL(import.meta.url).pathname);
const temp = await mkdtemp("/tmp/ds-lct-zoom-"); const ext = path.join(temp,"extension"); await mkdir(ext);
await writeFile(path.join(ext,"manifest.json"),JSON.stringify({manifest_version:3,name:"DS actual browser zoom verification",version:"1.0",permissions:["tabs"],background:{service_worker:"zoom.js"}}));
await writeFile(path.join(ext,"zoom.js"),`chrome.tabs.onUpdated.addListener((id,info,tab)=>{if(info.status==='complete'&&tab.url?.startsWith(${JSON.stringify(base+'/')}))chrome.tabs.setZoom(id,2);});`);
const context = await chromium.launchPersistentContext(path.join(temp,"profile"),{headless:true,viewport:null,executablePath:chromium.executablePath(),ignoreDefaultArgs:["--disable-extensions"],args:["--no-sandbox","--window-size=1440,1000","--disable-extensions-except="+ext,"--load-extension="+ext],reducedMotion:"reduce"});
const results = [];
try {
  await context.addInitScript(()=>localStorage.setItem("ds.cookie-choice.v1",JSON.stringify({schemaVersion:1,noticeVersion:"2026-10-02-essential-only",choice:"acknowledged",expiresAt:Date.now()+15552000000})));
  const page = context.pages()[0];
  for (const route of ["/","/about","/services","/contact","/request-a-quote","/legal/privacy","/login"]) {
    await page.goto(base+route,{waitUntil:"networkidle"}); await page.waitForFunction(()=>devicePixelRatio===2 && innerWidth===720);
    const state = await page.evaluate(()=>({innerWidth,outerWidth,dpr:devicePixelRatio,visualScale:visualViewport.scale,cssZoom:getComputedStyle(document.documentElement).zoom,scrollWidth:document.documentElement.scrollWidth,teamLinks:document.querySelectorAll('a[href*="meet-the-team"]').length}));
    assert.equal(state.visualScale,1); assert.equal(state.cssZoom,"1"); assert.ok(state.scrollWidth<=state.innerWidth); assert.equal(state.teamLinks,0);
    if (route==="/") {
      const button=page.locator('#public-opening a[href="/services"]');
      assert.equal(await button.evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(246, 245, 240)"); await button.focus();
      // Native surface capture avoids Playwright clipping CSS dimensions at browser zoom.
      const session = await context.newCDPSession(page);
      const capture = await session.send("Page.captureScreenshot",{format:"png",fromSurface:true,captureBeyondViewport:false});
      await writeFile(path.join(output,"home-actual-200-percent.png"),Buffer.from(capture.data,"base64"));
      await session.detach();
    }
    if (route==="/about") assert.equal(await page.locator("#public-main section#people").count(),0);
    results.push({route,...state});
  }
  await writeFile(path.join(output,"ZOOM-RESULTS.json"),JSON.stringify({base,mechanism:"Chrome tabs.setZoom(2): actual desktop browser zoom, no CSS or pinch emulation",results},null,2));
  console.log(`Actual 200% browser zoom passed: ${results.length} destinations`);
} finally { await context.close(); await rm(temp,{recursive:true,force:true}); }
