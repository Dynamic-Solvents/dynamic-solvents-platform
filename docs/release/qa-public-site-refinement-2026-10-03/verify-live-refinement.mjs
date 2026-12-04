import { chromium } from '@playwright/test';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const base = 'https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site';
const output = new URL('LIVE-VERIFICATION.json', import.meta.url);
const spec = JSON.parse(await fs.readFile(new URL('../../design/public-site-2026-10-02/ROUTE-DESIGNS.json', import.meta.url)));
const routes = spec.routes.filter(r => r.routeKind === 'concrete' && r.key !== 'team').map(r => ({ key:r.key, path:r.route }));
routes.push({ key:'login', path:'/login' }, { key:'team-withheld', path:spec.routes.find(r=>r.key==='team').route, expected:404 });
const browser = await chromium.launch();
const context = await browser.newContext({ reducedMotion:'reduce' });
await context.addInitScript(() => localStorage.setItem('ds.cookie-choice.v1', JSON.stringify({ schemaVersion:1, noticeVersion:'2026-10-02-essential-only', choice:'acknowledged', expiresAt:Date.now()+15552000000 })));
const page = await context.newPage();
const errors=[], badAssets=[], records=[], layouts=[];
page.on('pageerror', e => errors.push(e.message));
page.on('response', r => { if (['image','stylesheet','font','script'].includes(r.request().resourceType()) && r.status()>=400) badAssets.push({ url:r.url(), status:r.status() }); });
try {
  const response = await page.goto(base+'/', { waitUntil:'networkidle', timeout:60000 });
  assert.equal(response.status(), 200);
  for (let i=0; i<routes.length; i+=4) {
    const checks = await page.evaluate(async group => Promise.all(group.map(async route => {
      const response = await fetch(route.path, { cache:'no-store' });
      const html = await response.text();
      const d = new DOMParser().parseFromString(html, 'text/html');
      return { ...route, expected:route.expected??200, status:response.status, h1:d.querySelector('h1')?.textContent,
        footerGroups:[...d.querySelectorAll('[data-public-footer] .ps-footer-group h3')].map(x=>x.textContent),
        teamAdvertised:[...d.querySelectorAll('nav a,footer a')].some(x=>['/team','/meet-the-team'].includes(x.getAttribute('href'))),
        legalMetadata:d.querySelector('#document-status')?.textContent,
        hasAddress:html.includes('7 Rossiter Street'),
        heroEyebrow:d.querySelector('[data-hero-eyebrow]')?.textContent,
        hasObsoleteRegistrationQualification:html.includes('completed regulator registration has not been independently verified'),
        canonical:d.querySelector('link[rel="canonical"]')?.getAttribute('href') };
    })), routes.slice(i,i+4));
    for (const r of checks) {
      assert.equal(r.status,r.expected,r.path); assert.ok(r.h1,r.path);
      // Withheld Team uses the existing branded 404, rather than a public page template.
      if (r.expected !== 404) assert.deepEqual(r.footerGroups,['Services','Who we help','Company','Resources','Contact'],r.path);
      assert.equal(r.teamAdvertised,false);
      if (r.path.startsWith('/legal/')) {
        assert.ok(r.legalMetadata.includes('Published'));
        assert.ok(!r.legalMetadata.includes('Draft'));
        assert.ok(r.legalMetadata.includes('3 October 2026'));
        assert.equal(r.heroEyebrow,'Legal & governance');
        assert.equal(r.hasObsoleteRegistrationQualification,false);
        if (['/legal/privacy','/legal/popia','/legal/terms','/legal/paia'].includes(r.path)) assert.ok(r.hasAddress);
      }
    }
    records.push(...checks); console.log(`Verified live SSR destinations ${records.length}/${routes.length}`);
  }
  for (const [width,height] of [[1440,900],[390,844],[320,720]]) {
    await page.setViewportSize({ width,height });
    await page.goto(base+'/', { waitUntil:'networkidle' });
    await page.locator('footer').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const img = document.querySelector('.ps-footer-brand img');
      return img?.complete && img.naturalWidth > 0;
    });
    const x = await page.evaluate(() => ({
      width:innerWidth, scrollWidth:document.documentElement.scrollWidth,
      nodes:[...document.querySelectorAll('[data-plan-graphic="home"] [data-graphic-node]')].map(el=>getComputedStyle(el).fill),
      services:document.querySelector('.ps-footer-group').querySelectorAll('a').length,
      logoComplete:document.querySelector('.ps-footer-brand img')?.complete,
      logoNatural:document.querySelector('.ps-footer-brand img')?.naturalWidth,
      loaderVisible:!!document.querySelector('.ps-navigation-loading'),
      correspondence:document.querySelector('footer').textContent.includes('7 Rossiter Street')
    }));
    assert.ok(x.scrollWidth<=width+1);
    assert.deepEqual(x.nodes,['rgb(84, 172, 255)','rgb(84, 172, 255)','rgb(84, 172, 255)']);
    assert.equal(x.services,6); assert.ok(x.logoComplete&&x.logoNatural>0);
    assert.equal(x.loaderVisible,false); assert.ok(x.correspondence); layouts.push(x);
  }
  const contracts = await page.evaluate(async () => {
    const intake=await fetch('/api/enquiries',{method:'POST',headers:{'content-type':'application/json'},body:'{}'});
    const staff=await fetch('/api/operations/enquiries');
    const sitemap=await fetch('/sitemap.xml'); const xml=await sitemap.text();
    return {invalidIntake:intake.status,anonymousStaff:staff.status,sitemapStatus:sitemap.status,
      teamIndexed:xml.includes('/team')||xml.includes('meet-the-team'),privateIndexed:['/operations','/driver','/client','/admin'].some(p=>xml.includes(p)),legalUrls:(xml.match(/\/legal\//g)||[]).length};
  });
  assert.equal(contracts.invalidIntake,400); assert.equal(contracts.anonymousStaff,403);
  assert.equal(contracts.sitemapStatus,200); assert.equal(contracts.teamIndexed,false);
  assert.equal(contracts.privateIndexed,false); assert.equal(contracts.legalUrls,6);
  assert.equal(errors.length,0,JSON.stringify(errors)); assert.equal(badAssets.length,0,JSON.stringify(badAssets));
  await fs.writeFile(output,JSON.stringify({base,checkedAtUTC:new Date().toISOString(),version:Number(process.env.DS_DEPLOYED_VERSION??17),result:'passed',scope:'Anonymous real pages/assets/footer/reflow/SSR legal metadata/sitemap and invalid or denied API requests; no new business submissions',records,layouts,contracts,pageErrors:errors,badAssets},null,2)+'\n');
  console.log(JSON.stringify({destinations:records.length,layouts:layouts.length,contracts,result:'passed'}));
} finally { await browser.close(); }
