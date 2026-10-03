import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
import assert from "node:assert/strict";

const base = process.env.DS_PUBLIC_PREVIEW ?? "http://127.0.0.1:4190";
const output = new URL("./", import.meta.url).pathname;
await fs.mkdir(output + "captures", { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const results = [];
try {
  for (const [width, height] of [[1440, 900], [768, 1024], [390, 844], [320, 720]]) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
    await page.addInitScript(() => localStorage.setItem("ds.cookie-choice.v1", JSON.stringify({ schemaVersion: 1, noticeVersion: "2026-10-02-essential-only", choice: "acknowledged", expiresAt: Date.now() + 15552000000 })));
    await page.goto(base, { waitUntil: "networkidle" });
    await page.locator("footer").scrollIntoViewIfNeeded();
    const data = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, footer: document.querySelector("footer").getBoundingClientRect().height, groups: [...document.querySelectorAll("[data-public-footer] .ps-footer-group h3")].map(x => x.textContent), nodes: [...document.querySelectorAll("[data-graphic-node]")].map(x => getComputedStyle(x).fill) }));
    assert.ok(data.scrollWidth <= width + 1, "no overflow at " + width);
    assert.equal(data.nodes[0], "rgb(84, 172, 255)");
    assert.deepEqual(data.groups, ["Services", "Who we help", "Company", "Resources", "Contact"]);
    results.push(data);
    // Normalize footer-only comparisons by removing unrelated fixed header pixels.
    await page.locator("[data-public-navigation]").evaluate(x => x.style.visibility = "hidden");
    await page.locator("footer").screenshot({ path: output + `captures/static-footer-${width}.png` });
    await page.close();
  }
  const page = await browser.newPage();
  await page.goto(base + "/industries", { waitUntil: "networkidle" });
  for (const id of ["importers-exporters", "manufacturing", "retail-distribution", "construction-projects", "temperature-sensitive", "regulated-cargo"]) assert.equal(await page.locator("#" + id).count(), 1, id);
  await fs.writeFile(output + "STATIC-RESULTS.json", JSON.stringify({ normalization: "Footer-only captures hide the unrelated fixed header; application CSS unchanged", results, industryAnchors: 6 }, null, 2));
  console.log(JSON.stringify(results));
} finally { await browser.close(); }
