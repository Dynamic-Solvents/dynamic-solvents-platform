import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests", testMatch: "operator-cross-device.spec.mjs", workers: 1, reporter: "list",
  use: { baseURL: "http://127.0.0.1:4174", headless: true, serviceWorkers: "allow" },
  projects: [
    { name: "android-chrome", use: { ...devices["Pixel 7"] } },
    { name: "iphone-safari", use: { ...devices["iPhone 15"] } },
    { name: "ipad-safari", use: { ...devices["iPad (gen 7)"] } },
    { name: "desktop-chrome", use: { browserName: "chromium", viewport: { width: 1440, height: 900 } } },
    { name: "desktop-edge", use: { browserName: "chromium", channel: "msedge", viewport: { width: 1440, height: 900 } } },
    { name: "desktop-safari-engine", use: { browserName: "webkit", viewport: { width: 1440, height: 900 } } },
  ],
  webServer: { command: "npm run start -- --port 4174 --var NEXT_PUBLIC_SUPABASE_URL:https://example.supabase.co --var NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:sb_publishable_inert_render_fixture", url: "http://127.0.0.1:4174",
    timeout: 120_000, reuseExistingServer: !process.env.CI },
});
