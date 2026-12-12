import { expect, test } from "@playwright/test";

function collectBrowserErrors(page, baseURL) {
  const errors = [];
  const localOrigin = new URL(baseURL).origin;

  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("requestfailed", (request) => {
    if (new URL(request.url()).origin === localOrigin) {
      errors.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText ?? "request failed"}`);
    }
  });

  return errors;
}

test("production Worker serves CSS, JavaScript, and media with correct content types", async ({ page, baseURL }) => {
  const browserErrors = collectBrowserErrors(page, baseURL);
  const assetResponses = [];
  const localOrigin = new URL(baseURL).origin;

  page.on("response", (response) => {
    const resourceType = response.request().resourceType();
    if (
      new URL(response.url()).origin === localOrigin &&
      ["stylesheet", "script", "image", "font"].includes(resourceType)
    ) {
      assetResponses.push({
        response,
        resourceType,
      });
    }
  });

  const documentResponse = await page.goto("/", { waitUntil: "networkidle" });
  expect(documentResponse?.status()).toBe(200);

  await page.locator("img").evaluateAll((images) => {
    for (const image of images) image.loading = "eager";
  });
  await page.waitForLoadState("networkidle");

  const resourceTypes = assetResponses.map(({ resourceType }) => resourceType);
  expect(resourceTypes).toContain("stylesheet");
  expect(resourceTypes).toContain("script");
  expect(resourceTypes).toContain("image");

  for (const { response, resourceType } of assetResponses) {
    expect(response.status(), response.url()).toBe(200);
    const contentType = response.headers()["content-type"] ?? "";

    if (resourceType === "stylesheet") expect(contentType).toMatch(/^text\/css\b/i);
    if (resourceType === "script") expect(contentType).toMatch(/javascript/i);
    if (resourceType === "image") expect(contentType).toMatch(/^image\//i);
    if (resourceType === "font") expect(contentType).toMatch(/font|octet-stream/i);
  }

  await page.locator("img").evaluateAll((images) => Promise.all(images.map((image) => image.decode())));
  await page.evaluate(() => document.fonts.ready);

  expect(browserErrors).toEqual([]);
});

test("mobile navigation hydrates and the branded 404 returns home", async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "networkidle" });

  const menuButton = page.getByRole("button", { name: "Toggle navigation" });
  await expect(menuButton).toBeVisible();
  await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  await menuButton.click();
  await expect(menuButton).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();

  const notFoundResponse = await page.goto("/this-page-does-not-exist", { waitUntil: "networkidle" });
  expect(notFoundResponse?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: /This page is\s*off the route\./ })).toBeVisible();
  await expect(page.getByRole("img", { name: "Dynamic Solvents" }).first()).toBeVisible();
  await page.getByRole("link", { name: "Back to home" }).click();
  await expect(page).toHaveURL(new URL("/", baseURL).toString());
  await expect(page.getByRole("button", { name: "Toggle navigation" })).toBeVisible();
});

test("enquiry validation names invalid fields, associates errors, and preserves entries", async ({ page }) => {
  await page.goto("/contact", { waitUntil: "networkidle" });
  const form = page.locator("form.contact-form");
  await form.evaluate((element) => {
    element.noValidate = true;
    element.querySelectorAll("[required]").forEach((control) => control.removeAttribute("required"));
  });

  await form.locator('[name="name"]').fill("A");
  await form.locator('[name="email"]').fill("not-an-email");
  await form.locator('[name="message"]').fill("Short");
  await form.getByRole("button", { name: "Send enquiry" }).click();

  const errors = form.getByRole("alert");
  await expect(errors).toContainText("Full name");
  await expect(errors).toContainText("Email address");
  await expect(errors).toContainText("Message");
  await expect(errors).toContainText("Consent");
  await expect(form.locator('[name="email"]')).toHaveAttribute("aria-invalid", "true");
  await expect(form.locator('[name="email"]')).toHaveAttribute("aria-describedby", /enquiry-contact-email-error/);
  await expect(form.locator('[name="name"]')).toHaveValue("A");
  await expect(form.locator('[name="email"]')).toHaveValue("not-an-email");
  await expect(form.locator('[name="message"]')).toHaveValue("Short");
});

for (const viewport of [{ width: 820, height: 1180 }, { width: 1024, height: 1366 }]) {
  for (const mode of ["normal", "reduce", "no-script"]) {
    test(`Services scrolls cleanly on an ${viewport.width}px touch viewport (${mode})`, async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        viewport,
        hasTouch: true,
        isMobile: true,
        javaScriptEnabled: mode !== "no-script",
        reducedMotion: mode === "reduce" ? "reduce" : "no-preference",
      });
      try {
        const page = await context.newPage();
        expect((await page.goto(new URL("/services", baseURL).href))?.status()).toBe(200);
        // Poll from Playwright rather than await an in-page promise in a script-disabled context.
        await expect.poll(() => page.evaluate(() => document.fonts.status)).toBe("loaded");
        await expect(page.getByText("On this page", { exact: true })).toHaveCount(0);
        const cards = page.locator(".ip-svc-list > article");
        await expect(cards).toHaveCount(6);
        const anchors = await cards.evaluateAll(elements => elements.map(element => element.id));
        expect(anchors.every(Boolean) && new Set(anchors).size === 6).toBe(true);

        let last = 0;
        let bottom = false;
        for (let step = 0; step < 65; step++) {
          await page.evaluate(() => { window.scrollBy({ top: 300, behavior: "instant" }); });
          // The browser can scroll and paint with scripts disabled, but it may never invoke an
          // in-page animation-frame callback. Yield from the test runner instead.
          await page.waitForTimeout(45);
          const m = await page.evaluate(() => ({
            y: window.scrollY,
            width: document.documentElement.scrollWidth,
            viewport: window.innerWidth,
            atEnd: window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2,
          }));
          expect(m.y).toBeGreaterThanOrEqual(last - 1);
          expect(m.width).toBeLessThanOrEqual(m.viewport + 1);
          last = m.y;
          if (m.atEnd) { bottom = true; break; }
        }
        expect(bottom).toBe(true);
        if (mode === "normal") {
          await expect.poll(() => page.locator(".ip-svc-arrived").count()).toBeGreaterThan(0);
        } else {
          expect(await page.locator(".ip-svc-copy").evaluateAll(nodes => nodes.every(node => {
            const style = getComputedStyle(node);
            return style.opacity === "1" && style.animationName === "none";
          }))).toBe(true);
        }
      } finally {
        await context.close();
      }
    });
  }
}

test("public launch shows a workspace closure page and keeps public entry points available", async ({ page, request }) => {
  for (const path of ["/login", "/staff-login", "/operations", "/portal", "/client", "/staff",
    "/login/reset", "/operations/people", "/portal/invitation", "/staff/today", "/auth/callback", "/auth/confirm"]) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(303);
    expect(new URL(response.headers()["location"], response.url()).pathname, path).toBe("/workspace-closed");
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Workspace closed for now" })).toBeVisible();
  await page.keyboard.press("Tab");
  const home = page.getByRole("link", { name: "Back to the website" });
  await expect(home).toBeFocused();
  expect((await home.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/$/);

  for (const path of ["/api/operations", "/api/operations/jobs", "/api/client", "/api/staff", "/api/staff/invitations"]) {
    for (const method of ["GET", "POST"]) {
      const response = await request.fetch(path, { method, maxRedirects: 0 });
      expect(response.status(), path).toBe(503);
      expect(await response.json()).toEqual({ error: "Workspace access is temporarily unavailable." });
      expect(response.headers()["cache-control"]).toContain("no-store");
    }
  }

  for (const [path, method] of [
    ["/api/careers/admin", "GET"], ["/api/careers/admin", "PATCH"],
    ["/api/careers/admin/cv/00000000-0000-4000-8000-000000000001", "GET"],
    ["/api/careers/vacancies", "POST"],
  ]) {
    const response = await request.fetch(path, { method, maxRedirects: 0 });
    expect(response.status(), path).toBe(503);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.json()).toEqual({ error: "Workspace access is temporarily unavailable." });
  }

  for (const path of ["/contact", "/request-a-quote", "/careers", "/driver/"]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
});

test("Turnstile fits a 320px phone and resizes without duplicate widgets", async ({ page }) => {
  await page.route("**/api/turnstile", route => route.fulfill({ json: { sitekey: "fixture" } }));
  await page.route("https://challenges.cloudflare.com/turnstile/v0/api.js?*", route => route.fulfill({
    contentType: "application/javascript",
    body: `
      const widgets = new Map();
      window.turnstile = {
        render(host, { size, action }) {
          const frame = document.createElement("iframe");
          frame.title = "Synthetic " + action;
          frame.dataset.size = size;
          frame.style.cssText = "display:block;border:0;" + (size === "compact"
            ? "width:150px;height:140px" : "width:100%;min-width:300px;height:65px");
          host.appendChild(frame);
          const id = crypto.randomUUID();
          widgets.set(id, frame);
          return id;
        },
        remove(id) { widgets.get(id).remove(); widgets.delete(id); }
      };
    `,
  }));
  for (const [path, action] of [["/contact", "contact"], ["/request-a-quote", "quote"]]) {
    await page.setViewportSize({ width: 320, height: 844 });
    await page.goto(path);
    const frame = page.getByTitle("Synthetic " + action);
    for (const width of [320, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(frame).toHaveAttribute("data-size", width === 320 ? "compact" : "flexible");
      await expect(frame).toHaveCount(1);
      await frame.scrollIntoViewIfNeeded();
      await expect(frame).toBeInViewport({ ratio: 1 });
      const box = await frame.boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
  }
});
