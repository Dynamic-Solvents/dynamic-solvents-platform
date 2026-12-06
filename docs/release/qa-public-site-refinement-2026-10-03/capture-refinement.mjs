import {chromium} from '@playwright/test';
import fs from 'node:fs/promises';
import sharp from 'sharp';
const root=new URL('./',import.meta.url).pathname;
const reference=new URL('../public-site-refinement-review-2026-10-03/',import.meta.url).pathname;
await fs.mkdir(root+'comparisons',{recursive:true});
const browser=await chromium.launch();
const page=await browser.newPage({viewport:{width:1440,height:900},reducedMotion:'reduce'});
await page.addInitScript(()=>localStorage.setItem('ds.cookie-choice.v1',JSON.stringify({schemaVersion:1,noticeVersion:'2026-10-02-essential-only',choice:'acknowledged',expiresAt:Date.now()+15552000000})));
await page.goto('http://127.0.0.1:4190/',{waitUntil:'networkidle'});
await page.locator('[data-plan-graphic="home"]').scrollIntoViewIfNeeded(); await page.waitForTimeout(300);
await page.locator('[data-plan-graphic="home"]').screenshot({path:root+'captures/planning-final-desktop.png'});
for(const [width,height] of [[1440,900],[390,844],[320,720]]) {
 await page.setViewportSize({width,height});
 await page.goto('http://127.0.0.1:4190/legal/privacy',{waitUntil:'networkidle'});
 await page.locator('#document-status').scrollIntoViewIfNeeded();await page.waitForTimeout(300);
 await page.locator('[data-public-navigation]').evaluate(el=>el.style.visibility='hidden');
 await page.screenshot({path:root+`captures/legal-meta-${width}.png`});
 await page.locator('#how-long-information-is-kept').scrollIntoViewIfNeeded();await page.waitForTimeout(300);
 await page.screenshot({path:root+`captures/legal-retention-${width}.png`});
}
await browser.close();
async function compare(name,first,second,direction='vertical') {
 const a=await sharp(first).metadata(),b=await sharp(second).metadata();
 const horizontal=direction==='horizontal';
 const width=horizontal?a.width+b.width+24:Math.max(a.width,b.width);
 const height=horizontal?Math.max(a.height,b.height)+48:a.height+b.height+112;
 const label=(text,w)=>Buffer.from(`<svg width="${w}" height="40"><rect width="100%" height="100%" fill="#e5e8ec"/><text x="12" y="27" font-family="Arial" font-size="18" fill="#143650">${text}</text></svg>`);
 const composites=[{input:label('Baseline reference',a.width),left:0,top:0},{input:await fs.readFile(first),left:0,top:48},{input:label('Revised implementation',b.width),left:horizontal?a.width+24:0,top:horizontal?0:a.height+64},{input:await fs.readFile(second),left:horizontal?a.width+24:0,top:horizontal?48:a.height+112}];
 await sharp({create:{width,height,channels:4,background:'#e5e8ec'}}).composite(composites).png().toFile(root+'comparisons/'+name+'.png');
}
await compare('footer-desktop',reference+'02-footer-desktop.png',root+'captures/static-footer-1440.png');
await compare('footer-mobile',reference+'03-footer-mobile.png',root+'captures/static-footer-390.png','horizontal');
await compare('cookie-mobile',reference+'04-cookie-mobile.png',root+'consent-loading-captures/cookie-notice-390.png','horizontal');
await compare('planning-marker',reference+'01-home-planning-desktop.png',root+'captures/planning-final-desktop.png');
console.log('Focused captures and four combined reference/render inputs saved');
