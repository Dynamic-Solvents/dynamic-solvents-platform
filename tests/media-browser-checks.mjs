// Run through playwright-cli run-code after removing the export-default prefix.
// Uses the selected page's origin, so the same checks cover local and published builds.
export default async function verifyMedia(page) {
  const origin = page.url().split("/").slice(0, 3).join("/");
  const check = (condition, message) => { if (!condition) throw new Error(message); };
  const hero = ".regional-hero";
  const road = '[data-clip="regional-road-v1"]';
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto(origin, { waitUntil: "domcontentloaded", timeout: 60000 });
  await page.waitForFunction(() => {
    const image = document.querySelector('.regional-hero .hero-media img');
    return image?.complete && image.naturalWidth > 0;
  });
  check(await page.locator(`${hero} video`).count() === 0, "Hero unexpectedly mounted a video");
  check(await page.locator(".site-header .brand img").getAttribute("src") === "/dynamic-solvents-logo.png", "Actual Dynamic Solvents logo is missing");
  check(await page.locator(`${road} video`).count() === 0, "Road video loaded before entering view");
  await page.locator(road).scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('.trade-media video')?.currentTime > 0.1);
  await page.getByRole("button", { name: "Pause regional road video", exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.trade-media video').paused);
  const stopped = await page.locator(`${road} video`).evaluate(v => v.currentTime);
  await page.waitForTimeout(350);
  check(await page.locator(`${road} video`).evaluate(v => v.currentTime) === stopped, "Manual pause failed");
  await page.locator(hero).scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  check(await page.locator(`${road} video`).evaluate(v => v.paused && v.currentTime === stopped), "Manual pause lost on scrolling");
  await page.locator(road).scrollIntoViewIfNeeded();
  check(await page.locator(`${road} video`).evaluate(v => v.paused), "Offscreen video is playing");
  const resume = page.getByRole("button", { name: "Resume regional road video", exact: true });
  await resume.focus();
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !document.querySelector('.trade-media video').paused);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForFunction(() => document.querySelector('.trade-media video').paused);
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForFunction(() => document.querySelector('.trade-media [data-finished="true"]'), { timeout: 20000 });
  check(await page.locator(`${road} .video-final-frame`).count() === 1, "Missing road end frame");
  await page.locator(hero).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  check(await page.locator(`${road} video`).evaluate(v => v.ended && v.paused && v.muted && !v.loop), "Road restarted or is audible");
  check(await page.locator(`${hero} .hero-media img`).evaluate(img => img.complete && img.naturalWidth > 0), "Hero still image did not load");
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Desktop overflow");
  await page.screenshot({ path: "output/playwright/media-desktop-verified.png" });
  console.log("PASS: static branded hero, lazy road video, keyboard pause/resume, offscreen/hidden pause, full playback and final hold");

  for (const mode of ["mobile", "reduced-motion", "save-data", "autoplay-blocked", "network-error"]) {
    const context = await page.context().browser().newContext({
      viewport: mode === "mobile" ? { width: 390, height: 844 } : { width: 1440, height: 1000 },
      reducedMotion: mode === "reduced-motion" ? "reduce" : "no-preference",
    });
    try {
      if (mode === "save-data") await context.addInitScript(() => {
        Object.defineProperty(navigator, "connection", { value: Object.assign(new EventTarget(), { saveData: true }) });
      });
      if (mode === "autoplay-blocked") await context.addInitScript(() => {
        HTMLMediaElement.prototype.play = () => Promise.reject(new DOMException("Test autoplay policy", "NotAllowedError"));
      });
      if (mode === "network-error") await context.route("**/*.mp4", route => route.abort());
      const testPage = await context.newPage();
      const requests = [];
      testPage.on("request", request => { if (request.url().includes(".mp4")) requests.push(request.url()); });
      await testPage.goto(origin, { waitUntil: "domcontentloaded", timeout: 60000 });
      await testPage.waitForTimeout(1000);
      await testPage.locator(road).scrollIntoViewIfNeeded();
      await testPage.waitForTimeout(1000);
      check(await testPage.locator("video").count() === 0, `${mode}: video not replaced by static fallback`);
      if (["mobile", "reduced-motion", "save-data"].includes(mode)) check(requests.length === 0, `${mode}: video requested`);
      check(await testPage.locator(`${road} picture img`).evaluate(img => img.complete && img.naturalWidth > 0), `${mode}: missing static image`);
      check(await testPage.locator(`${hero} .hero-media img`).evaluate(img => img.complete && img.naturalWidth > 0), `${mode}: missing hero image`);
      check(await testPage.locator(".site-header .brand img").getAttribute("src") === "/dynamic-solvents-logo.png", `${mode}: actual logo is missing`);
      check(await testPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${mode}: horizontal overflow`);
      if (mode === "mobile") {
        await testPage.locator(hero).scrollIntoViewIfNeeded();
        await testPage.screenshot({ path: "output/playwright/media-mobile-verified.png" });
      }
      console.log(`PASS: ${mode}`);
    } finally { await context.close(); }
  }
}
