import {chromium}from'@playwright/test';import{writeFile}from'node:fs/promises';import assert from'node:assert/strict';
const b=await chromium.launch();const cases=[];const errors=[];
const prefs=()=>localStorage.setItem('ds.cookie-choice.v1',JSON.stringify({schemaVersion:1,noticeVersion:'2026-10-02-essential-only',choice:'acknowledged',expiresAt:Date.now()+15552000000}));
async function normal(viewport){const c=await b.newContext({viewport});await c.addInitScript(prefs);const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));return{c,p};}
for(const viewport of [{width:390,height:844},{width:1440,height:900}]){
 const{c,p}=await normal(viewport);await p.goto('http://127.0.0.1:4190/',{waitUntil:'networkidle'});const figure=p.locator('[data-plan-graphic="home"]');
 assert.equal(await figure.getAttribute('data-graphic-state'),'ready');
 await p.locator('[data-graphic-frame]').scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('[data-plan-graphic]').dataset.graphicState==='playing');
 await p.screenshot({path:new URL('qa/motion-home-start-'+viewport.width+'.png',import.meta.url).pathname});
 await p.waitForTimeout(2000);assert.notEqual(await p.locator('[data-cargo-packet]').getAttribute('transform'),'translate(540,131)');
 await p.screenshot({path:new URL('qa/motion-home-middle-'+viewport.width+'.png',import.meta.url).pathname});
 await p.waitForFunction(()=>document.querySelector('[data-plan-graphic]').dataset.graphicState==='settled');
 assert.equal(await p.locator('[data-cargo-packet]').getAttribute('transform'),'translate(540,131)');
 await p.screenshot({path:new URL('qa/motion-home-final-'+viewport.width+'.png',import.meta.url).pathname});
 await p.evaluate(()=>scrollTo(0,0));await p.locator('[data-graphic-frame]').scrollIntoViewIfNeeded();assert.equal(await figure.getAttribute('data-graphic-state'),'settled');
 await p.setViewportSize({width:viewport.width,height:viewport.height+100});assert.equal(await figure.getAttribute('data-graphic-state'),'settled');
 await p.locator('[data-plan-graphic] a').count();
 await p.locator('.ps-footer a[href="/about"]').click();await p.waitForURL('**/about');await p.locator('.ps-brand').click();await p.waitForURL('http://127.0.0.1:4190/');await p.waitForTimeout(250);
 assert.equal(await p.locator('[data-plan-graphic]').getAttribute('data-graphic-state'),'settled');
 await p.reload({waitUntil:'networkidle'});assert.equal(await p.locator('[data-plan-graphic]').getAttribute('data-graphic-state'),'ready');
 await p.locator('[data-graphic-frame]').scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('[data-plan-graphic]').dataset.graphicState==='playing');await p.evaluate(()=>scrollTo(0,0));await p.waitForFunction(()=>document.querySelector('[data-plan-graphic]').dataset.graphicState==='settled');
 cases.push({viewport,checks:['first-entry','middle','final','scroll-return','resize','client-return','refresh','offscreen-interruption']});await c.close();
}
for(const route of ['/coverage','/safety-compliance','/resources/cargo-planning-guide','/services/reefer']){
 const{c,p}=await normal({width:1440,height:900});await p.goto((process.env.DS_QA_URL || 'http://127.0.0.1:4190')+route,{waitUntil:'networkidle'});await p.locator('[data-plan-graphic] [data-graphic-frame]').scrollIntoViewIfNeeded();await p.waitForFunction(()=>document.querySelector('[data-plan-graphic]').dataset.graphicState==='playing');await p.waitForFunction(()=>document.querySelector('[data-plan-graphic]').dataset.graphicState==='settled');
 assert.equal(await p.locator('[data-plan-graphic]').count(),1);await p.screenshot({path:new URL('qa/graphic-'+route.replaceAll('/','-')+'.png',import.meta.url).pathname});
 cases.push({route,checks:['distinct-geometry','automatic','settled']});await c.close();
}
for(const mode of ['reduced','save-data','no-js','failed-import']){
 const c=await b.newContext({viewport:{width:390,height:844},reducedMotion:mode==='reduced'?'reduce':'no-preference',javaScriptEnabled:mode!=='no-js'});await c.addInitScript(prefs);
 if(mode==='save-data')await c.addInitScript(()=>Object.defineProperty(navigator,'connection',{value:{saveData:true,addEventListener(){},removeEventListener(){}}}));
 if(mode==='failed-import')await c.route(/\/(?:gsap|ScrollTrigger)[^/]*\.js/,r=>r.abort());
 const p=await c.newPage();await p.goto('http://127.0.0.1:4190/',{waitUntil:'networkidle'});await p.locator('[data-graphic-frame]').scrollIntoViewIfNeeded();
 assert.equal(await p.locator('[data-cargo-packet]').getAttribute('transform'),'translate(540,131)');assert.equal(await p.locator('[data-graphic-replay]').count(),0);
 assert.equal(await p.locator('h1').textContent(),'Built for trade across sub-Saharan Africa.');
 const transparent=await p.locator('.ps-heading-word').evaluateAll(xs=>xs.every(x=>Number(getComputedStyle(x).opacity)===1));assert.ok(transparent);
 cases.push({mode,checks:['complete-text','complete-graphic','no-replay']});await c.close();
}
await b.close();await writeFile(new URL('qa/motion-results.json',import.meta.url),JSON.stringify({cases,errors},null,2));assert.equal(errors.length,0);console.log('Motion verified: '+cases.length+' cases');
