import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),pack=path.dirname(dir);
const coverage=JSON.parse(await fs.readFile(path.join(pack,'VISUAL-COVERAGE.json'),'utf8'));
const routes=JSON.parse(await fs.readFile(path.join(pack,'ROUTE-DESIGNS.json'),'utf8')).routes;
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
const base='http://127.0.0.1:4180/',failures=[],consoleErrors=[],checks=[],states=[],stories=[];
const sizes=[{width:320,height:568},{width:360,height:800},{width:390,height:844},{width:768,height:1024},{width:1024,height:768},{width:1440,height:900},{width:1440,height:1200},{width:844,height:390},{width:720,height:450},{width:320,height:800}];
async function ready(page){await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode().catch(()=>{});}));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});}
for(const viewport of sizes){
 const context=await browser.newContext({viewport});const page=await context.newPage();
 page.on('pageerror',e=>consoleErrors.push(String(e)));
 for(const route of routes){
  await page.goto(base+'pages/'+route.key+'.html');await ready(page);
  const result=await page.evaluate(()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,heroHeight:document.querySelector('#opening').getBoundingClientRect().height,header:!!document.querySelector('.site-header'),compactVisible:document.querySelector('.compact-nav')?getComputedStyle(document.querySelector('.compact-nav')).display!=='none':false,visibleMenuText:[...document.querySelectorAll('summary')].some(s=>s.textContent.trim()==='Menu'&&s.getBoundingClientRect().width>0),failedImages:[...document.images].filter(i=>i.complete&&!i.naturalWidth).map(i=>i.getAttribute('src'))}));
  checks.push({key:route.key,viewport,...result});
  if(result.scrollWidth>viewport.width+1||result.heroHeight<viewport.height-1||result.visibleMenuText||result.failedImages.length)failures.push({key:route.key,viewport,result});
 }
 await context.close();console.log('Viewport',viewport.width+'x'+viewport.height,'checked',routes.length,'routes');
}
for(const entry of coverage.entries){
 if(entry.fullPage||entry.fixtureRef.startsWith('direction-selection/'))continue;
 const fixture=coverage.fixtures[entry.fixtureRef],viewport=coverage.viewports[entry.view];
 if(!viewport){failures.push({id:entry.id,error:'No viewport'});continue;}
 const noJS=fixture.conditions?.javascript===false || entry.fixtureRef==='cookies/no-javascript';
 const context=await browser.newContext({viewport,javaScriptEnabled:!noJS,reducedMotion:(fixture.conditions?.reducedMotion||entry.fixtureRef.includes('reduced-motion'))?'reduce':'no-preference'});
 const page=await context.newPage();page.on('pageerror',e=>consoleErrors.push(entry.id+': '+e));
 await page.goto(base+'pages/'+entry.routeKey+'.html?fixture='+entry.fixtureRef);if(!noJS)await ready(page);
 const file=path.join(pack,'screens/states',entry.id+'.png');await page.screenshot({path:file});
 const result=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,width:innerWidth,dialog:document.querySelector('dialog')?.open||false,loader:document.querySelector('.loader')?.hidden===false,formCount:document.querySelectorAll('form').length,heroHeight:document.querySelector('#opening').getBoundingClientRect().height}));
 states.push({id:entry.id,board:entry.boardRef,fixture:entry.fixtureRef,view:entry.view,file:path.relative(pack,file),...result});
 if(result.scrollWidth>viewport.width+1)failures.push({id:entry.id,error:'State overflow',result});
 await context.close();
}
const page=await browser.newPage({viewport:{width:1440,height:900}});await page.goto(base+'motion.html');await ready(page);
for(const study of await page.locator('.study').all()){
 const id=await study.getAttribute('id'),loader=await study.locator('.loader').count(),duration=loader?1.8:Number(await study.locator('.graphic').getAttribute('data-duration'));
 for(const [label,time] of [['start',0],['mid',duration/2],['settled',duration]]){
  await study.evaluate((s,t)=>{const l=s.querySelector('.loader');l?DSDesign.seekLoader(l,t):DSDesign.seekGraphic(s.querySelector('.graphic'),t);},time);
  const file=path.join(pack,'screens/motion',id+'-'+label+'.png');await study.screenshot({path:file});stories.push({study:id,label,time,file:path.relative(pack,file)});
 }
}
await page.close();
await fs.writeFile(path.join(pack,'DESIGN-VERIFICATION.json'),JSON.stringify({scope:'Standalone design artifact only. No application tests, API calls, real uploads or authentication.',status:failures.length||consoleErrors.length?'needs-fixes':'structural-design-checks-passed',checks,states,stories,failures,consoleErrors,zoomNote:'720x450 and 320px checks are CSS reflow equivalents; not a claim of real browser 200% zoom QA.'},null,2)+'\n');
await browser.close();console.log('Saved',checks.length,'opening checks,',states.length,'state frames,',stories.length,'motion frames.',failures.length,'failures,',consoleErrors.length,'console errors.');
