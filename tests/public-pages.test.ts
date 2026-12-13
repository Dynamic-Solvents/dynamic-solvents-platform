import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { browserStorage } from "../app/legal/storage-inventory";

const entities: Record<string, string> ={amp:"&",lt:"<",gt:">",quot:'"',apos:"'",nbsp:" "};
const decode=(text: string)=>text.replace(/&(#(?:x[0-9a-f]+|[0-9]+)|[a-z]+);/gi,(raw,key)=>{
  if(key.startsWith("#"))return String.fromCodePoint(key[1]==="x"?parseInt(key.slice(2),16):Number(key.slice(1)));
  return entities[key]??raw;
});
const normalize=(text: string)=>decode(text).replace(/\s+/g," ").trim();
const stripFragment=(html: string)=>normalize(html.replace(/<!--[\s\S]*?-->/g,"").replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi,"").replace(/<br\b[^>]*>/gi," ").replace(/<(?:[^>'"]|"[^"]*"|'[^']*')*>/g,""));
const extract=(html: string,tag: string)=>html.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)</${tag}>`,"i"))?.[1]??"";
const attribute=(tag: string,name: string)=>decode(tag.match(new RegExp(`\\s${name}="([^"]*)"`,"i"))?.[1]??"");
// Board D (approved on PR #62) adds navigation labels only: the "On this page" / contents
// menus. The hero breadcrumb was removed in the Mix design; the header marks the current section. They are marked data-copy-exception and removed here, so
// every other sentence, link and field is still checked against the original baseline.
const primarySections=["/about","/services","/industries","/safety-compliance","/resources","/careers","/contact"];
const sectionFor=(path: string)=>{const root=`/${path.split("/")[1]}`;const section=({"/company-profile":"/resources"} as Record<string,string>)[root]??root;return primarySections.includes(section)?section:undefined;};
const exceptionPattern=/<(nav|aside)\b[^>]*\bdata-copy-exception="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/gi;
function copyExceptions(source: string) {
  return [...source.matchAll(exceptionPattern)].map(([,,kind,inner])=>({kind,text:stripFragment(inner),links:[...inner.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/gi)].map(([,a])=>attribute(a,"href"))}));
}
// Industries option B (owner-approved on PR #62) shows the shared review sentence once, in the
// closing strip, instead of under each of the five cards. Rebuilding the old placement from the
// new page lets the original baseline still prove that nothing else on the page changed.
const industriesSentence="Transport requirements are reviewed with your team before cargo, equipment and routing are confirmed.";
const industryCards=["01Importers","02Exporters","03Port & depot movements","04Customer deliveries","05Procurement teams"];
// The extracted text joins adjacent elements without spaces, e.g. "01Importers".
function industriesBeforeOptionB(main: string) {
  assert.equal(main.split(industriesSentence).length-1,1,"/industries shows the shared sentence exactly once");
  assert.ok(main.includes(`05Procurement teams${industriesSentence}Discuss your requirements`),"/industries sentence sits in the closing strip, below the five cards");
  let legacy=main.replace(`${industriesSentence}Discuss your requirements`,"Discuss your requirements");
  for (const card of industryCards) { assert.ok(legacy.includes(card),card); legacy=legacy.replace(card,`${card}${industriesSentence}`); }
  return legacy;
}
// Owner-approved copy change (Dec 2026): "South Africa and Southern Africa", "South and Southern Africa" and
// "South & Southern Africa" all became "Southern Africa", as did "South Africa and sub-Saharan Africa"
// on About and the Services banner. Each changed sentence is mapped back to its original
// wording, so the original baseline still proves nothing else on the page changed. The old wording must be gone.
const southernAfrica: ReadonlyArray<readonly [string, string]> = [
  ["Reliable containerised, bulk and reefer logistics across Southern Africa.", "Reliable containerised, bulk and reefer logistics across South Africa and Southern Africa."],
  ["depots across Southern Africa.", "depots across South and Southern Africa."],
  ["Southern Africa logistics", "South & Southern Africa logistics"],
  ["cargo movements in Southern Africa.", "cargo movements in South and Southern Africa."],
  ["deliveries across Southern Africa, subject", "deliveries across South Africa and Southern Africa, subject"],
  ["regulated cargo across Southern Africa.", "regulated cargo across South Africa and sub-Saharan Africa."],
  ["Road-freight movements across Southern Africa.", "Road-freight movements across South Africa and sub-Saharan Africa."],
];
const oldRegionWording = /South Africa and (?:Southern|sub-Saharan) Africa|South (?:and|&) Southern Africa/;
function beforeSouthernAfrica(text: string) {
  assert.doesNotMatch(text, oldRegionWording, "old region wording is gone");
  return southernAfrica.reduce((value, [now, before]) => value.split(now).join(before), text);
}
function copyOf(source: string, path = "") {
  const html=source.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,"").replace(exceptionPattern,"");
  const regions=["header","main","footer"].map(tag=>extract(html,tag));
  // The only shared copy change is the PAIA anchor: it links to guidance, not a completed manual.
  regions[2]=regions[2].replace(/(<a\b[^>]*\bhref="\/legal\/paia"[^>]*>)PAIA access to records(<\/a>)/g,"$1PAIA manual$2");
  // Launch: the footer gains the "Cookie settings" control the approved cookie policy describes.
  regions[2]=regions[2].replace(/<a\b[^>]*\bdata-cookie-settings[^>]*>Cookie settings<\/a>/g,"");
  // FAQs moved onto the homepage (owner request). Undo exactly that move so every other sentence
  // and link is still checked against the original baseline; the "FAQs on home" test checks the new copy.
  regions[0]=regions[0].replace(/<a\b[^>]*\bhref="\/#faqs"[^>]*>FAQs<\/a>/g,"");
  for (const index of [1,2]) regions[index]=regions[index].replace(/(<a\b[^>]*\bhref=")\/#faqs(")/g,"$1/faqs$2");
  if (path==="/") regions[1]=regions[1].replace(/<section\b[^>]*\bid="faqs"[\s\S]*?<\/section>/,"").replace(/<section\b[^>]*\bclass="final-cta"[\s\S]*?<\/section>/,"");
  // Image performance: the road footage is now click-to-play, so its control is server-rendered.
  if (path==="/") regions[1]=regions[1].replace(/<button\b[^>]*\bclass="video-toggle"[^>]*>[\s\S]*?<\/button>/,"");
  if (path==="/resources") regions[1]=regions[1].replace(/<section\b[^>]*\bid="more-answers"[\s\S]*?<\/section>/,"");
  return {
    title: normalize(extract(html,"title")),
    text:regions.map(stripFragment).map(beforeSouthernAfrica).map((text,index)=>path==="/industries"&&index===1?industriesBeforeOptionB(text):text),
    links:regions.flatMap(region=>[...region.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/gi)].map(([,a,b])=>[attribute(a,"href"),stripFragment(b)])),
    fields:[...regions[1].matchAll(/<(?:input|select|textarea)\b[^>]*>/gi)].map(([tag])=>["name","type","placeholder","autocomplete","minlength","maxlength","accept"].map(a=>attribute(tag,a)).concat(/\srequired[\s=>]/i.test(tag)?"required":"optional")),
  };
}
function fingerprint(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

const active = "00000000-0000-4000-8000-000000000001";
const vacancy = {id:active,title:"Synthetic vacancy for review",location:"Sample location",employment_type:"Sample contract",description:"Fictional role for local rendering tests.",requirements:"No real applicants or operational records.",closing_date:"2027-01-01"};
function isolateCareerData() {
  const values={NEXT_PUBLIC_SUPABASE_URL:"https://wp1-fixture.invalid",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"local-test-publishable",SUPABASE_SERVICE_ROLE_KEY:"local-test-only"};
  const previous=Object.fromEntries(Object.keys(values).map(k=>[k,process.env[k]]));
  Object.assign(process.env,values);
  const original=globalThis.fetch;
  globalThis.fetch=async (input: RequestInfo | URL, init?: RequestInit) => {
    const r=new Request(input,init);
    const u=new URL(r.url);
    if (r.method!=="GET" || u.origin!==values.NEXT_PUBLIC_SUPABASE_URL || u.pathname!=="/rest/v1/published_career_vacancies") throw new Error("Unexpected external request during isolated render");
    const filter=u.searchParams.get("id");
    return Response.json(filter===null||filter==="eq."+active?[vacancy]:[]);
  };
  return ()=>{
    globalThis.fetch=original;
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

// SHA-256 of title, copy, ordered link hrefs/labels and form attributes from
// architecture commit 9970606. Ignore only HTML presentation and whitespace.
const baseline = {
  "/": "b7070c99ae6119cfe110d7c57f15b0adc9dccb8bdda96fab718b5fccefc9e7bd",
  "/about": "652d31ed373b36da63e869f393a846d5f9b2b8feeeb77d37efec9d2a2439d1a6",
  "/services": "5aee4618a43a64aafa05b2eb82a042697e90ca63a9b1fb3465f5660bc3e93f8d",
  "/industries": "4d98b74e95836bad1eef2866e70eec102cbc4f094e34f1e1113c08363cd5590d",
  "/careers": "667384613b733b981a9c7cdd93a09742c712923fdcd5ffc391e1d1dd1da0c28e",
  "/contact": "b6649c6dbf62f507fa4202ee548cda4c4d6e51bffe0a0f929e7b6b525fa195a5",
  "/request-a-quote": "b26cbe69910e30f3dd3d02c65a8a4f280e026799d905187e368ce66094710957",
  "/resources": "273a1a72c73c3698223c7a86fa39540bcfbf477ea8880131ca260dd36606a7f1",
  "/safety-compliance": "35e29ecb0c52d25c08e8164f6783c7aaaa9c5b6ee0d7ee1a163311db6763e901",
  "/company-profile": "ff73d68cbd86212509638307c00236f1479bce20dbace9bc33f83846b6a2a5fc",
  "/careers/00000000-0000-4000-8000-000000000001": "caac295bb20a8f8e4a67193b425f898068feb7ce8ef99d35dcb5d6f015566742",
  "/careers/00000000-0000-4000-8000-000000000002": "e202ac66d951261f6924e26654755aa97470103a40eee653cc1aeb28cb64329b"
};

// Only the six legal document bodies replace their draft snapshot. The checked-in JSON is byte-for-byte
// the previously approved/published reference, not new company, regulator or operator approval.
type TestedInline = { type: string; text: string; href?: string };
type TestedNode = { type: "paragraph"; children: TestedInline[] } |
  { type: "list"; ordered: boolean; items: TestedInline[][] };
type TestedDocument = { title: string; intro: string; version: string; status: string; updated: string; statusText: string;
  sections: { id: string; title: string; nodes: TestedNode[] }[] };
// Every storage name in the cookie table must exist in the code, so the table cannot drift.
const storageSources: Record<string, [string, string]> = {
  "ds.cookie-choice.v1": ["app/cookie-preferences.tsx", "ds.cookie-choice.v1"],
  "sb-…-auth-token and related sign-in cookies": ["lib/supabase/server.ts", "@supabase/ssr"],
  "ds-recovery-email (session storage)": ["app/login/SignInForm.tsx", "ds-recovery-email"],
  "ds_driver_session": ["lib/operations/driver-input.ts", "ds_driver_session"],
  "ds-driver-v1 (IndexedDB)": ["public/driver/store.mjs", "ds-driver-v1"],
  "ds-driver-shell-v2 (Cache Storage)": ["public/driver/sw.js", "ds-driver-shell-v2"],
  "ds-driver-logout (local storage)": ["public/driver/app.mjs", "ds-driver-logout"],
};
test("cookie storage table names only storage the code really uses", () => {
  for (const row of browserStorage) {
    if (row.name.startsWith("__cf_bm")) continue; // Set by the hosting platform, not this code.
    const source = storageSources[row.name];
    assert.ok(source, `${row.name} has a known source`);
    assert.ok(readFileSync(new URL(`../${source[0]}`, import.meta.url), "utf8").includes(source[1]), `${row.name} appears in ${source[0]}`);
  }
});
const legalBytes = readFileSync(new URL("../app/legal/legal-copy.json", import.meta.url));
const verifiedLegal = JSON.parse(new TextDecoder().decode(legalBytes)) as Record<string, TestedDocument>;
const releasedCopyGitBlob = "9053143efaa384f9e29a6f37b0172cd1887c427d";
const textFor = (spans: TestedInline[]) => spans.map(span => span.text).join("");

function assertPreservedLegal(html: string, path: string) {
  const key = path.split("/").at(-1) ?? "";
  const document = verifiedLegal[key];
  assert.ok(document, path);
  const article = extract(html, "article");
  assert.ok(article.length, `${path} legal article`);
  assert.ok(html.includes(`data-legal-version="${document.version}"`), `${path} policy version`);
  assert.ok(stripFragment(article).includes(normalize(`${document.status} · Updated ${document.updated} · Version ${document.version}`)), `${path} citation metadata`);
  // Launch: the owner signed off the legal pages, so the preview disclaimer is gone.
  assert.doesNotMatch(article, /This preview preserves|ip-draft/, `${path} has no preview notice`);
  assert.ok(stripFragment(article).includes(normalize(document.statusText)), `${path} limitations`);
  const actualSections = [...article.matchAll(/<section id="([^"]+)">([\s\S]*?)<\/section>/g)];
  assert.deepEqual(actualSections.map(([,id]) => id), document.sections.map(section => section.id), `${path} section order`);
  for (const [index,section] of document.sections.entries()) {
    const text = section.title + section.nodes.map(node => node.type === "paragraph" ? textFor(node.children) : node.items.map(textFor).join("")).join("");
    const sectionHtml = actualSections[index][2];
    assert.equal(stripFragment(sectionHtml), normalize(text), `${path} approved section ${section.id}`);
    const links = section.nodes.flatMap(node => node.type === "paragraph" ? node.children : node.items.flat())
      .filter(node => node.type === "link").map(node => [node.href, node.text]);
    const renderedLinks = [...sectionHtml.matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/g)].map(([,a,b]) => [attribute(a,"href"),stripFragment(b)]);
    assert.deepEqual(renderedLinks, links, `${path} approved links in ${section.id}`);
  }
  assert.ok(stripFragment(extract(html, "main")).includes(normalize(document.title)), `${path} title`);
  assert.ok(stripFragment(extract(html, "main")).includes(normalize(document.intro)), `${path} intro`);
  assert.match(extract(html,"footer"), /href="\/legal\/paia"[^>]*>PAIA access to records<\/a>/);
  assert.doesNotMatch(article, /Draft for company and legal review/);
  if (key === "cookies") {
    // The policy promises a storage table and Cookie settings; both must be on the page.
    const table = article.match(/<table\b[^>]*class="storage-table"[\s\S]*?<\/table>/)?.[0] ?? "";
    assert.deepEqual([...table.matchAll(/<th scope="row">([\s\S]*?)<\/th>/g)].map(([, name]) => stripFragment(name)), browserStorage.map(row => row.name), "cookie storage table rows");
    assert.match(article, /<section\b[^>]*id="cookie-settings"/, "cookie policy has a Cookie settings section");
  }
  if (key === "paia") assert.match(stripFragment(article), /not certify completion of a separate section 51 manual/i);
}

test("public pages keep their snapshot and legal pages render the approved versioned copy", async () => {
  const restore = isolateCareerData();
  try {
    // The bundle is built by test:rendered. Do not load it before installing the fixture.
    const workerFile = new URL("../dist/server/index.js", import.meta.url).href;
    const { default: worker } = await import(workerFile);
    const assets = { fetch: async () => new Response("Not found", { status: 404 }) };
    const context = { waitUntil() {}, passThroughOnException() {} };
    assert.equal(createHash("sha1").update(`blob ${legalBytes.length}\0`).update(legalBytes).digest("hex"), releasedCopyGitBlob);
    assert.deepEqual(Object.keys(verifiedLegal), ["privacy","popia","terms","cookies","accessibility","paia"]);
    const cases = [...Object.entries(baseline), ...Object.keys(verifiedLegal).map(key => [`/legal/${key}`, null] as const)];
    for (const [path, expected] of cases) {
      const result: Response = await worker.fetch(new Request(`https://tideline.invalid${path}`, {
        headers: { accept: "text/html" },
      }), { ASSETS: assets }, context);
      assert.equal(result.status, 200, path);
      const html = await result.text();
      const actual = copyOf(html, path);
      const exceptions = copyExceptions(html);
      // Only the approved label kinds may be excluded, and only on Board D's inner pages.
      for (const exception of exceptions) assert.ok(["on-this-page"].includes(exception.kind), `${path} unexpected copy exception ${exception.kind}`);
      assert.doesNotMatch(html, /aria-label="Breadcrumb"/, `${path} has no hero breadcrumb`);
      const section = sectionFor(path);
      const marked = [...extract(html, "header").matchAll(/<a\b[^>]*aria-current="page"[^>]*>/gi)].map(([tag]) => attribute(tag, "href"));
      if (section) assert.ok(marked.length >= 1 && marked.every(href => href === section), `${path} header marks ${section} as the current section`);
      else assert.equal(marked.length, 0, `${path} marks no header section`);
      for (const toc of exceptions.filter(exception => exception.kind === "on-this-page")) {
        assert.ok(toc.text.startsWith("On this page"), `${path} contents label`);
        for (const href of toc.links) assert.ok(href.startsWith("#") ? html.includes(`id="${href.slice(1)}"`) : href.startsWith("/legal/"), `${path} contents link ${href} has a target`);
      }
      assert.match(html, /class="tideline"/, path);
      assert.ok(actual.text.every(Boolean), `${path} landmarks`);
      if (expected === null) assertPreservedLegal(html, path);
      else assert.equal(fingerprint(actual), expected, `${path} copy, navigation or form contracts changed`);
      // Line breaks in this heading are hidden by CSS, so the words need real spaces for screen readers.
      if (path === "/") assert.match(html, /Logistics <span>with<\/span> care/, "home heading words need real separators");
      assert.equal((html.match(/<img[^>]*fetchpriority="high"/gi) ?? []).length, /<picture\b/.test(html) && path !== "/request-a-quote" ? 1 : 0, `${path} hero priority`);
    }
  } finally {
    restore();
  }
});

test("FAQs live on the homepage, the footer jumps there, the header has no FAQs link, and /faqs redirects", async () => {
  const restore = isolateCareerData();
  try {
    const { homeFaqs, moreFaqs } = await import("../app/faq-content");
    const workerFile = new URL("../dist/server/index.js", import.meta.url).href;
    const { default: worker } = await import(workerFile);
    const assets = { fetch: async () => new Response("Not found", { status: 404 }) };
    const context = { waitUntil() {}, passThroughOnException() {} };
    const get = (path: string) => worker.fetch(new Request(`https://tideline.invalid${path}`, { headers: { accept: "text/html" }, redirect: "manual" }), { ASSETS: assets }, context) as Promise<Response>;
    const answersIn = (html: string) => [...html.matchAll(/<details\b[^>]*>\s*<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>\s*<\/details>/g)].map(([,q,a]) => [stripFragment(q), stripFragment(a)]);

    const old = await get("/faqs");
    assert.equal(old.status, 308, "/faqs is a permanent redirect");
    assert.equal(old.headers.get("location"), "/#faqs");

    assert.ok(homeFaqs.length >= 4 && homeFaqs.length <= 5, "four or five questions on the homepage");
    const home = await (await get("/")).text();
    const main = extract(home, "main");
    const faqs = main.match(/<section\b[^>]*\bid="faqs"[\s\S]*?<\/section>/)?.[0] ?? "";
    assert.ok(faqs, "home has a #faqs section");
    assert.match(faqs, /aria-labelledby="faqs-title"/);
    assert.deepEqual(answersIn(faqs), homeFaqs.map(([q, a]) => [normalize(q), normalize(a)]), "home FAQ copy");
    const after = main.slice(main.indexOf(faqs) + faqs.length);
    assert.match(after, /^\s*<section\b[^>]*class="final-cta"/, "the quote band follows the FAQs");

    const resources = await (await get("/resources")).text();
    const more = resources.match(/<section\b[^>]*\bid="more-answers"[\s\S]*?<\/section>/)?.[0] ?? "";
    assert.deepEqual(answersIn(more), moreFaqs.map(([q, a]) => [normalize(q), normalize(a)]), "answers moved to Resources");
    assert.equal(homeFaqs.length + moreFaqs.length, 7, "all six original FAQs kept, plus the urgent-contact answer built from published contact details");

    for (const path of ["/", "/about", "/services", "/resources", "/contact", "/legal/privacy"]) {
      const html = await (await get(path)).text();
      const navLinks = [...extract(html, "header").matchAll(/(<a\b[^>]*>)([\s\S]*?)<\/a>/g)].filter(([, , label]) => stripFragment(label) === "FAQs").map(([, a]) => attribute(a, "href"));
      // 13 Dec 2026 (owner request): the FAQs button is removed from the header completely.
      assert.deepEqual(navLinks, [], `${path} header has no FAQs link`);
      const footer = extract(html, "footer");
      assert.doesNotMatch(footer, /href="\/faqs"/, `${path} footer has no old /faqs link`);
      assert.equal((footer.match(/href="\/#faqs"/g) ?? []).length, 2, `${path} footer FAQs links`);
    }
  } finally {
    restore();
  }
});
