import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import test from "node:test";
import { promisify } from "node:util";

// Public render tests use inert configuration and no authenticated sessions.
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://example.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??= "sb_publishable_inert_render_fixture";

const primaryOrigin = "https://dynamicsolvents.co.za";
const runNode = promisify(execFile);

const routes = [
  "/", "/about", "/services", "/industries", "/coverage", "/safety-compliance",
  "/resources", "/faqs", "/company-profile", "/careers", "/contact", "/request-a-quote",
  ...["containerised", "break-bulk", "reefer", "bonded", "import-export", "dangerous-goods"].map((key) => `/services/${key}`),
  "/resources/cargo-planning-guide", "/resources/quote-checklist",
  ...["privacy", "terms", "popia", "cookies", "accessibility", "paia"].map((key) => `/legal/${key}`),
  "/login",
];

const publicRoutes = routes.filter((path) => path !== "/login");
const serviceTitleSubjects = new Map([
  ["/services/containerised", /container/i],
  ["/services/break-bulk", /(?:break[ -]?)?bulk/i],
  ["/services/reefer", /reefer|refrigerated/i],
  ["/services/bonded", /bonded/i],
  ["/services/import-export", /import.*export|export.*import/i],
  ["/services/dangerous-goods", /dangerous goods/i],
]);

function decodeHtml(text) {
  return text.replace(/&(?:amp|quot|apos|lt|gt|#\d+|#x[\da-f]+);/gi, (entity) => {
    const named = { "&amp;": "&", "&quot;": '"', "&apos;": "'", "&lt;": "<", "&gt;": ">" };
    if (entity.toLowerCase() in named) return named[entity.toLowerCase()];
    return String.fromCodePoint(Number.parseInt(entity.slice(entity[2].toLowerCase() === "x" ? 3 : 2, -1), entity[2].toLowerCase() === "x" ? 16 : 10));
  });
}

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([^\s=<>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map(([, name, doubleQuoted, singleQuoted]) => [name.toLowerCase(), decodeHtml(doubleQuoted ?? singleQuoted)]));
}

function tags(html, name) {
  return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, "gi"))].map(([tag]) => attributes(tag));
}

function meta(html, name) {
  const matches = tags(html, "meta").filter((tag) => tag.name === name || tag.property === name);
  assert.equal(matches.length, 1, `one ${name} metadata tag`);
  assert.ok(matches[0].content, `${name} has content`);
  return matches[0].content;
}

function canonicalUrls(html) {
  return tags(html, "link").filter((tag) => tag.rel === "canonical").map((tag) => tag.href);
}

function hasSchemaType(node, type) {
  return [node["@type"]].flat().includes(type);
}

function structuredData(html) {
  return [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([, tag]) => attributes(tag).type === "application/ld+json")
    .flatMap(([, , text]) => {
      const document = JSON.parse(text);
      assert.equal(document["@context"], "https://schema.org");
      return document["@graph"] ?? [document];
    });
}

function assertPublicSeo(html, path) {
  const expectedUrl = `${primaryOrigin}${path}`;
  const titles = [...html.matchAll(/<title>([^<]*)<\/title>/gi)].map(([, text]) => decodeHtml(text));
  assert.equal(titles.length, 1, `${path} has one search title`);
  const title = titles[0];
  assert.equal((title.match(/Dynamic Solvents/g) ?? []).length, 1, `${path} names the brand once`);
  assert.ok(title.length > "Dynamic Solvents".length && title.length <= 90, `${path} has a concise, page-specific title`);
  if (path === "/") assert.match(title, /^Dynamic Solvents.*(?:freight|logistics)/i);
  if (serviceTitleSubjects.has(path)) assert.match(title, serviceTitleSubjects.get(path), `${path} names the service in its search title`);
  const description = meta(html, "description");
  assert.ok(description.length >= 40, `${path} includes a useful description`);
  assert.deepEqual(canonicalUrls(html), [expectedUrl], `${path} has one absolute company canonical`);
  assert.equal(meta(html, "og:url"), expectedUrl);
  assert.equal(meta(html, "og:title"), title);
  assert.equal(meta(html, "og:description"), description);
  assert.equal(meta(html, "twitter:title"), title);
  assert.equal(meta(html, "twitter:description"), description);
  assert.equal(meta(html, "twitter:card"), "summary_large_image");
  for (const image of [meta(html, "og:image"), meta(html, "twitter:image")]) {
    const url = new URL(image);
    assert.equal(url.origin, primaryOrigin, `${path} shares an absolute company-hosted image`);
    assert.notEqual(url.pathname, "/", `${path} shares an image asset`);
  }
  assert.ok(!tags(html, "meta").some((tag) => tag.name === "robots" && /noindex/i.test(tag.content)), `${path} remains indexable`);

  const graph = structuredData(html);
  const organization = graph.find((node) => hasSchemaType(node, "Organization"));
  const website = graph.find((node) => hasSchemaType(node, "WebSite"));
  const webpage = graph.find((node) => hasSchemaType(node, "WebPage"));
  assert.ok(organization && website && webpage, `${path} identifies the company, website, and current page`);
  assert.match(organization.name, /Dynamic Solvents/);
  assert.equal(organization.url, `${primaryOrigin}/`);
  assert.equal(website.url, `${primaryOrigin}/`);
  assert.equal(webpage.url, expectedUrl);
  assert.equal(webpage.isPartOf?.["@id"], website["@id"], `${path} connects to the same website entity`);
  assert.doesNotMatch(JSON.stringify(graph), /chatgpt\.site|workers\.dev|localhost/, `${path} contains no preview entity URLs`);
  if (path !== "/") {
    const breadcrumb = graph.find((node) => hasSchemaType(node, "BreadcrumbList"));
    assert.ok(breadcrumb, `${path} includes breadcrumb structured data`);
    assert.ok(breadcrumb.itemListElement.length >= 2, `${path} has a path from Home`);
    for (const [index, item] of breadcrumb.itemListElement.entries()) {
      assert.equal(item.position, index + 1);
      assert.ok(item.name);
      if (item.item) assert.equal(new URL(typeof item.item === "string" ? item.item : item.item["@id"] ?? item.item.url).origin, primaryOrigin);
    }
    const lastItem = breadcrumb.itemListElement.at(-1).item;
    if (lastItem) assert.equal(typeof lastItem === "string" ? lastItem : lastItem["@id"] ?? lastItem.url, expectedUrl);
    assert.match(html, /aria-label="Breadcrumbs?"/i, `${path} exposes breadcrumb navigation in server HTML`);
  }
  if (serviceTitleSubjects.has(path)) {
    const service = graph.find((node) => hasSchemaType(node, "Service"));
    assert.ok(service, `${path} describes the service`);
    assert.equal(service.url, expectedUrl);
    assert.equal(service.provider?.["@id"], organization["@id"], `${path} connects its provider to the company`);
  }
  return { title, description };
}

async function render(path = "/", env = {
  ASSETS: {
    fetch: async () => new Response("Not found", { status: 404 }),
  },
}) {
  const { default: worker } = await import("../dist/server/index.js");
  return worker.fetch(
    new Request(`http://localhost${path}`, { headers: { accept: "text/html" } }),
    env,
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders the complete Home design, transparent navigation and route menu destinations", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>Dynamic Solvents[^<]*(?:freight|logistics)[^<]*<\/title>/i);
  const heading = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  assert.ok(heading, "Home includes its visible hero heading");
  assert.equal(decodeHtml(heading[1].replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim(), "Built for trade across sub-Saharan Africa.");
  assert.match(html, /Containerised, break-bulk, reefer and regulated cargo/i);
  assert.match(html, /aria-label="Primary navigation"/);
  assert.match(html, /class="ps-header ps-header--light"/);
  assert.match(html, /ps-plan-figure--home/);
  assert.match(html, /data-graphic-path="home-a"/);
  assert.match(html, /alt="Illustrative branded freight truck on an inland sub-Saharan road at dawn\."/);

  for (const href of ["/about", "/services", "/services/containerised", "/industries", "/coverage", "/safety-compliance", "/resources", "/resources/cargo-planning-guide", "/contact", "/request-a-quote", "/login"])
    assert.match(html, new RegExp(`href="${href.replaceAll("/", "\\/")}"`));

  assert.match(html, /href="(?:https:\/\/[^"\s]+)?\/dynamic-solvents-logo\.png"/);
  assert.match(html, /Built around sub-Saharan trade|South Africa and sub-Saharan Africa/i);
  assert.doesNotMatch(html, /\/_vinext\/image/);
  assert.doesNotMatch(html, /Your site is taking shape|Codex is working|react-loading-skeleton/i);
});

test("server-renders public pages and the private login screen", async () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const path of routes) {
    const response = await render(path);
    assert.equal(response.status, 200, `${path} renders successfully`);
    const html = await response.text();
    assert.match(html, /<h1(?:\s|>)/, `${path} has one visible page heading`);
    if (path === "/login") {
      assert.doesNotMatch(html, /class="ps-footer"|class="ps-header/, "private login omits public navigation and footer");
      assert.match(html, /story-truck-branded-v3\.webp/, "private login uses the branded truck photograph");
      assert.doesNotMatch(html, /Private operations portal|Return to the previous page|backButton/, "private login leaves navigation to the browser");
    } else {
      assert.match(html, /class="ps-footer"/, `${path} includes the shared footer`);
    }
    assert.match(html, /href="(?:https:\/\/[^"\s]+)?\/dynamic-solvents-logo\.png"/, `${path} uses the genuine logo`);
    assert.doesNotMatch(html, /data-page="coming-soon"|Your site is taking shape|react-loading-skeleton/i);
    assert.doesNotMatch(html, /href="\/meet-the-team"/, `${path} does not advertise the withheld Team page`);
    if (path !== "/login") {
      const seo = assertPublicSeo(html, path);
      assert.ok(!titles.has(seo.title), `${path} has a unique title`);
      assert.ok(!descriptions.has(seo.description), `${path} has a unique description`);
      titles.add(seo.title);
      descriptions.add(seo.description);
    } else {
      assert.match(meta(html, "robots"), /noindex/i);
      assert.equal(canonicalUrls(html).length, 0, "private login has no marketing canonical");
      assert.equal(structuredData(html).length, 0, "private login has no public-page structured data");
    }
  }
  assert.equal(titles.size, publicRoutes.length);
});

test("footer contains the complete public groups and all six legal documents", async () => {
  const response = await render();
  const html = await response.text();
  assert.match(html, /© 2026 Dynamic Solvents \(Pty\) Ltd\./);
  assert.match(html, /Freight services for containerised, break-bulk, reefer and regulated cargo across South Africa and sub-Saharan Africa/i);
  assert.match(html, /aria-label="Company"/);
  assert.match(html, /aria-label="Services"/);
  assert.match(html, /aria-label="Who we help"/);
  assert.match(html, /aria-label="Resources"/);
  assert.match(html, /aria-label="Legal information"/);

  for (const href of ["/legal/privacy", "/legal/terms", "/legal/popia", "/legal/cookies", "/legal/accessibility", "/legal/paia"])
    assert.match(html, new RegExp(`href="${href.replaceAll("/", "\\/")}"`));
});

test("renders the branded not-found page with a clear route home", async () => {
  const response = await render("/this-page-does-not-exist");
  assert.equal(response.status, 404);

  const html = await response.text();
  assert.match(html, /The page you are looking for is not here\./i);
  assert.match(html, /address may be mistyped|page may have moved/i);
  assert.match(html, /href="\/"[^>]*>Back to home<\/a>/i);
  assert.match(html, /src="\/dynamic-solvents-logo\.png"[^>]*alt="Dynamic Solvents"/i);
});

test("does not expose the local synthetic review workspace in production", async () => {
  const response = await render("/local-review");
  assert.equal(response.status, 404);
  const html = await response.text();
  assert.doesNotMatch(html, /Local review|Synthetic Reviewer|DS-SYN-/i);
});

test("renders the branded not-found page with a clear route home", async () => {
  const response = await render("/this-page-does-not-exist");
  assert.equal(response.status, 404);

  const html = await response.text();
  assert.match(html, /The page you are looking for is not here\./i);
  assert.match(html, /address may be mistyped|page may have moved/i);
  assert.match(html, /href="\/"[^>]*>Back to home<\/a>/i);
  assert.match(html, /src="\/dynamic-solvents-logo\.png"[^>]*alt="Dynamic Solvents"/i);
});

test("stale image-optimizer requests fail safely without a hosting asset binding", async () => {
  const response = await render("/_vinext/image?url=%2Fhero-port-truck.png&w=640&q=75", {});
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

 test("deferred Team is not published or advertised", async () => {
   for (const [path, retained] of [["/", ["services", "coverage", "process", "resources", "cta"]], ["/about", ["approach", "facts", "principles", "region", "cta"]]]) {
     const html = await (await render(path)).text();
     assert.doesNotMatch(html, /href="\/meet-the-team"/);
     assert.doesNotMatch(html, /<section\b[^>]*\bid="people"/, `${path} omits the Team teaser markup`);
     for (const id of retained) assert.match(html, new RegExp(`<section\\b[^>]*\\bid="${id}"`), `${path} retains ${id}`);
   }
   assert.equal((await render("/meet-the-team")).status, 404);
 });
 test("expanded legal text and real source links are present in server HTML", async () => {
   for (const [document, sections] of Object.entries({privacy:11,popia:5,terms:10,cookies:6,accessibility:4,paia:9})) {
     const response = await render(`/legal/${document}`);
     const html = await response.text();
     assert.equal(response.status, 200);
     assert.match(html, new RegExp(`data-legal-document="${document}"`));
     assert.equal((html.match(/<section id="[^\"]+"><h2>/g) ?? []).length, sections);
     assert.doesNotMatch(html, /\[approved|\[confirmed|Publish an accessible table|\*\*Cookie/);
     assert.match(html, /Updated(?:<!--.*?-->|\s)*3 October 2026/);
     assert.doesNotMatch(html, /Legal (?:&amp;|&) governance[^<]*draft/i);
   }
   const html = await (await render("/legal/paia")).text();
   assert.match(html, /href="https:\/\/inforegulator\.org\.za/);
   assert.match(html, /does not certify completion of a separate section 51 manual/);
 });
 test("sitemap uses the company origin and excludes private and unfinished routes", async () => {
   const response = await render("/sitemap.xml");
   assert.equal(response.status, 200);
   const xml = await response.text();
   const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, value]) => decodeHtml(value));
   assert.equal(new Set(urls).size, urls.length, "canonical sitemap URLs are unique");
   assert.deepEqual(urls.sort(), publicRoutes.map((path) => `${primaryOrigin}${path}`).sort());
   assert.doesNotMatch(xml, /meet-the-team|\/login|\/staff-login|\/workspace|\/operations|\/client|\/driver|\/settings|\/account-security|\/assignments|\/auth\/|\/api\/|\[document\]/);
 });

 test("robots advertises the company sitemap and preserves private route exclusions", async () => {
   const response = await render("/robots.txt");
   assert.equal(response.status, 200);
   const robots = await response.text();
   assert.match(robots, /^Allow: \/$/m);
   assert.match(robots, /^Sitemap: https:\/\/dynamicsolvents\.co\.za\/sitemap\.xml$/m);
   for (const path of ["/api/", "/auth/", "/login", "/staff-login", "/operations", "/workspace", "/client", "/driver", "/settings", "/local-review", "/meet-the-team"]) {
     assert.ok(robots.split(/\r?\n/).includes(`Disallow: ${path}`), `${path} stays excluded from crawling`);
   }
   assert.doesNotMatch(robots, /chatgpt\.site|workers\.dev|localhost/);
 });

 test("preview hosting and tracking parameters cannot change public canonical identity", async () => {
   const previewOrigin = "https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site";
   const workerUrl = new URL("../dist/server/index.js", import.meta.url).href;
   const script = `
     import worker from ${JSON.stringify(workerUrl)};
     const previewOrigin = ${JSON.stringify(previewOrigin)};
     const paths = ["/services/reefer?utm_source=search&utm_campaign=brand", "/sitemap.xml", "/robots.txt"];
     const env = { NEXT_PUBLIC_SITE_URL: previewOrigin, ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } };
     const output = {};
     for (const path of paths) {
       const response = await worker.fetch(new Request(new URL(path, previewOrigin), { headers: { accept: "text/html" } }), env, { waitUntil() {}, passThroughOnException() {} });
       output[path] = { status: response.status, body: await response.text() };
     }
     process.stdout.write(JSON.stringify(output));
   `;
   const { stdout } = await runNode(process.execPath, ["--input-type=module", "--eval", script], {
     env: { ...process.env, NEXT_PUBLIC_SITE_URL: previewOrigin },
     maxBuffer: 4 * 1024 * 1024,
     timeout: 60000,
   });
   const output = JSON.parse(stdout);
   const page = output["/services/reefer?utm_source=search&utm_campaign=brand"];
   assert.equal(page.status, 200, "the retained public preview remains available");
   assertPublicSeo(page.body, "/services/reefer");
   assert.equal(output["/sitemap.xml"].status, 200);
   const urls = [...output["/sitemap.xml"].body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, value]) => decodeHtml(value));
   assert.deepEqual(urls.sort(), publicRoutes.map((path) => `${primaryOrigin}${path}`).sort());
   assert.equal(output["/robots.txt"].status, 200);
   assert.match(output["/robots.txt"].body, /^Sitemap: https:\/\/dynamicsolvents\.co\.za\/sitemap\.xml$/m);
 });

 test("unknown service, resource and legal URLs return real 404 responses", async () => {
   for (const path of ["/services/unknown-service", "/resources/unknown-guide", "/legal/unknown-document"]) {
     const response = await render(path);
     assert.equal(response.status, 404, `${path} is not an indexable soft 404`);
   }
 });
