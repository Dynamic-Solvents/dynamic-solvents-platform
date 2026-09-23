import { expect, test } from "@playwright/test";

test("verified invitation fragment reaches account setup using runtime public configuration", async ({ page }) => {
  await page.setViewportSize({ width: 820, height: 1180 });
  const payload = Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
  const accessToken = `eyJhbGciOiJIUzI1NiJ9.${payload}.test-signature`;
  await page.route("**/api/auth/config", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    body: JSON.stringify({ url: "https://auth-test.supabase.co", publishableKey: "public-test-key" }),
  }));
  await page.route("https://auth-test.supabase.co/auth/v1/user", (route) => route.fulfill({
    status: 200, contentType: "application/json",
    headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
    body: JSON.stringify({ id: "00000000-0000-4000-8000-000000000001", email: "invited@example.com", email_confirmed_at: new Date().toISOString(), app_metadata: {}, user_metadata: {}, aud: "authenticated" }),
  }));
  await page.route("**/api/auth/session", (route) => route.fulfill({ status: 200, contentType: "application/json", body: '{"authenticated":true}' }));
  await page.route("**/login/setup", (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<h1>Set up your account.</h1>" }));

  await page.goto(`/login#access_token=${accessToken}&refresh_token=test-refresh&type=invite`);
  await expect(page).toHaveURL(/\/login\/setup$/);
  await expect(page.getByRole("heading", { name: "Set up your account." })).toBeVisible();
});

test("temporary handoff failure offers retry without calling the link expired", async ({ page }) => {
  await page.route("**/api/auth/config", (route) => route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"unavailable"}' }));
  await page.goto("/login#access_token=temporary&refresh_token=temporary&type=invite");
  await expect(page.getByRole("heading", { name: "We could not finish signing you in." })).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(page).not.toHaveURL(/access_token=/);
});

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
  await expect(page.getByRole("heading", { level: 1, name: "The page you are looking for is not here." })).toBeVisible();
  await expect(page.getByRole("img", { name: "Dynamic Solvents" })).toBeVisible();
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
