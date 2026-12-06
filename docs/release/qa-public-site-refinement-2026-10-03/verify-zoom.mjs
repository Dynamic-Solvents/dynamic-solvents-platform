import {chromium} from '@playwright/test';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import assert from 'node:assert/strict';
const spec=JSON.parse(await readFile(new URL('../../design/public-site-2026-10-02/ROUTE-DESIGNS.json',import.meta.url)));
const routes=[...spec.routes.filter(x=>x.routeKind==='concrete' && x.key !== 'team'),{key:'login',route:'/login'},{key:'not-found',route:'/this-page-does-not-exist'}];
const temp=await mkdtemp('/tmp/ds-real-zoom-');const ext=temp+'/extension';await mkdir(ext);
await writeFile(ext+'/manifest.json',JSON.stringify({manifest_version:3,name:'Local DS browser zoom check',version:'1.0',permissions:['tabs'],background:{service_worker:'zoom.js'}}));
await writeFile(ext+'/zoom.js',"chrome.tabs.onUpdated.addListener((id,info,tab)=>{if(info.status==='complete'&&tab.url?.startsWith('http://127.0.0.1:4190/'))chrome.tabs.setZoom(id,2);});");
const c=await chromium.launchPersistentContext(temp+'/profile',{headless:true,viewport:null,executablePath:chromium.executablePath(),ignoreDefaultArgs:['--disable-extensions'],args:['--window-size=1440,1000','--disable-extensions-except='+ext,'--load-extension='+ext],reducedMotion:'reduce'});
await c.addInitScript(()=>localStorage.setItem('ds.cookie-choice.v1',JSON.stringify({schemaVersion:1,noticeVersion:'2026-10-02-essential-only',choice:'acknowledged',expiresAt:Date.now()+15552000000})));
const p=c.pages()[0];const records=[];
for(const route of routes){
  await p.goto((process.env.DS_QA_URL || 'http://127.0.0.1:4190')+route.route,{waitUntil:'networkidle'});
  await p.waitForFunction(()=>devicePixelRatio===2&&innerWidth===720);
  const record=await p.evaluate(()=>({inner:innerWidth,outer:outerWidth,dpr:devicePixelRatio,visual:visualViewport.scale,cssZoom:getComputedStyle(document.documentElement).zoom,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,hero:(document.querySelector('#public-opening')??document.querySelector('.ps-login-access')??document.querySelector('main')).getBoundingClientRect().height,h1:document.querySelector('h1').textContent}));
  assert.equal(record.visual,1);assert.equal(record.cssZoom,'1');assert.ok(record.scrollWidth<=record.inner+1,route.key+' zoom overflow');assert.ok(record.hero>=record.height,route.key+' zoom opening');
  records.push({key:route.key,...record});
  if(['home','reefer','contact','quote','legal-privacy','login'].includes(route.key))await p.screenshot({path:new URL('qa/zoom-'+route.key+'.png',import.meta.url).pathname});
}
await writeFile(new URL('qa/zoom-results.json',import.meta.url),JSON.stringify({mechanism:'Chrome tabs.setZoom(2); actual desktop browser zoom, no CSS or pinch emulation',records},null,2));
await c.close();await rm(temp,{recursive:true,force:true});console.log('Real200% zoom passed: '+records.length+' destinations');
