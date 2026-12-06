import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const base = process.env.DS_PUBLIC_PREVIEW ?? "http://127.0.0.1:4192";
const output = process.env.DS_LCT_QA_OUTPUT ?? path.dirname(new URL(import.meta.url).pathname);
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const results = [], errors = [];
const record = (name, evidence) => { results.push({ name, result: "passed", ...evidence }); console.log(`PASS ${name}`); };
const savedChoice = { schemaVersion: 1, noticeVersion: "2026-10-02-essential-only", choice: "acknowledged", expiresAt: Date.now() + 180 * 86400000 };
async function fresh(width = 1440, height = 900) {
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addInitScript(choice => localStorage.setItem("ds.cookie-choice.v1", JSON.stringify(choice)), savedChoice);
  const page = await context.newPage();
  page.on("pageerror", e => errors.push({ url: page.url(), message: e.message }));
  await page.route("**/api/**", route => route.abort());
  await page.route("**/*.rsc*", route => route.abort());
  return { context, page };
}
async function settled(page, route = "/") {
  const response = await page.goto(base + route, { waitUntil: "networkidle" });
  assert.equal(response.status(), 200, route);
  await page.waitForFunction(() => [...document.querySelectorAll("#public-opening .ps-heading-word")].every(el => Number(getComputedStyle(el).opacity) >= .99));
  assert.equal(await page.locator('a[href*="meet-the-team"]').count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${route} overflow`);
}
const action = page => page.locator('#public-opening .ps-hero-actions a[href="/services"]');
async function actionState(page) {
  return action(page).evaluate(el => {
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    return { foreground: s.color, background: s.backgroundColor, border: s.borderColor, borderWidth: s.borderWidth,
      fontSize: s.fontSize, fontWeight: s.fontWeight, height: r.height, width: r.width, outline: s.outlineWidth, opacity: s.opacity };
  });
}
const luminance = rgb => rgb.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((sum,v,i) => sum + v * [.2126,.7152,.0722][i],0);
const contrast = (a,b) => { const x = luminance(a), y = luminance(b); return (Math.max(x,y) + .05) / (Math.min(x,y) + .05); };

try {
  for (const [width,height] of [[320,720],[360,800],[390,844],[768,1024],[1024,768],[1440,900],[844,390],[390,320]]) {
    const { context, page } = await fresh(width,height);
    await settled(page);
    const state = await actionState(page);
    assert.equal(state.background, "rgb(246, 245, 240)"); assert.equal(state.foreground, "rgb(20, 54, 80)");
    assert.equal(state.borderWidth, "2px"); assert.ok(state.height >= 48); assert.equal(state.fontWeight,"700");
    assert.equal(state.opacity,"1"); assert.ok(contrast([246,245,240],[20,54,80]) >= 4.5);
    assert.equal(await page.locator('#public-main section#people').count(),0);
    for (const id of ["services","coverage","process","resources","cta"]) assert.equal(await page.locator(`#public-main section#${id}`).count(),1);
    if (width < 600) assert.ok(Math.abs(state.width - (width - (width < 360 ? 32 : 40))) < 1);
    if ([390,1440].includes(width) && height > 500) {
      await page.screenshot({path:path.join(output,`home-${width}.png`)});
      await action(page).hover(); const hover = await actionState(page); assert.equal(hover.foreground,"rgb(20, 54, 80)");
      await action(page).focus(); assert.equal((await actionState(page)).outline,"3px");
      await page.screenshot({path:path.join(output,`home-focus-${width}.png`)});
      await page.goto(base+"/about",{waitUntil:"networkidle"});
      assert.equal(await page.locator('#public-main section#people').count(),0);
      await page.locator('#region').scrollIntoViewIfNeeded(); await page.waitForTimeout(1000);
      await page.screenshot({path:path.join(output,`about-join-${width}.png`)});
      await page.goto(base+"/",{waitUntil:"networkidle"});
      await page.locator('#resources').scrollIntoViewIfNeeded(); await page.waitForTimeout(1000);
      await page.screenshot({path:path.join(output,`home-join-${width}.png`)});
    }
    record(`Home responsive action ${width}x${height}`,{state,contrast:contrast([246,245,240],[20,54,80])});
    await context.close();
  }
  for (const [width,height] of [[320,720],[390,844],[768,1024],[1440,900],[844,390]]) {
    const { context,page } = await fresh(width,height); await settled(page);
    let release; const gate = new Promise(resolve => { release = resolve; });
    await page.route(url => url.origin === new URL(base).origin && ["/contact","/contact.rsc"].includes(url.pathname),async route => { await gate; await route.continue().catch(()=>{}); });
    try {
      const link = width >= 1100 && height > 500 ? page.locator('.ps-desktop-nav a[href="/contact"]') : page.locator('.ps-footer a[href="/contact"]').first();
      await link.click(); const loader = page.locator('.ps-navigation-loading:not([hidden])'); await loader.waitFor({state:"visible"}); await page.waitForTimeout(200);
      const metrics = await loader.evaluate(el => {
        const art = el.querySelector(".ps-loader-art"), a = art.getBoundingClientRect(), surface = el.getBoundingClientRect();
        const status = el.querySelector(".ps-loader-status"), sr = getComputedStyle(status);
        return { surface:[surface.x,surface.y,surface.width,surface.height],viewport:[innerWidth,innerHeight],art:[a.x,a.y,a.width,a.height],
          visibleText:el.innerText,status:status.textContent,statusClip:sr.clipPath,live:el.getAttribute("aria-live"),
          duration:getComputedStyle(el.querySelector("[data-loader-truck-orbit]")).animationDuration, parent:el.parentElement.tagName,
          ringTransform:getComputedStyle(el.querySelector(".ps-loader-road")).transform,logo:el.querySelector(".ps-loader-logo").getAttribute("href") };
      });
      assert.deepEqual(metrics.surface,[0,0,...metrics.viewport]); const size = width < 600 ? 128 : 160;
      assert.equal(metrics.art[2],size); assert.equal(metrics.art[3],size);
      assert.ok(Math.abs(metrics.art[0] + size/2 - width/2) < 1); assert.ok(Math.abs(metrics.art[1] + size/2 - height/2) < 1);
      assert.equal(metrics.status,"Loading"); assert.equal(metrics.statusClip,"inset(50%)"); assert.equal(metrics.live,"polite");
      assert.equal(metrics.duration,"3.2s"); assert.equal(metrics.parent,"BODY"); assert.equal(metrics.ringTransform,"none");
      assert.equal(metrics.logo,"/dynamic-solvents-logo.png"); assert.equal(await loader.locator("p").count(),0);
      const transforms = [];
      for (let frame=0;frame<4;frame++) { transforms.push(await loader.locator('[data-loader-truck-orbit]').evaluate(el=>getComputedStyle(el).transform));
        if (width === 390 || width === 1440) await page.screenshot({path:path.join(output,`loader-${width}-frame-${frame}.png`)});
        await page.waitForTimeout(800); }
      assert.equal(new Set(transforms).size,4);
      release(); await page.waitForFunction(()=>document.getElementById("public-site")?.dataset.page==="contact");
      assert.equal(await page.locator('.ps-navigation-loading:not([hidden])').count(),0);
      assert.equal(await page.evaluate(()=>document.getElementById("public-site").inert),false);
      assert.equal(await page.evaluate(()=>document.body.style.overflow),"");
      record(`Small wordless genuine-pending loader ${width}x${height}`,{metrics,transforms});
    } finally { release(); await context.close(); }
  }
  const { context,page } = await fresh();
  const routes = ["/","/about","/services","/industries","/coverage","/safety-compliance","/resources","/faqs","/company-profile","/careers","/contact","/request-a-quote","/login",
    ...["containerised","break-bulk","reefer","bonded","import-export","dangerous-goods"].map(s=>"/services/"+s),
    "/resources/cargo-planning-guide","/resources/quote-checklist",...["privacy","terms","popia","cookies","accessibility","paia"].map(s=>"/legal/"+s)];
  for (const route of routes) { await settled(page,route); assert.equal(await page.locator('.ps-footer').count(),1); record(`Public destination ${route}`,{}); }
  const teamResponse = await page.goto(base+"/meet-the-team",{waitUntil:"networkidle"}); assert.equal(teamResponse.status(),404);
  assert.equal(await page.locator('.ps-team-grid').count(),0); assert.doesNotMatch(await page.title(),/meet.*team|people behind/i);
  const sitemap = await page.evaluate(async url => await (await fetch(url)).text(),base+"/sitemap.xml"); assert.doesNotMatch(sitemap,/meet-the-team/);
  record("Team direct access and indexing withheld",{}); await context.close();
  assert.equal(errors.length,0,JSON.stringify(errors));
} finally { await browser.close(); await fs.writeFile(path.join(output,"BROWSER-RESULTS.json"),JSON.stringify({base,date:"2026-10-04",results,errors},null,2)); }
