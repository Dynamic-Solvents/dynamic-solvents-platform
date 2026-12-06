import {chromium} from '@playwright/test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const pack = new URL('../../design/public-site-2026-10-02/',import.meta.url);
const spec=JSON.parse(await readFile(new URL('ROUTE-DESIGNS.json',pack)));
const base=process.env.DS_QA_URL || 'http://127.0.0.1:4190';
const output=new URL('qa/',import.meta.url);await mkdir(output,{recursive:true});
const cases=spec.routes.filter(x=>x.routeKind==='concrete' && x.key !== 'team').map(x=>({key:x.key,path:x.route}));
for(const item of [{key:'login',path:'/login'},{key:'not-found',path:'/this-page-does-not-exist'},{key:'vacancy-not-found',path:'/careers/00000000-0000-4000-8000-000000000000'}]) if(!cases.some(x=>x.path===item.path))cases.push(item);
const viewports=[{width:360,height:800},{width:390,height:844},{width:768,height:1024},{width:1024,height:768},{width:1440,height:900},{width:320,height:720},{width:844,height:390},{width:1440,height:1200}];
const b=await chromium.launch();const records=[];const findings=[];
const context=await b.newContext({reducedMotion:'reduce'});
await context.addInitScript(()=>localStorage.setItem('ds.cookie-choice.v1',JSON.stringify({schemaVersion:1,noticeVersion:'2026-10-02-essential-only',choice:'acknowledged',expiresAt:Date.now()+15552000000})));
const p=await context.newPage();p.setDefaultTimeout(10000);
const errors=[];p.on('pageerror',e=>errors.push(e.message));
for(const route of cases){
  for(const viewport of viewports){
    await p.setViewportSize(viewport);
    const response=await p.goto(base+route.path,{waitUntil:'networkidle',timeout:40000});
    await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('img')].filter(x=>x.loading!=='lazy').map(x=>x.decode().catch(()=>{})));});
    const dimensions=await p.evaluate(()=>{
      const hero=document.querySelector('#public-opening')??document.querySelector('.ps-login-access')??document.querySelector('main');
      const main=document.querySelector('#public-main,main');
      const bounds=hero.getBoundingClientRect();
      const sections=[...document.querySelectorAll('.ps-section')].map(x=>({id:x.id,height:x.getBoundingClientRect().height,minHeight:getComputedStyle(x).minHeight,padding:getComputedStyle(x).paddingTop}));
      const overflow=[...document.querySelectorAll('body *')].filter(x=>{const s=getComputedStyle(x);if(s.display==='none'||s.position==='absolute'||s.position==='fixed')return false;const r=x.getBoundingClientRect();return r.width>0&&(r.right>innerWidth+1||r.left<-1);}).slice(0,8).map(x=>({tag:x.tagName,className:x.getAttribute('class'),text:x.textContent.slice(0,70)}));
      return {width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,opening:bounds.height,openingTop:bounds.top,sections,overflow,replay:!!document.querySelector('[data-graphic-replay]'),main:!!main,h1:document.querySelector('h1')?.textContent,photo:[...document.querySelectorAll('[data-photo]')].map(x=>({asset:x.dataset.photo,loaded:x.querySelector('img')?.complete,natural:x.querySelector('img')?.naturalWidth}))};
    });
    const failures=[];
    if(dimensions.scrollWidth>viewport.width+1)failures.push('horizontal overflow');
    if(dimensions.opening+1<viewport.height)failures.push('opening shorter than viewport');
    if(dimensions.sections.some(x=>x.minHeight!=='0px'))failures.push('body minimum-height');
    if(dimensions.replay)failures.push('replay UI');
    if(!dimensions.h1)failures.push('missing heading');
    if(response.status()>=500)failures.push('server error');
    for(const failure of failures)findings.push({key:route.key,viewport,failure,dimensions});
    const name=route.key+'-'+viewport.width+'x'+viewport.height+'.png';
    if(viewport.width===1440&&viewport.height===900||viewport.width===390) {
      await p.screenshot({path:new URL(name,output).pathname});
      await p.evaluate(async()=>{for(let y=0;y<document.body.scrollHeight;y+=innerHeight){scrollTo(0,y);await new Promise(r=>requestAnimationFrame(r));}scrollTo(0,0);});
      await p.evaluate(async()=>{for(const img of document.querySelectorAll('img'))img.loading='eager';await Promise.all([...document.querySelectorAll('img')].map(x=>x.decode().catch(()=>{})));});
      await p.screenshot({path:new URL('full-'+name,output).pathname,fullPage:true});
    }
    records.push({key:route.key,path:route.path,viewport,status:response.status(),...dimensions});
  }
  console.log(route.key+' verified');
}
await b.close();
await writeFile(new URL('layout-results.json',output),JSON.stringify({records,findings,errors},null,2));
console.log(JSON.stringify({checks:records.length,findings:findings.length,errors}));
assert.equal(findings.length,0,JSON.stringify(findings.map(x=>({key:x.key,view:x.viewport,failure:x.failure}))));
assert.equal(errors.length,0);
