import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const appRoot = new URL("../app/", import.meta.url);
const designRoot = new URL("../docs/design/public-site-2026-10-01/", import.meta.url);
const readApp = (path) => readFile(new URL(path, appRoot), "utf8");
const readDesign = (path) => readFile(new URL(path, designRoot), "utf8");

test("approved public-site source supplies all 23 full page templates", async () => {
  const spec = JSON.parse(await readDesign("SITE-SPEC.json"));
  const sections = await readApp("public-site/Sections.tsx");

  assert.equal(spec.pages.length, 23);
  assert.equal(spec.services.length, 6);
  for (const page of spec.pages) {
    assert.ok(page.hero.title, `${page.route} has a hero title`);
    assert.ok(page.hero.intro, `${page.route} has an introduction`);
    assert.ok(page.sections.length > 0, `${page.route} includes page sections`);
    for (const section of page.sections) assert.ok(sections.includes(`case "${section.layout}"`), `Missing renderer for ${section.layout}`);
  }
  assert.match(sections, /page\.key === "home" && section\.id === "story" \? "home-terminal-story"/);
  assert.match(sections, /\["service-grid-detailed", "service-grid", "two-column-six", "three-principles", "four-checks-diagram"\]/);
  assert.doesNotMatch(sections, /introLayouts[\s\S]{0,180}"photo-editorial"/);
  assert.match(sections, /SectionCopy section=\{section\} reveal=\{false\} className="ps-quote-intro"/);
  assert.doesNotMatch(sections, /ps-availability.*siteSpec\.facts\.availability/);
  assert.match(sections, /throw new Error\("Unimplemented approved public section layout:/);
  assert.match(sections, /default:\s*return unreachableLayout\(layout\)/);
});

test("navigation and footer cover every approved public destination", async () => {
  const [navigationText, header, behavior, navigation] = await Promise.all([
    readApp("public-site/navigation.json"), readApp("public-site/PublicHeader.tsx"), readApp("public-site/PublicNavigationBehavior.tsx"), readApp("public-site/navigation.json").then(JSON.parse),
  ]);
  const spec = JSON.parse(await readDesign("SITE-SPEC.json"));
  const templateRoutes = spec.pages.map((page) => page.route);
  const hrefs = [
    ...navigation.nav.company,
    navigation.nav.services.overview,
    ...navigation.nav.services.groups.flatMap((group) => group.links),
    ...navigation.nav.services.support,
    navigation.nav.resources.overview,
    ...navigation.nav.resources.groups.flatMap((group) => group.links),
    navigation.nav.coverage, navigation.nav.contact, navigation.nav.login, navigation.nav.primary,
    ...navigation.footer.services, ...navigation.footer.industries, ...navigation.footer.company, ...navigation.footer.resources, ...navigation.footer.legal,
  ].map((entry) => entry.href);

  assert.match(navigationText, /"company"/);
  assert.match(header, /<details/);
  assert.match(header, /data-public-disclosure/);
  assert.match(header, /aria-label="Primary navigation"/);
  assert.match(behavior, /Escape/);
  assert.match(behavior, /pointerdown/);
  assert.match(behavior, /pathname/);
  assert.doesNotMatch(header, /role="menubar"/);

  const known = (href) => ["/login", "/login/mfa", "/login/reset"].includes(href) || href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("tel:") || templateRoutes.some((route) => {
    const pattern = route.split("/").map((part) => part.startsWith("[") && part.endsWith("]")
      ? "[^/]+"
      : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("/");
    return new RegExp("^" + pattern + "$").test(href.split("#")[0]);
  });
  for (const href of hrefs) assert.ok(known(href), `Navigation destination has no public template: ${href}`);
});

test("transparent navigation retains readable contrast and responsive controls", async () => {
  const [css, header] = await Promise.all([readApp("public-site.css"), readApp("public-site/PublicHeader.tsx")]);
  assert.match(css, /\.ps-header\[data-public-navigation\]\{[^}]*background:transparent/);
  assert.match(css, /ps-header-scrolled\{background:var\(--ps-navy\)/);
  assert.match(css, /rgba\(246,245,240/);
  assert.match(css, /rgba\(20,54,80/);
  assert.match(css, /max-width:\s*1099px/);
  assert.match(css, /max-height:\s*500px/);
  assert.match(header, /ps-mobile-menu-panel/);
  assert.match(header, /<List/);
  assert.match(header, /Open navigation|Navigation menu/);
  assert.doesNotMatch(header, />Menu</);
  assert.match(css, /max-width:359px/);
});

test("each truck photograph is owned by one approved route and retains the genuine logo", async () => {
  const manifest = JSON.parse(await readDesign("ASSET-MANIFEST.json"));
  const mapSource = await readApp("public-site/asset-map.generated.ts");
  const mapJson = mapSource.match(/export const publicAssets = ([\s\S]*?) as const;/)?.[1];
  assert.ok(mapJson);
  const assetMap = JSON.parse(mapJson);
  const sources = await readApp("public-site/PublicPhoto.tsx");
  assert.equal(manifest.assets.length, 20);
  for (const [key, asset] of Object.entries(assetMap)) {
    const manifestAsset = manifest.assets.find((item) => item.key === key);
    assert.ok(manifestAsset, `No manifest ownership for ${key}`);
    assert.equal(asset.ownerRoute, manifestAsset.ownerRoute);
    assert.match(sources, /record\.ownerRoute !== ownerRoute/);
    assert.ok(asset.variants.length >= 2, `${key} has responsive sizes`);
    for (const variant of asset.variants) {
      assert.match(variant.avif, new RegExp(`/media/public-2026/${key}-${variant.width}\\.avif$`));
      assert.match(variant.webp, new RegExp(`/media/public-2026/${key}-${variant.width}\\.webp$`));
    }
    if (/truck|road|fleet|warehouse/i.test(`${asset.alt} ${manifestAsset.use}`)) assert.match(asset.alt, /branded/i, `${key} keeps the approved DS truck decal visible in its descriptive alternative text`);
  }
  assert.match(sources, /record\.ownerRoute !== ownerRoute/);
  assert.match(sources, /type="image\/avif"/);
  assert.match(sources, /type="image\/webp"/);
  assert.match(sources, /home-road-hero-mobile/);
  assert.match(await readApp("site-components.tsx"), /dynamic-solvents-logo\.png/);
});

test("Team remains six empty profile records until real names, roles, biographies and portraits arrive", async () => {
  const [team, sections, specText] = await Promise.all([readApp("public-site/team-content.ts"), readApp("public-site/Sections.tsx"), readDesign("SITE-SPEC.json")]);
  const spec = JSON.parse(specText);
  const teamPage = spec.pages.find((page) => page.key === "team");
  assert.match(team, /Array\.from\(\{ length: 6 \}/);
  for (const field of ["name", "role", "bio", "image"]) assert.match(team, new RegExp(`${field}: null`));
  assert.match(sections, /Portrait to be supplied/);
  assert.match(sections, /Name to be confirmed/);
  assert.match(sections, /Role to be confirmed/);
  assert.match(sections, /Biography to be supplied/);
  assert.match(sections, /section\.body\?\.\[0\].*ps-team-intro/);
  assert.match(sections, /case "three-principles":[\s\S]*?ItemCard item=\{item\} key=\{item\.title\} icon/);
  assert.equal(teamPage.route, "/meet-the-team");
  assert.equal(teamPage.sections.find((section) => section.layout === "six-team-placeholders").items.length, 6);
  assert.doesNotMatch(team, /Chijioke|Suzan/);
});

test("complete Team profiles cannot publish without explicit release approval", async () => {
  const [{ transpileModule, ModuleKind }, { runInNewContext }, source] = await Promise.all([
    import("typescript"), import("node:vm"), readApp("public-site/team-content.ts"),
  ]);
  const profiles = Array.from({ length: 6 }, (_, index) => ({
    id: `synthetic-${index}`, name: "Synthetic person", role: "Synthetic role", bio: "Test biography", image: "/synthetic-test-only.png",
  }));
  const output = { exports: {}, Array: { from: () => profiles } };
  runInNewContext(transpileModule(source, { compilerOptions: { module: ModuleKind.CommonJS } }).outputText, output);
  assert.ok(output.exports.teamMembers.every(member => member.name && member.role && member.bio && member.image));
  assert.equal(output.exports.teamReleaseEnabled, false);
  assert.equal(output.exports.teamIsPublished, false);
});

test("public metadata describes South Africa and sub-Saharan Africa without narrowing the region", async () => {
  const [layout, specText, navigationText] = await Promise.all([
    readApp("layout.tsx"), readDesign("SITE-SPEC.json"), readApp("public-site/navigation.json"),
  ]);
  const spec = JSON.parse(specText);
  const navigation = JSON.parse(navigationText);
  assert.match(layout, /South Africa and sub-Saharan Africa/);
  assert.match(layout, /Freight across sub-Saharan Africa/);
  assert.equal(navigation.facts.region, "South Africa and sub-Saharan Africa");
  assert.match(navigation.facts.availability, /subject to cargo, route and operational review/i);
  assert.equal(spec.facts.region, navigation.facts.region);
});

test("form layouts keep the existing enquiry payload and protected application flow", async () => {
  const [form, careers, vacancy, application, enquiryApi, shared, applicationApi, validation] = await Promise.all([
    readApp("enquiry-form.tsx"), readApp("careers/page.tsx"), readApp("careers/[id]/page.tsx"),
    readApp("careers/[id]/CareerApplicationForm.tsx"), readApp("api/enquiries/route.ts"), readApp("public-site/PublicEnquiryForms.tsx"),
    readApp("api/careers/applications/route.ts"),
    readFile(new URL("../lib/careers/validation.ts", import.meta.url), "utf8"),
  ]);
  assert.match(form, /fetch\("\/api\/enquiries"/);
  assert.match(form, /kind,/);
  assert.match(form, /idempotencyKey: idempotencyKey\.current \?\?= crypto\.randomUUID\(\)/);
  assert.match(form, /name="website"/);
  assert.match(form, /result\.ok !== true/);
  assert.match(form, /form\.reset\(\)/);
  assert.match(form, /fieldErrors/);
  assert.match(form, /focusField\(name\)/);
  assert.match(shared, /Break-bulk & consolidation/);
  assert.match(shared, /Bulk load delivery/);
  assert.match(careers, /published_career_vacancies/);
  assert.match(careers, /export const dynamic = "force-dynamic"/);
  assert.match(careers, /No public vacancies are listed right now/);
  assert.match(vacancy, /published_career_vacancies/);
  assert.match(vacancy, /Vacancy details are temporarily unavailable/);
  assert.match(vacancy, /variant: assignedArtwork \? page\.hero\.variant : "ivory"/);
  assert.ok(vacancy.includes("if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();"));
  assert.match(application, /FormData/);
  assert.match(application, /\/api\/careers\/applications/);
  assert.match(enquiryApi, /submit_public_enquiry/);
  assert.match(applicationApi, /privateResponseHeaders/);
  assert.match(applicationApi, /storage\.from\("career-cvs"\)\.upload/);
  assert.match(validation, /5\s*\*\s*1024\s*\*\s*1024/);
});

test("public design CSS has the approved tokens, breakpoints and reduced-motion fallback", async () => {
  const [css, motion, hero] = await Promise.all([readApp("public-site.css"), readApp("motion-effects.tsx"), readApp("public-site/PublicHero.tsx")]);
  for (const token of ["#143650", "#2870A3", "#54ACFF", "#F6F5F0", "#596A78", "#DCE3E8", "#7C8C99"]) assert.ok(css.toLowerCase().includes(token.toLowerCase()), `Missing design token ${token}`);
  for (const width of ["1439px", "1099px", "899px", "599px", "359px"]) assert.ok(css.includes(width), `Missing responsive boundary ${width}`);
  assert.match(css, /@media\(max-width:899px\)[\s\S]*?ps-item-grid-3\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)\}/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
  assert.match(css, /\.ps-hero\{[^}]*min-block-size:100dvh/);
  assert.match(css, /\.ps-section\[data-height-mode\]\{[^}]*min-height:0[^}]*height:auto[^}]*padding-block:48px/);
  assert.match(hero, /PublicHeading as="h1"/);
  assert.match(css, /\.ps-enquiry-form>\.submit-button\{[^}]*\bwidth:auto(?:;|\})/);
  assert.match(motion, /prefers-reduced-motion:\s*reduce/);
  assert.match(motion, /saveData/);
  assert.match(motion, /data-no-motion/);
  assert.match(motion, /context\?\.revert\(\)/);
  assert.match(motion, /startedGraphics = new Set<string>\(\)/);
  assert.match(motion, /observer\.observe\(frame\)/);
  assert.doesNotMatch(motion, /data-parallax|data-graphic-replay|localStorage|sessionStorage/);
});

test("expanded legal documents keep truthful status and stable structured reading", async () => {
  const legal = await readApp("legal/[document]/page.tsx");
  const copy = JSON.parse(await readApp("public-site/legal-copy.json"));
  assert.deepEqual(Object.keys(copy).sort(), ["accessibility", "cookies", "paia", "popia", "privacy", "terms"]);
  for (const [key, count] of Object.entries({privacy:11,popia:5,terms:10,cookies:6,accessibility:4,paia:9})) {
    assert.equal(copy[key].sections.length, count);
    assert.equal(copy[key].status, "Published");
    assert.equal(new Set(copy[key].sections.map(section => section.id)).size, count);
    for (const section of copy[key].sections) for (const node of section.nodes) {
      assert.ok(["paragraph", "list"].includes(node.type));
      const children = node.type === "list" ? node.items.flat() : node.children;
      for (const child of children) {
        assert.doesNotMatch(child.text, /\[[^\]]+\]|publish an accessible table|insert approved|legal reviewer to approve/i);
        if (child.type === "link") assert.match(child.href, /^(https:\/\/|\/legal\/)/);
      }
    }
  }
  assert.match(legal, /CopyNodes/);
  assert.match(legal, /data-no-motion/);
  assert.match(legal, /scope="col"/);
  assert.match(legal, /legalRoutes\.map/);
  assert.match(JSON.stringify(copy.paia), /does not certify completion of a separate section 51 manual/);
  assert.match(JSON.stringify(copy.privacy), /Chijioke Agina/);
  assert.match(JSON.stringify(copy.privacy), /7 Rossiter Street/);
  assert.match(JSON.stringify(copy.privacy), /12 months/);
  assert.doesNotMatch(JSON.stringify(copy), /Draft notice|Interim guidance|This is a draft notice|Information Officer contact is awaiting confirmation/);
});
