import test from "node:test";
import assert from "node:assert/strict";
import robots from "../app/robots";
import sitemap from "../app/sitemap";
import { PRIVATE_PATHS, PUBLIC_PATHS, siteUrl } from "../app/site-url";

test("site URL falls back to the production origin and refuses plain http", () => {
  assert.equal(siteUrl(undefined).origin, "https://dynamicsolvents.co.za");
  assert.equal(siteUrl("not a url").origin, "https://dynamicsolvents.co.za");
  assert.equal(siteUrl("http://dynamicsolvents.co.za").origin, "https://dynamicsolvents.co.za");
  assert.equal(siteUrl("https://preview.example.test/path").href, "https://preview.example.test/");
});

test("robots keeps every signed-in and token route out of search", () => {
  const rule = robots().rules;
  const disallow = (Array.isArray(rule) ? rule[0] : rule).disallow;
  for (const path of ["/operations", "/staff", "/portal", "/client", "/driver", "/login", "/api/"])
    assert.ok(([] as string[]).concat(disallow ?? []).includes(path), path);
  assert.match(String(robots().sitemap), /\/sitemap\.xml$/);
});

test("sitemap lists only public pages", () => {
  const urls = sitemap().map(({ url }) => new URL(url).pathname);
  for (const path of PUBLIC_PATHS) assert.ok(urls.includes(path), path);
  assert.ok(urls.includes("/legal/privacy"));
  for (const url of urls) assert.ok(!PRIVATE_PATHS.some((p) => url.startsWith(p.replace(/\/$/, ""))), url);
});
