import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';

const base = process.env.DS_QA_URL || 'http://127.0.0.1:4186';
const out = new URL('qa/', import.meta.url);
await mkdir(out, {recursive:true});
const browser = await chromium.launch();
const records = [], errors = [], badAssets = [];
const context = await browser.newContext();
await context.addInitScript(() => localStorage.setItem('ds.cookie-choice.v1', JSON.stringify({schemaVersion:1, noticeVersion:'2026-10-02-essential-only', choice:'acknowledged', expiresAt:Date.now()+15552000000})));
const page = await context.newPage();
page.on('pageerror', error => errors.push(error.message));
page.on('response', response => { if (['image','font','script','stylesheet'].includes(response.request().resourceType()) && response.status() >= 400) badAssets.push({path:new URL(response.url()).pathname, status:response.status()}); });

for (const viewport of [{width:320,height:720},{width:390,height:844},{width:768,height:1024},{width:1024,height:768},{width:1440,height:900},{width:844,height:390}]) {
  await page.setViewportSize(viewport);
  await page.goto(base+'/', {waitUntil:'networkidle'});
  await page.locator('.ps-navigation-enhanced').waitFor({state:'attached'});
  const compact = viewport.width < 1100 || viewport.height <= 500;
  const main = page.locator('.ps-mobile-menu');
  if (compact) {
    assert.equal(await main.locator(':scope > summary').innerText(), '');
    await main.locator(':scope > summary').click();
  }
  const group = page.locator(compact ? '[data-public-disclosure="compact-group"]' : '[data-public-disclosure="desktop"]').filter({has:page.locator('summary', {hasText:'Resources'})});
  const summary = group.locator(':scope > summary');
  await summary.click();
  await page.waitForTimeout(550);
  assert.equal(await summary.getAttribute('aria-expanded'), 'true');
  const icon = await summary.locator('.ps-disclosure-icon').evaluate(el => getComputedStyle(el).transform);
  assert.notEqual(icon, 'none');
  const delays = await group.locator('[data-public-row]').evaluateAll(rows => rows.map(row => parseFloat(row.style.getPropertyValue('--ps-nav-row-delay'))));
  assert.ok(delays.length > 1 && delays.every(delay => delay >= 60 && delay <= 240));
  await page.screenshot({path:new URL('navigation-'+viewport.width+'x'+viewport.height+'.png',out).pathname});
  // Repeated user activation while exit/entry is underway must preserve the final intent.
  await summary.click(); await page.waitForTimeout(45);
  await summary.click(); await page.waitForTimeout(45);
  await summary.click(); await page.waitForTimeout(350);
  assert.equal(await summary.getAttribute('aria-expanded'), 'false');
  assert.equal(await group.getAttribute('open'), null);
  await summary.focus(); await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  assert.equal(await group.locator(':scope > [data-public-panel]').evaluate(el=>el.inert), false);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  assert.equal(await summary.evaluate(el => document.activeElement === el), true);
  if (compact) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); assert.equal(await main.getAttribute('open'),null); }
  if (compact) await main.locator(':scope > summary').click();
  await summary.click();
  await page.mouse.click(8, viewport.height - 2); await page.waitForTimeout(300);
  assert.equal(await group.getAttribute('open'), null);
  records.push({viewport,compact,checks:['icon-only compact menu','bounded progressive delays','icon rotation','rapid reversal','immediate keyboard access','Escape focus return','outside click']});
}

for (const width of [320,390,768,1440]) {
  await page.setViewportSize({width,height:width===1440?900:844});
  for (const document of ['privacy','popia','terms','cookies','accessibility','paia']) {
    await page.goto(base+'/legal/'+document, {waitUntil:'networkidle'});
    const article = page.locator('[data-legal-document]');
    assert.equal(await article.getAttribute('data-no-motion'), '');
    assert.equal(await article.locator('[data-reveal]').count(), 0);
    const anchors = await article.locator('nav a').evaluateAll(links => links.map(a=>({href:a.getAttribute('href'),target:!!document.getElementById(a.hash.slice(1))})));
    assert.ok(anchors.length >= 4 && anchors.every(a=>a.target));
    const first = article.locator('nav a').first();
    await first.click();
    const typography = await article.locator('.ps-legal-copy p').first().evaluate(el=>({size:parseFloat(getComputedStyle(el).fontSize), line:parseFloat(getComputedStyle(el).lineHeight), top:el.getBoundingClientRect().top}));
    assert.ok(typography.size >= 16 && typography.line >= typography.size*1.5);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    if (document==='cookies') {
      const storage = page.locator(width<=600?'.ps-storage-mobile':'.ps-storage-table');
      await storage.scrollIntoViewIfNeeded();
      assert.equal(await storage.isVisible(),true);
      await page.screenshot({path:new URL('cookie-storage-'+width+'.png',out).pathname});
    } else if (width===390 || width===1440) await page.screenshot({path:new URL('legal-reading-'+document+'-'+width+'.png',out).pathname});
    records.push({document,width,anchors:anchors.length,typography,checks:['stable full text','contents destinations','readable text','reflow']});
  }
}
assert.equal(errors.length,0,JSON.stringify(errors));
assert.equal(badAssets.length,0,JSON.stringify(badAssets));
await browser.close();
await writeFile(new URL('navigation-legal-results.json',out),JSON.stringify({records,errors,badAssets},null,2));
console.log('Navigation/legal checks passed: '+records.length+' cases');
