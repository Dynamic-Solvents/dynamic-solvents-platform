import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import sharp from "sharp";

const base=process.env.DS_PUBLIC_PREVIEW??"http://127.0.0.1:4192";
const output=process.env.DS_COMPACT_QA_OUTPUT??path.dirname(new URL(import.meta.url).pathname);
await fs.mkdir(output,{recursive:true});
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
const results=[],errors=[];
try {
  for (const [width,height] of [[320,720],[360,800],[390,844],[768,1024],[1024,768],[1099,900],[1100,900],[1440,900],[1440,500],[1440,501],[844,390]]) {
    const context=await browser.newContext({viewport:{width,height},reducedMotion:"reduce"});
    await context.addInitScript(()=>localStorage.setItem("ds.cookie-choice.v1",JSON.stringify({schemaVersion:1,noticeVersion:"2026-10-02-essential-only",choice:"acknowledged",expiresAt:Date.now()+15552000000})));
    const page=await context.newPage(); page.on("pageerror",error=>errors.push(error.message));
    await page.goto(base,{waitUntil:"networkidle"});
    const collapsed=width<=1099||height<=500,top=page.locator(".ps-header-quote"),toggle=page.locator(".ps-mobile-menu>summary");
    assert.equal(await top.isVisible(),!collapsed); assert.equal(await toggle.isVisible(),collapsed);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
    if (collapsed) {
      await page.locator(".ps-brand").focus(); await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(()=>document.activeElement.id),"ps-compact-navigation-summary");
      await toggle.click(); const quote=page.locator(".ps-compact-nav>.ps-button");
      await quote.scrollIntoViewIfNeeded(); assert.equal(await quote.isVisible(),true);
      assert.equal(await quote.getAttribute("href"),"/request-a-quote"); await page.keyboard.press("Escape");
      assert.equal(await page.locator(".ps-mobile-menu").getAttribute("open"),null);
    }
    if (width===390 || width===1440&&height===900 || width===844) {
      await page.goto(base,{waitUntil:"networkidle"}); await page.screenshot({path:path.join(output,`header-${width}x${height}.png`)});
    }
    results.push({viewport:[width,height],collapsed,headerQuoteVisible:!collapsed,menuQuoteRetained:true}); await context.close();
  }
  assert.equal(errors.length,0); await fs.writeFile(path.join(output,"BROWSER-RESULTS.json"),JSON.stringify({base,results,errors},null,2));
  if (base.startsWith("http://127.0.0.1:")) {
    const before=new URL("../qa-public-site-loader-cta-team-2026-10-04/live/home-390.png",import.meta.url).pathname;
    await sharp({create:{width:804,height:844,channels:3,background:"#dde3e8"}}).composite([{input:before,left:0,top:0},{input:path.join(output,"header-390x844.png"),left:414,top:0}]).png().toFile(path.join(output,"comparison-mobile.png"));
  }
  console.log(JSON.stringify({passed:results.length,errors}));
} finally { await browser.close(); }
