import { expect, test } from "@playwright/test";

test("operator retains offline proof and replays it once after reconnecting", async ({ page, context, browserName }) => {
  const token = "a".repeat(64);
  const task = { grantId: "11111111-1111-4111-8111-111111111111", reference: "DS-TEST",
    assignee: "Pilot operator", vehicle: "TEST-1", movementStatus: "dispatched",
    instructions: "Synthetic task", operationsContact: "Call operations", expiresAt: new Date(Date.now() + 86400000).toISOString(),
    stops: [
      { id: "22222222-2222-4222-8222-222222222222", type: "pickup", name: "Depot", address: "Synthetic address" },
      { id: "33333333-3333-4333-8333-333333333333", type: "delivery", name: "Customer", address: "Synthetic destination" },
    ], reports: [] };
  // Keep the network boundary synthetic while exercising the real page, service
  // worker shell and IndexedDB on each browser engine.
  await page.addInitScript(({ task }) => {
    window.__received = [];
    const original = window.fetch.bind(window);
    window.fetch = async (input, options) => {
      const url = String(input);
      if (!url.startsWith("/api/driver/")) return original(input, options);
      if (localStorage.getItem("test-offline") === "1") throw new TypeError("Network unavailable");
      if (url.endsWith("/task")) return new Response(JSON.stringify(task), { status: 200, headers: { "content-type": "application/json" } });
      if (url.endsWith("/reports")) window.__received.push(JSON.parse(String(options?.body ?? "{}")));
      return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
    };
  }, { task });
  await page.goto(`/driver/#${token}`);
  await page.getByRole("button", { name: "Open assigned task" }).click();
  await expect(page.getByRole("heading", { name: "DS-TEST" })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.evaluate(() => localStorage.setItem("test-offline", "1"));
  // Playwright WebKit's Windows network emulator disables Blob/File I/O and
  // cannot reload the service worker shell. Its API transport still fails in
  // this test; physical Safari offline reload remains a pilot device gate.
  if (browserName !== "webkit") await context.setOffline(true);
  await page.locator("#kind").selectOption("completion");
  await page.evaluate(() => {
    const binary = atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==");
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    const transfer = new DataTransfer(); transfer.items.add(new File([bytes], "synthetic.png", { type: "image/png" }));
    document.querySelector("#proof").files = transfer.files;
  });
  await page.getByRole("button", { name: "Save report" }).click();
  await expect(page.locator("#queue-summary")).toContainText("1 pending or failed");
  await page.reload();
  await expect(page.getByRole("heading", { name: "DS-TEST" })).toBeVisible();
  await expect(page.locator("#queue-summary")).toContainText("1 pending or failed");
  if (browserName !== "webkit") await context.setOffline(false);
  await page.evaluate(() => localStorage.removeItem("test-offline"));
  await page.getByRole("button", { name: "Retry pending reports" }).click();
  await expect(page.locator("#queue-summary")).toContainText("0 pending or failed; 1 received");
  const received = await page.evaluate(() => window.__received.map((entry) => entry.report?.id));
  expect(received).toHaveLength(1);
  expect(new Set(received).size).toBe(1);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "Log out and clear this device" }).click();
  await expect(page.locator("#queue-summary")).toContainText("0 pending or failed");
});

test("storage failure stops capture and gives a staff recovery route", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { configurable: true, value: {
      open() { throw new DOMException("Storage disabled", "SecurityError"); },
    } });
  });
  await page.goto("/driver/");
  await expect(page.locator("#status")).toContainText("Device storage is unavailable or full");
  await expect(page.locator("#status")).toContainText("call operations");
  await expect(page.locator("#save")).toBeDisabled();
});
