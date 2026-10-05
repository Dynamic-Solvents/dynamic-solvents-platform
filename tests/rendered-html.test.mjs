import assert from "node:assert/strict";
import test from "node:test";

const routes = [
  "/", "/about", "/services", "/industries", "/coverage", "/safety-compliance",
  "/resources", "/faqs", "/company-profile", "/careers", "/contact", "/request-a-quote",
  ...["containerised", "break-bulk", "reefer", "bonded", "import-export", "dangerous-goods"].map((key) => `/services/${key}`),
  "/resources/cargo-planning-guide", "/resources/quote-checklist",
  ...["privacy", "terms", "popia", "cookies", "accessibility", "paia"].map((key) => `/legal/${key}`),
  "/login",
];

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
  assert.match(html, /<title>Built for trade across sub-Saharan Africa\. \| Dynamic Solvents<\/title>/i);
  assert.match(html, /Built for trade across sub-Saharan Africa/);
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

test("server-renders all approved public routes from complete page data", async () => {
  for (const path of routes) {
    const response = await render(path);
    assert.equal(response.status, 200, `${path} renders successfully`);
    const html = await response.text();
    assert.match(html, /<h1(?:\s|>)/, `${path} has one visible page heading`);
    assert.match(html, /class="ps-footer"/, `${path} includes the shared footer`);
    assert.match(html, /href="(?:https:\/\/[^"\s]+)?\/dynamic-solvents-logo\.png"/, `${path} uses the genuine logo`);
    assert.doesNotMatch(html, /data-page="coming-soon"|Your site is taking shape|react-loading-skeleton/i);
    assert.doesNotMatch(html, /href="\/meet-the-team"/, `${path} does not advertise the withheld Team page`);
  }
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

test("stale image-optimizer requests fail safely without a hosting asset binding", async () => {
  const response = await render("/_vinext/image?url=%2Fhero-port-truck.png&w=640&q=75", {});
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
});

test("asset-only hosting does not attempt image transformations without an Images binding", async () => {
  let fetched = false;
  const response = await render("/_vinext/image?url=%2Fhero-port-truck.png&w=640&q=75", {
    ASSETS: {
      fetch: async () => {
        fetched = true;
        return new Response("image bytes", { headers: { "content-type": "image/png" } });
      },
    },
  });
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(fetched, false);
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
 test("sitemap uses the publishing origin and excludes private and unfinished routes", async () => {
   const response = await render("/sitemap.xml");
   assert.equal(response.status, 200);
   const xml = await response.text();
   assert.match(xml, /https:\/\/dynamic-solvents-logistics\.gerrardlewu\.chatgpt\.site\/legal\/privacy/);
   assert.doesNotMatch(xml, /meet-the-team|\/login|\/workspace|\/operations|\[document\]/);
 });
