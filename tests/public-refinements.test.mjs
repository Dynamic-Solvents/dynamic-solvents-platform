import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const appRoot = new URL("../app/", import.meta.url);

async function readAppFile(path) {
  return readFile(new URL(path, appRoot), "utf8");
}

test("public home copy avoids unsupported coverage, specialist, and project claims", async () => {
  const [home, shared] = await Promise.all([
    readAppFile("page.tsx"),
    readAppFile("site-components.tsx"),
  ]);
  const publicCopy = `${home}\n${shared}`;

  assert.match(home, /regional trade lanes/i);
  assert.doesNotMatch(
    publicCopy,
    /strategically connected offices|\bglobal\b|southern africa and beyond|trusted partners|moving efficiently and securely|project\s*(?:&|and)\s*speciali[sz]ed|\bspeciali[sz]ed\b|on time\.\s*in full\.\s*no errors\.?/i,
  );
});

test("home imagery is explicitly illustrative and does not imply staffing or a Cape Town scene", async () => {
  const home = await readAppFile("page.tsx");

  assert.match(home, /illustrative image/i);
  assert.doesNotMatch(
    home,
    /alt\s*=\s*["'][^"']*(?:logistics professional|Cape Town logistics corridor|staff(?:ing)?)/i,
  );
});

test("public forms submit through the protected enquiry endpoint", async () => {
  const [contact, shared] = await Promise.all([
    readAppFile("contact/page.tsx"),
    readAppFile("site-components.tsx"),
  ]);
  const formSource = `${contact}\n${shared}`;

  assert.match(formSource, /EnquiryForm/);
  assert.doesNotMatch(formSource, /preview(?:\s|-)?only|not (?:sent|submitted|captured)/i);
});

test("public contact location is Cape Town, South Africa", async () => {
  const [contact, shared, home] = await Promise.all([
    readAppFile("contact/page.tsx"),
    readAppFile("site-components.tsx"),
    readAppFile("page.tsx"),
  ]);
  const publicContact = `${contact}\n${shared}\n${home}`;

  assert.match(contact, /Cape Town, South Africa/i);
  assert.match(shared, /Cape Town, South Africa/i);
  assert.doesNotMatch(publicContact, /Johannesburg, South Africa/i);
});

test("public styling retains a blue base, deep-ink text, mobile layout, and reduced-motion fallback", async () => {
  const [css, motion] = await Promise.all([
    readAppFile("globals.css"),
    readAppFile("motion-effects.tsx"),
  ]);

  assert.match(css, /--blue:\s*#[0-9a-f]{3,8}\b/i);
  assert.match(css, /--ink:\s*#[0-9a-f]{3,8}\b/i);
  assert.match(css, /body\s*\{[^}]*color:\s*var\(--ink\)/i);
  assert.match(css, /@media\s*\(max-width:\s*(?:900|560)px\)/i);
  assert.match(css, /@media\s*\(prefers-reduced-motion:\s*reduce\)/i);
  assert.doesNotMatch(motion, /gsap|useEffect|ScrollTrigger/);
  for (const effect of ["td-entrance", "td-wipe", "td-zoom", "td-lift"]) {
    assert.ok(motion.includes(effect));
    assert.ok(css.includes(effect));
  }
  assert.match(css, /var\(--ds-ease\)/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation:none!important/);

});

test("home story uses original cargo-first language", async () => {
  const home = await readAppFile("page.tsx");

  assert.match(home, /Your cargo\.\s*<br\/>Our starting point\./);
  assert.doesNotMatch(home, /It’s not about us/i);
});

test("public service and quote copy reflects the approved discovery response", async () => {
  const [shared, quote] = await Promise.all([
    readAppFile("site-components.tsx"),
    readAppFile("request-a-quote/page.tsx"),
  ]);

  for (const service of [
    /Containerised deliveries/i,
    /Bulk load deliveries/i,
    /Reefer container deliveries/i,
    /Bonded & non-bonded cargo/i,
    /Import & export containers/i,
    /Dangerous goods/i,
  ]) {
    assert.match(shared, service);
  }

  assert.match(shared, /Collection address/i);
  assert.match(shared, /Delivery address/i);
  assert.match(shared, /Cargo description/i);
  assert.match(quote, /review.*before confirming pricing, availability and acceptance/i);
});

test("footer exposes complete navigation and only pre-launch legal facts", async () => {
  const shared = await readAppFile("site-components.tsx");

  for (const link of [
    "/legal/privacy",
    "/legal/terms",
    "/legal/popia",
    "/legal/cookies",
    "/legal/accessibility",
    "/legal/paia",
  ]) {
    assert.match(shared, new RegExp(link.replaceAll("/", "\\/")));
  }

  assert.match(shared, /Cape Town, South Africa/i);
  assert.match(shared, /021 873 9008/i);
  assert.match(shared, /info@dynamicsolvents\.co\.za/i);
  assert.match(shared, /2021\/480980\/07/i);
  assert.doesNotMatch(shared, /ISO\s*\d|B-BBEE|\d+\s+years|\d+\s+vehicles/i);
});

test("public navigation uses Login and omits decorative arrows from Login and Start an enquiry", async () => {
  const shared = await readAppFile("site-components.tsx");

  assert.doesNotMatch(shared, /Staff login/i);
  assert.match(shared, /href="\/login"/);
  assert.doesNotMatch(shared, /href="\/staff-login"/);
  assert.match(shared, />Login<\/Link>/);
  assert.match(shared, />Start an enquiry<\/Link>/);
  assert.doesNotMatch(shared, />Login\s*<ArrowRight/i);
  assert.doesNotMatch(shared, />Start an enquiry\s*<ArrowRight/i);
});

test("approved contact, operating hours, and company-profile facts are published", async () => {
  const [contact, profile, about] = await Promise.all([
    readAppFile("contact/page.tsx"),
    readAppFile("company-profile/page.tsx"),
    readAppFile("about/page.tsx"),
  ]);

  assert.match(contact, /021 873 9008/i);
  assert.match(contact, /064 228 8544/i);
  assert.match(contact, /info@dynamicsolvents\.co\.za/i);
  assert.match(contact, /Monday to Saturday/i);
  assert.match(contact, /08:00[^\n]*17:00/i);
  assert.match(profile, /2021\/480980\/07/i);
  assert.match(profile, /General break-bulk and consolidation cargo/i);
  assert.match(profile, /flat-deck trailers/i);
  assert.match(profile, /tracking system/i);
  assert.match(about, /established in 2021/i);
});

test("public copy does not promote unverified industries, fleet formats, or document availability", async () => {
  const files = await Promise.all([
    readAppFile("about/page.tsx"),
    readAppFile("industries/page.tsx"),
    readAppFile("services/page.tsx"),
    readAppFile("safety-compliance/page.tsx"),
    readAppFile("company-profile/page.tsx"),
    readAppFile("site-components.tsx"),
  ]);
  const publicCopy = files.join("\n");

  assert.doesNotMatch(publicCopy, /\bFCL\b|\bLCL\b|with no errors|Energy & chemicals|Mining & minerals/i);
  assert.doesNotMatch(publicCopy, /documents (?:are )?available on request/i);
  assert.match(publicCopy, /subject to cargo, route and operational review/i);
});

test("homepage follows the selected Tideline concept and retains approved logo and cargo copy", async () => {
  const [home, shared, css] = await Promise.all([
    readAppFile("page.tsx"),
    readAppFile("site-components.tsx"),
    readAppFile("globals.css"),
  ]);

  assert.match(home, /<Hero labelledBy="home-hero-title"/);
  assert.match(home, /hero-regional-road-branded-v4/);
  assert.match(home, /HOME-02-9x16/);
  assert.match(home, /Freight that<br\s*\/><em>moves industry<i>\./);
  assert.match(home, /<PhotoBand/);
  assert.match(home, /<PhotoStrip/);
  assert.match(home, /<Bento/);
  assert.match(home, /story-truck-branded-v3/);
  assert.match(home, /vessel-overhead/);
  assert.match(css, /\.td-hero-copy[^}]*var\(--ds-brand\)/);
  assert.match(css, /\.tideline \.site-header[^}]*var\(--ds-radius-hero\)/);
  assert.match(shared, /src="\/dynamic-solvents-logo\.webp"/);

  const mediaCatalog = JSON.parse(await readFile(new URL("../docs/media/generated-assets.json", import.meta.url), "utf8"));
  for (const name of ["hero-regional-road-branded-v4", "story-truck-branded-v3"]) {
    const asset = mediaCatalog.assets.find((entry) => entry.name === name);
    assert.match(asset?.brief ?? "", /genuine Dynamic Solvents logo is composited on the truck cab (?:side|door) only; container remains unbranded/);
  }
  for (const retained of [/Your cargo\.<br\/>Our starting point\./, /td-home-services shell/, /milestone-section shell/, /className="cape-band"/]) {
    assert.match(home, retained);
  }
});
