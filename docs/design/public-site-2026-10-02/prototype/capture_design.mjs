import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url)),pack=path.dirname(dir);
const coverage=JSON.parse(await fs.readFile(path.join(pack,'VISUAL-COVERAGE.json'),'utf8'));
const manifest=JSON.parse(await fs.readFile(path.join(pack,'ROUTE-DESIGNS.json'),'utf8'));
const browser=await chromium.launch({headless:true,executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
const base='http://127.0.0.1:4180/';
const records=[],errors=[];
const selected=process.argv.includes('--all')?manifest.routes.map(x=>x.key):['home','quote','team','dangerous-goods','legal-cookies'];
for(const [view,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
 const context=await browser.newContext({viewport,reducedMotion:'no-preference'});
 const page=await context.newPage();
 page.on('pageerror',e=>errors.push(String(e)));
 for(const key of selected){
  await page.goto(base+'pages/'+key+'.html');
  await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode().catch(()=>{});}));});
  const measurements=await page.evaluate(()=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,openingHeight:document.querySelector('#opening').getBoundingClientRect().height,documentHeight:document.documentElement.scrollHeight,images:[...document.querySelectorAll('[data-asset]')].map(i=>({asset:i.dataset.asset,loaded:i.complete&&i.naturalWidth>0})),nullProfiles:document.querySelectorAll('[data-profile-null]').length}));
  const file=path.join(pack,'screens/routes',key+'-'+view+'.png');
  await page.screenshot({path:file,fullPage:true});
  records.push({key,view,viewport,file:path.relative(pack,file),...measurements});
  console.log(key,view,measurements.openingHeight,measurements.documentHeight,measurements.scrollWidth>viewport.width?'OVERFLOW':'');
 }
 await context.close();
}
await fs.writeFile(path.join(pack,'DESIGN-CAPTURES.json'),JSON.stringify({status:'standalone-design-captures-for-review',notApplicationQA:true,records,errors},null,2)+'\n');
await browser.close();
