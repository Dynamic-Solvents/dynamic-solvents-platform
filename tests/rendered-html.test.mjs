import assert from "node:assert/strict";
import test from "node:test";

async function render(path = "/", env = {
  ASSETS: {
    fetch: async () => new Response("Not found", { status: 404 }),
  },
}) {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { accept: "text/html" },
    }),
    env,
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("bundled API failures emit a single safe event per request", async (t) => {
  const entries = [];
  t.mock.method(console, "info", (...args) => entries.push(args));
  for (const path of ["/api/operations?fixture=private", "/api/client/jobs/private", "/api/staff"]) {
    const response = await render(path);
    assert.equal(response.status, 503);
  }
  const { default: worker } = await import("../dist/server/index.js");
  for (const path of ["/api/enquiries", "/api/careers/applications"]) {
    const response = await worker.fetch(new Request("http://localhost" + path + "?test=private", {
      method: "POST", headers: { origin: "https://fixture.invalid" }, body: "private",
    }), {}, { waitUntil() {}, passThroughOnException() {} });
    assert.equal(response.status, 403);
  }
  assert.equal(entries.length, 5);
  const routes = ["other_api", "other_api", "other_api", "enquiries", "career_applications"];
  const ids = new Set();
  for (const args of entries) {
    assert.equal(args.length, 1);
    const entry = JSON.parse(args[0]);
    assert.match(entry.id, /^[a-f0-9-]{36}$/);
    const route = routes.shift();
    assert.deepEqual(entry, { route, status: route === "other_api" ? 503 : 403, outcome: "error", id: entry.id });
    ids.add(entry.id);
  }
  assert.equal(ids.size, 5);
});

test("server-renders the Dynamic Solvents homepage and primary navigation", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Dynamic Solvents \| Southern Africa Logistics<\/title>/i);
  assert.match(html, /Freight.*that.*moves.*industry/i);
  assert.match(html, /Containerised, bulk and reefer logistics/i);
  assert.match(html, /aria-label="Primary navigation"/);

  for (const href of ["/about", "/services", "/industries", "/safety-compliance", "/resources", "/contact"])
    assert.match(html, new RegExp(`href="${href}"`));

  assert.match(html, /Request a quote/);
  assert.match(html, /src="\/dynamic-solvents-logo\.webp"/);
  assert.doesNotMatch(html, /\/_vinext\/image/);
  assert.doesNotMatch(html, /Your site is taking shape|Codex is working|react-loading-skeleton/i);
});

test("server-renders the global footer and legal navigation", async () => {
  const response = await render();
  const html = await response.text();

  assert.match(html, /© 2026 Dynamic Solvents \(Pty\) Ltd\./);
  assert.match(html, /Reliable containerised, bulk and reefer logistics/i);
  assert.match(html, /aria-label="Legal"/);

  for (const href of ["/legal/privacy", "/legal/terms", "/legal/popia", "/legal/cookies", "/legal/accessibility"])
    assert.match(html, new RegExp(`href="${href}"`));
});

test("renders the branded not-found page with a clear route home", async () => {
  const response = await render("/this-page-does-not-exist");
  assert.equal(response.status, 404);

  const html = await response.text();
  assert.match(html, /This page is<br\/?>\s*<em>off the route\.<\/em>/i);
  assert.match(html, /address may be mistyped|page has moved/i);
  assert.match(html, /href="\/"[^>]*>Back to home<\/a>/i);
  assert.match(html, /src="\/dynamic-solvents-logo\.webp"[^>]*alt="Dynamic Solvents"/i);
});

test("stale image-optimizer requests fail safely without a hosting asset binding", async () => {
  const response = await render("/_vinext/image?url=%2Fhero-port-truck.png&w=640&q=75", {});
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("server-renders the Services phone crop without changing the desktop hero", async () => {
  const response = await render("/services");
  assert.equal(response.status, 200);
  const html = await response.text();
  const picture = (html.match(/<picture\b[^>]*>[\s\S]*?<\/picture>/g) ?? [])
    .find(value => value.includes("/media/hero-regional-road-phone"));
  assert.ok(picture, "Services must include the phone crop");
  assert.match(picture, /<source[^>]+media="\(max-width: 600px\)"[^>]+srcset="[^"]*hero-regional-road-phone[^"]*\.avif/i);
  assert.match(picture, /<source[^>]+media="\(max-width: 600px\)"[^>]+srcset="[^"]*hero-regional-road-phone[^"]*\.webp/i);
  assert.match(picture, /<img[^>]+src="\/media\/hero-regional-road\.webp"/i);
  assert.match(picture, /fetchpriority="high"/i);
  assert.match(picture, /loading="eager"/);
});

test("the image optimizer fails closed without its transformation binding", async () => {
  const response = await render("/_vinext/image?url=%2Flogo.png&w=640&q=75");
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("built Worker protects pages, redirects, closed APIs and errors like static assets", async () => {
  const { readFile } = await import("node:fs/promises");
  const manifest = await readFile(new URL("../dist/client/_headers", import.meta.url), "utf8");
  const [glob, ...rules] = manifest.trim().split("\n");
  assert.equal(glob, "/*");
  assert.equal(rules.length, 5);
  for (const [path, status] of [["/", 200], ["/login", 303], ["/api/operations", 503],
    ["/_vinext/image", 404], ["/missing-fixture", 404]]) {
    const response = await render(path);
    assert.equal(response.status, status, path);
    for (const line of rules) {
      const [name, ...parts] = line.trim().split(": ");
      const value = parts.join(": ");
      const expected = name === "Referrer-Policy" && [303, 503].includes(status) ? "no-referrer" : value;
      assert.equal(response.headers.get(name), expected, path + " " + name);
    }
    const csp = response.headers.get("content-security-policy");
    assert.match(csp, /frame-ancestors 'none'/);
    assert.match(csp, /frame-src https:\/\/challenges\.cloudflare\.com;/);
    assert.equal(response.headers.get("x-content-type-options"), "nosniff");
    assert.equal(response.headers.get("strict-transport-security"), "max-age=31536000");
    await response.body?.cancel();
  }
});
