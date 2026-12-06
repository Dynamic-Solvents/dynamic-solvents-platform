# Public-site inventory and section strategy — 2026-10-02

**Status:** design research and implementation constraints only. The user confirmed essential-only cookies. Both supplied motion clips have now been reviewed; three concepts are generated, with visual selection and the remaining motion/state frames pending. No application source, API, database or public deployment was changed for this inventory.

## Scope and sources

The current public-site implementation is a shared `PublicPage` / `PublicHero` / `RecipeSection` system driven by the approved 2026-10-01 pack. The pack has **23 page rows and 124 following-section rows**. Expanding the six-document legal template gives **27 concrete marketing routes plus the dynamic `/careers/[id]` template**. `/login`, recovery aliases, restricted MFA and the shared 404 are additionally recorded as access/error boundaries. Dynamic vacancy URLs are unbounded; no fake role was created.

- Actual source: [PublicPage.tsx](/workspace/dynamic-solvents-platform/app/public-site/PublicPage.tsx), [PublicHero.tsx](/workspace/dynamic-solvents-platform/app/public-site/PublicHero.tsx), [Sections.tsx](/workspace/dynamic-solvents-platform/app/public-site/Sections.tsx), [public-site.css](/workspace/dynamic-solvents-platform/app/public-site.css), [site-components.tsx](/workspace/dynamic-solvents-platform/app/site-components.tsx).
- Content/navigation: [content.ts](/workspace/dynamic-solvents-platform/app/public-site/content.ts), [navigation.json](/workspace/dynamic-solvents-platform/app/public-site/navigation.json), the actual careers/legal/service/guide page source and form components.
- Approved baseline: [APPROVAL.md](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-01/APPROVAL.md), [SITE-SPEC.json](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-01/SITE-SPEC.json), [PAGE-SPECS.md](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-01/PAGE-SPECS.md), [MOTION.md](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-01/MOTION.md), [ASSET-MANIFEST.json](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-01/ASSET-MANIFEST.json).
- The current working tree already contains public-site implementation changes. This audit observes those files without modifying or reverting them. The old masters are an approved baseline; the new height, consent and pending motion work require an updated review pack.

## Current browser audit

Installed Playwright Chromium opened **only `http://127.0.0.1:4173`** in isolated headless contexts. It did not navigate the user's live browser. There were 145 route/view measurements: 29 entries × 1440×900 desktop, 1440×1200 tall desktop, 390×844 mobile, 844×390 landscape and 720×450 reflow equivalent. All sampled routes returned 200; no horizontal page overflow was measured. Reduced motion was used for settled layout evidence. 720×450 models the layout viewport of 200% zoom on 1440×900; it is **not** a real browser-zoom accessibility certification.

Fresh marketing/login visits loaded only `http://127.0.0.1:4173` browser resource origins and produced no localStorage/sessionStorage keys. The menu-state visit also had no document cookie. This is fresh-session evidence, not a claim that authenticated cookies never exist. Form submissions and authentication were not performed.

Current first-section heights demonstrate why fixed pixel minima do not satisfy the request. Numbers below are measured heights, not recommended new sizes:

| Route | 1440×900 | 1440×1200 | 390×844 | 844×390 | 720×450 equivalent |
| --- | ---: | ---: | ---: | ---: | ---: |
| `/` | 760px | 760px | 840px | 760px | 760px |
| `/about` | 680px | 680px | 744px | 665px | 798px |
| `/services` | 680px | 680px | 798px | 620px | 620px |
| `/industries` | 680px | 680px | 743px | 620px | 620px |
| `/coverage` | 680px | 680px | 702px | 620px | 620px |
| `/safety-compliance` | 680px | 680px | 706px | 1015px | 933px |
| `/meet-the-team` | 524px | 524px | 448px | 483px | 483px |
| `/resources` | 694px | 694px | 748px | 1015px | 933px |
| `/faqs` | 464px | 464px | 358px | 620px | 620px |
| `/company-profile` | 680px | 680px | 732px | 620px | 620px |
| `/careers` | 680px | 680px | 703px | 648px | 676px |
| `/careers/[id] (currently unavailable)` | 510px | 510px | 440px | 620px | 620px |
| `/contact` | 436px | 436px | 358px | 620px | 620px |
| `/request-a-quote` | 398px | 398px | 383px | 620px | 620px |
| `/legal/privacy` | 370px | 370px | 316px | 620px | 620px |
| `/legal/terms` | 436px | 436px | 333px | 620px | 620px |
| `/legal/popia` | 370px | 370px | 358px | 620px | 620px |
| `/legal/cookies` | 370px | 370px | 316px | 620px | 620px |
| `/legal/accessibility` | 370px | 370px | 358px | 620px | 620px |
| `/legal/paia` | 370px | 370px | 358px | 620px | 620px |
| `/services/containerised` | 680px | 680px | 748px | 1015px | 933px |
| `/services/break-bulk` | 680px | 680px | 748px | 1015px | 933px |
| `/services/reefer` | 680px | 680px | 789px | 1015px | 978px |
| `/services/bonded` | 680px | 680px | 748px | 1015px | 933px |
| `/services/import-export` | 680px | 680px | 706px | 971px | 933px |
| `/services/dangerous-goods` | 680px | 680px | 748px | 1015px | 933px |
| `/resources/cargo-planning-guide` | 538px | 538px | 489px | 620px | 620px |
| `/resources/quote-checklist` | 538px | 538px | 489px | 620px | 620px |
| `/login` | 430px | 430px | 430px | 430px | 430px |

All current first sections are shorter than the 1200px-tall sample. In the 390px portrait sample even Home is 840px against 844px; Contact is 358px, Quote 383px and legal introductions 316–358px. Landscape split-photo heroes can already exceed one viewport, which is acceptable for a **minimum** height. The current Home following sections at 1440×900 are capability strip 310px, story 699px, services 618px, coverage 609px, process 404px, people 451px, resources 380px and CTA 112px.

Inspect-ready screenshots:

- [Home 390×844](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/home-mobile.png)
- [Contact 390×844](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/contact-mobile.png)
- [Home 390 menu open](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/home-mobile-open-menu.png)
- [Home 390 Services menu open](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/home-mobile-open-services.png)
- [Tablet visible Menu label](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/home-tablet-closed-menu.png)
- [Tablet Services menu open](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/home-tablet-open-services.png)
- [Tall desktop legal Terms 1440×1200](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/legal-terms-tall-desktop.png)
- [Tall desktop Home 1440×1200](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/home-tall-desktop.png)
- [Landscape Home 844×390](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/home-landscape.png)
- [Landscape Quote 844×390](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/quote-landscape.png)
- [Audit measurements](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/CURRENT-METRICS.json) and [capture script](/workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-02/research/current-audit/capture-inventory.mjs).

## Height and responsive contract for the new review pack

Every first public section uses **H: viewport minimum, content allowed to grow**. The intended implementation baseline is `min-block-size:100vh; min-block-size:100svh; min-block-size:100dvh; block-size:auto`. Treat the overlaid 88px desktop or 72px compact header and safe-area padding as part of this first-section space. Do not add a second viewport for the header. A minimum is not a fixed height: enlarged copy, translations, real role titles, forms or short landscape screens may extend it.

Following-section modes are literal per-route decisions below:

| Mode | Height rule | Use |
| --- | --- | --- |
| H | At least the current viewport block size; auto growth | Every first marketing/access/error section, including text-only legal, quote and contact introductions |
| I | At least one viewport; auto growth; content laid out as an immersive scene | Selected narrative, capability, requirements, process and original-graphic sections |
| F | Natural content height; ordinary document flow | Legal reading, FAQ answers, team grid, vacancy lists/description, forms, guide steps and checklists |
| C | Natural compact band; no viewport minimum | Facts, topic links, short help/document/status/related-link bands, final CTA and footer |

**72 of 124 spec following sections are I**; the remaining 52 are intentionally content-flow or compact sections. This keeps most following marketing sections immersive without forcing every reading step, legal paragraph, form or footer into another empty viewport.

All H/I sections need outer spacing for the fixed header and a readable inner content area. The section itself must not use `height:100vh`, `max-height:100vh`, `overflow:hidden` for content, nested scrolling, scroll snap or pinning. A decorative photo/motif frame may clip its own media; the text/action container must not. Header dropdowns and a true preferences dialog may scroll internally when necessary because they are overlays, not long page sections.

| Condition | Exact strategy |
| --- | --- |
| Wide desktop 1440×900 / 1920×1080 | H/I minimum follows viewport height; constrain text/content to the existing maximum 1280px shell and readable copy widths. Let photo cover within an independent frame; protect approved subjects/decals. Keep C/F density natural. |
| Tall desktop 1440×1200 / portrait desktop | Minimum grows to visible viewport height. Add composition space around the same content; do not stretch photographs, enlarge body copy to fill empty space or invent more content. For Home select its own portrait source when safe framing requires it. |
| Mobile 390×844 / 320×568 | 20px gutters; copy and controls stack; H/I retain viewport minimum but complete media/text/list may exceed it. Preserve every field and explanation. Team one column below 360px; narrow Quote header label remains meaningful. |
| Tablet 768×1024 / 1024×768 | Compact header applies at <=1100px. Prefer two-column body grids only where copy fits; four-check schematic 2×2. Portrait hero split may stack inside a viewport-minimum wrapper. |
| Landscape 844×390 / 932×430 | Short viewport may require H/I auto growth. Reduce vertical spacing before reducing text; keep header/menu targets >=44px. Use a hero split only when copy can retain >=320px and media >=280px plus gutters/gap; otherwise stack. Open-menu panel scrolls within the remaining viewport. |
| 200% text size /zoom | No fixed line count, forced H1 breaks or fixed-height text clips. Allow H/I to exceed the viewport and grids to collapse. Keep native form inputs, error summaries, consent rows and every action reachable. |
| 400% browser zoom / 320 CSSpx reflow | One reading column, natural height, no page-level horizontal scroll. Permit overflowing unbroken strings to wrap where semantically possible; Home “sub-Saharan” may need responsive typography so its protected word does not overflow. |
| Virtual keyboard or mobile browser chrome changes | Form/error sections remain in document flow; browser can scroll focused fields into view. Do not lock body scrolling to fit a full-screen section. Viewport units are decoration/layout minima, never an input interaction constraint. |
| Consent overlay | Preserve access to page/menu and visible focus. A preferences overlay can be scrollable within viewport with fixed visible action area; at narrow landscape/zoom, its own content grows/scrolls safely. It must not alter page-section heights. |

## Route and section matrix

Each numbered table is the ordered following-section matrix for that page/template. **Every hero is H**; no route is exempt because it uses an ivory introduction. Current layout recipes and literal IDs are retained as traceability. “Target strategy” is a proposed review-pack composition, not a claim that current CSS already does it. Shared desktop/mobile recipe behavior is defined after these tables.

### 01. `/` — `home`

First section: **H**. Current hero recipe: `photo-light`. Owning hero asset: `home-road-hero`. Current title: **Built for trade across sub-Saharan Africa.**

Keep the full-width original truck scene and readable upper/left copy zone. Use the portrait variant for portrait framing, including tall compact layouts when appropriate; protect the entire cab/decal. Landscape may extend beyond one viewport when the copy requires it. Keep capabilities and the final CTA compact.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#capabilities` | **C** | `three-inline` | Capability facts (no heading) — 3 groups |
| 2. `#story` | **I** | `split-photo-right` | Your cargo. A clear path forward. — 2 paragraphs, 1 link |
| 3. `#services` | **I** | `service-grid` | Services for the way you move. — 6 service rows, 1 link |
| 4. `#coverage` | **I** | `navy-split-diagram` | Across borders. Around your requirements. — 2 paragraphs, 1 link |
| 5. `#process` | **I** | `three-numbered` | From brief to next steps. — 3 groups |
| 6. `#people` | **I** | `three-principles` | People who take care of the details. — 3 groups, 1 paragraph, 1 link |
| 7. `#resources` | **I** | `two-resource-links` | Prepare a better cargo brief. — 2 groups, 3 links |
| 8. `#cta` | **C** | `cta-band` | Have a movement in mind? — 1 paragraph, 1 link |

### 02. `/about` — `about`

First section: **H**. Current hero recipe: `split-dark`. Owning hero asset: `about-operations`. Current title: **A regional focus. A practical approach.**

Retain the own operations photograph and the dark desktop editorial split. Compact portrait stacks ivory copy before the photo in the target design. Approach, principles, regional focus and people become distinct immersive scenes; company facts remain a short factual interruption.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#approach` | **I** | `editorial-two-column` | Start with the movement. — 2 paragraphs |
| 2. `#facts` | **C** | `four-facts` | The company at a glance. — 4 groups |
| 3. `#principles` | **I** | `three-principles` | Care in the details. — 3 groups |
| 4. `#region` | **I** | `navy-editorial` | Built for sub-Saharan cargo enquiries. — 1 paragraph, 1 link |
| 5. `#people` | **I** | `editorial-two-column` | People behind the plan. — 1 paragraph, 2 links |
| 6. `#cta` | **C** | `cta-band` | Tell us what needs to move. — 1 paragraph, 1 link |

### 03. `/services` — `services`

First section: **H**. Current hero recipe: `photo-light`. Owning hero asset: `services-overview-port`. Current title: **The right questions for every cargo movement.**

Keep its port-access-road photograph; frame copy clear of the cab. Six detailed services stay one complete section; it naturally exceeds one screen on mobile. Regulated requirements, the three-part brief and preparation links each form a separate immersive scene.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#cargo-services` | **I** | `service-grid-detailed` | Choose the service that fits your cargo. — 1 paragraph, 6 service rows |
| 2. `#regulated` | **I** | `navy-editorial` | Requirements before arrangements. — 2 paragraphs, 2 links |
| 3. `#brief` | **I** | `three-numbered` | Help us assess your request. — 3 groups |
| 4. `#help` | **I** | `two-resource-links` | Prepare the details before you enquire. — 2 groups, 2 links |
| 5. `#cta` | **C** | `cta-band` | Unsure which service to select? — 1 paragraph, 1 link |

### 04. `/industries` — `industries`

First section: **H**. Current hero recipe: `photo-dark`. Owning hero asset: `industries-warehouse`. Current title: **Cargo planning for the way your business works.**

Keep its own warehouse photograph and dark desktop copy treatment. Six use cases and six service links become complete immersive sections that may exceed one screen when stacked. Preserve cargo-specific review wording in the regional scene.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#needs` | **I** | `two-column-six` | Planning needs we can help assess. — 6 groups, 1 paragraph |
| 2. `#match` | **I** | `service-grid` | Start with the cargo type. — 1 paragraph, 6 service rows, 1 link |
| 3. `#route` | **I** | `navy-editorial` | A regional enquiry needs local detail. — 2 paragraphs, 1 link |
| 4. `#check` | **I** | `three-numbered` | Before you request a quote. — 3 groups, 1 link |
| 5. `#cta` | **C** | `cta-band` | Bring us your cargo requirements. — 1 paragraph, 1 link |

### 05. `/coverage` — `coverage`

First section: **H**. Current hero recipe: `photo-light`. Owning hero asset: `coverage-inland-road`. Current title: **Built around sub-Saharan trade.**

Use the own inland-road photo and the separate Collection → Route review → Delivery schematic. Scope, schematic, four route requirements and cross-border preparation form immersive scenes. Do not turn the schematic into a map or imply guaranteed country coverage.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#scope` | **I** | `editorial-two-column` | A broad regional focus. A route-specific review. — 2 paragraphs |
| 2. `#schematic` | **I** | `navy-regional-diagram` | From collection point to delivery brief. — 2 groups, 1 paragraph |
| 3. `#requirements` | **I** | `two-column-four` | What we need to review a route. — 4 groups |
| 4. `#borders` | **I** | `editorial-two-column` | Prepare for cross-border requirements. — 2 paragraphs, 2 links |
| 5. `#cta` | **C** | `cta-band` | Have a collection and delivery point? — 1 paragraph, 1 link |

### 06. `/safety-compliance` — `safety`

First section: **H**. Current hero recipe: `split-ivory`. Owning hero asset: `safety-inspection`. Current title: **Care starts before cargo moves.**

Use the own wheel-inspection photograph in an ivory split. Treat checks, three regulated-cargo groups, communication and document-request guidance as immersive scenes. All four checks stay named and readable; do not infer certification from icons.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#checks` | **I** | `four-checks-diagram` | Review the requirements at every handover. — 4 groups, 1 paragraph |
| 2. `#regulated` | **I** | `two-column-three` | Cargo-specific information matters. — 3 groups, 3 links |
| 3. `#visibility` | **I** | `navy-editorial` | Communication remains part of the plan. — 2 paragraphs, 1 link |
| 4. `#documents` | **I** | `editorial-two-column` | Request the documents relevant to your cargo. — 1 paragraph, 2 links |
| 5. `#cta` | **C** | `cta-band` | Share the requirements early. — 1 paragraph, 1 link |

### 07. `/meet-the-team` — `team`

First section: **H**. Current hero recipe: `ivory`. Owning hero asset: none (text-only). Current title: **People behind every movement.**

Use an ivory full-screen introduction and original decorative motif. Keep the six empty portrait records as a natural-height grid; values and regional perspective are immersive. No fabricated people or portraits.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#team` | **F** | `six-team-placeholders` | Meet the team. — 6 groups, 1 paragraph |
| 2. `#values` | **I** | `three-principles` | How we work together. — 3 groups |
| 3. `#region` | **I** | `navy-editorial` | Built around a regional perspective. — 1 paragraph, 1 link |
| 4. `#cta` | **C** | `cta-band` | Talk to the people behind the plan. — 1 paragraph, 2 links |

### 08. `/resources` — `resources`

First section: **H**. Current hero recipe: `split-ivory`. Owning hero asset: `resources-planning-desk`. Current title: **Useful information before cargo moves.**

Use the own planning-desk photograph in an ivory split. Planning links, the four-item information library and the guidance/expectations statement become immersive scenes; maintain actual destination links.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#planning` | **I** | `two-resource-links` | Start with a useful cargo brief. — 2 groups, 2 links |
| 2. `#library` | **I** | `two-column-four` | Find the information you need. — 4 groups, 4 links |
| 3. `#how` | **I** | `navy-editorial` | Guidance supports a conversation. — 1 paragraph, 1 link |
| 4. `#cta` | **C** | `cta-band` | Ready to share the details? — 1 paragraph, 1 link |

### 09. `/faqs` — `faqs`

First section: **H**. Current hero recipe: `ivory`. Owning hero asset: none (text-only). Current title: **Clear answers. Useful next steps.**

Make the text-only introduction full screen, then keep the topic band and all four question groups in compact/natural reading flow. Opening an answer expands the page immediately. Do not allocate one viewport to each individual question.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#topics` | **C** | `topic-links` | Browse a topic. — 4 links |
| 2. `#services-cargo` | **F** | `faq-group` | Services & cargo — 3 groups |
| 3. `#coverage-routes` | **F** | `faq-group` | Coverage & routes — 2 groups |
| 4. `#quotes-enquiries` | **F** | `faq-group` | Quotes & enquiries — 3 groups |
| 5. `#documents-updates` | **F** | `faq-group` | Documents & updates — 3 groups |
| 6. `#cta` | **C** | `cta-band` | Still need a cargo-specific answer? — 1 paragraph, 2 links |

### 10. `/company-profile` — `profile`

First section: **H**. Current hero recipe: `photo-light`. Owning hero asset: `profile-fleet`. Current title: **Dynamic Solvents at a glance.**

Use its own fleet illustration in the full-screen introduction. Confirmed facts stay short; cargo services, equipment information and regional review become immersive. The actual external company-profile document stays a compact document panel.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#facts` | **C** | `four-facts` | Confirmed company information. — 4 groups |
| 2. `#services` | **I** | `service-grid` | Cargo services. — 1 paragraph, 6 service rows, 1 link |
| 3. `#equipment` | **I** | `three-principles` | Equipment information. — 3 groups, 1 paragraph |
| 4. `#scope` | **I** | `navy-editorial` | A regional focus, assessed movement by movement. — 1 paragraph, 2 links |
| 5. `#document` | **C** | `document-panel` | Read the approved company profile. — 1 paragraph, 1 link |
| 6. `#cta` | **C** | `cta-band` | Discuss a cargo enquiry. — 1 paragraph, 2 links |

### 11. `/careers` — `careers`

First section: **H**. Current hero recipe: `split-dark`. Owning hero asset: `careers-shift`. Current title: **Help move trade forward.**

Use its own depot-colleagues photo in the full-screen introduction. Values, application process and regional context are immersive. Published vacancy rows, no-vacancies and temporarily-unavailable branches remain natural height and factual.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#values` | **I** | `three-principles` | Care in how we work. — 3 groups |
| 2. `#opportunities` | **F** | `live-careers` | Current opportunities. — 2 paragraphs, 1 link |
| 3. `#process` | **I** | `three-numbered` | When a vacancy is published. — 3 groups |
| 4. `#region` | **I** | `navy-editorial` | A regional perspective. — 1 paragraph, 2 links |
| 5. `#cta` | **C** | `cta-band` | Have a careers enquiry? — 1 paragraph, 1 link |

### 12. `/careers/[id]` — `vacancy`

First section: **H**. Current hero recipe: `photo-light`. Owning hero asset: `vacancy-yard`. Current title: **Role title to be supplied**

Every real role, closed/missing role and temporary-unavailable role starts with a full-screen introduction. Current UUID artwork map is empty, so real role heroes are ivory. Description and application are natural-height reading/forms; metadata/privacy stay compact. The illustrative vacancy photo is a review-template asset for one future explicitly assigned UUID.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#role-facts` | **C** | `three-inline` | Role information. — 3 groups |
| 2. `#role` | **F** | `vacancy-copy` | About the role. — 2 paragraphs |
| 3. `#application` | **F** | `career-application-form` | Apply for this role. — 1 paragraph |
| 4. `#privacy` | **C** | `quiet-note` | Your application information. — 1 paragraph, 1 link |

### 13. `/contact` — `contact`

First section: **H**. Current hero recipe: `ivory`. Owning hero asset: none (text-only). Current title: **Start a useful conversation.**

Use a full-screen ivory text introduction. Contact methods and the form stay in content flow in the next section. The unique Cape Town location photograph and the enquiry-help process become immersive lower sections. Do not make the form fixed height.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#contact` | **F** | `contact-form-split` | Contact the team. — 3 groups, 1 paragraph, 3 links |
| 2. `#location` | **I** | `photo-editorial` | Based in Cape Town. Focused on the region. — 1 paragraph, 1 link |
| 3. `#next` | **I** | `three-numbered` | Help us understand your enquiry. — 3 groups |
| 4. `#cta` | **C** | `cta-band` | Already have a cargo brief? — 1 paragraph, 1 link |

### 14. `/request-a-quote` — `quote`

First section: **H**. Current hero recipe: `ivory`. Owning hero asset: none (text-only). Current title: **Start with the cargo.**

Use a full-screen ivory text introduction with a direct anchor to the existing form in the target flow if needed. The entire form and sidebar remain natural height, followed by one immersive next-steps scene and a compact help band. No wizard or new fields.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#form` | **F** | `quote-form-with-sidebar` | Your movement details. — 1 paragraph |
| 2. `#next` | **I** | `three-numbered` | What happens after your enquiry. — 3 groups |
| 3. `#help` | **C** | `quiet-contact-band` | Need help with the brief? — 1 paragraph, 2 links |

### 15. `/legal/[document]` — `legal`

First section: **H**. Current hero recipe: `ivory`. Owning hero asset: none (text-only). Current title: **Privacy policy**

Each of six documents gets a full-screen text-only introduction. Status, contents, reading and related-document links retain natural reading flow after that. Use current source facts as audit evidence; the legal/content agent owns any new final wording.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#status` | **C** | `review-notice` | Draft for company and legal review. — 1 paragraph |
| 2. `#reading` | **F** | `legal-reading-with-toc` | Information we collect — 4 groups, 1 paragraph |
| 3. `#other` | **C** | `legal-links` | Other legal information. — 5 links |

### 16. `/services/containerised` — `containerised`

First section: **H**. Current hero recipe: `split-ivory`. Owning hero asset: `services-container`. Current title: **A clear plan for every container handover.**

Use its own services-container photograph and ivory split hero. Each of understand, four requirements, review qualifications, three steps and useful resources is an immersive scene; the final CTA is compact. Portrait stacks complete copy and image; landscape uses a split only when both copy and subject retain safe minimum widths. All requirement text remains present.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#understand` | **I** | `editorial-two-column` | Understand the movement. — 1 paragraph |
| 2. `#requirements` | **I** | `two-column-four` | Information to include in your enquiry. — 4 groups |
| 3. `#review` | **I** | `navy-editorial` | Before arrangements are confirmed. — 2 paragraphs, 1 link |
| 4. `#steps` | **I** | `three-numbered` | From cargo brief to next steps. — 3 groups |
| 5. `#resources` | **I** | `two-resource-links` | Prepare a useful brief. — 2 groups, 2 links |
| 6. `#cta` | **C** | `cta-band` | Ready to discuss this movement? — 1 paragraph, 1 link |

**Route-specific requirements:** Container details; Collection & delivery; Cargo & handling; Timing & readiness.

**Acceptance qualification:** Confirm who coordinates the collection or delivery handover and what information must be ready. Container movement availability is subject to cargo, route and operational review.

### 17. `/services/break-bulk` — `break-bulk`

First section: **H**. Current hero recipe: `split-ivory`. Owning hero asset: `services-breakbulk`. Current title: **Plan around the load, not just the route.**

Use its own services-breakbulk photograph and ivory split hero. Each of understand, four requirements, review qualifications, three steps and useful resources is an immersive scene; the final CTA is compact. Portrait stacks complete copy and image; landscape uses a split only when both copy and subject retain safe minimum widths. All requirement text remains present.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#understand` | **I** | `editorial-two-column` | Understand the movement. — 1 paragraph |
| 2. `#requirements` | **I** | `two-column-four` | Information to include in your enquiry. — 4 groups |
| 3. `#review` | **I** | `navy-editorial` | Before arrangements are confirmed. — 2 paragraphs, 1 link |
| 4. `#steps` | **I** | `three-numbered` | From cargo brief to next steps. — 3 groups |
| 5. `#resources` | **I** | `two-resource-links` | Prepare a useful brief. — 2 groups, 2 links |
| 6. `#cta` | **C** | `cta-band` | Ready to discuss this movement? — 1 paragraph, 1 link |

**Route-specific requirements:** Load description; Dimensions & weight; Handling & securement; Locations & timing.

**Acceptance qualification:** Equipment and handling arrangements depend on the actual load. Disclose any unusual dimensions, fragile items or site constraints before arrangements are confirmed.

### 18. `/services/reefer` — `reefer`

First section: **H**. Current hero recipe: `split-ivory`. Owning hero asset: `services-reefer`. Current title: **Temperature-sensitive cargo starts with precise requirements.**

Use its own services-reefer photograph and ivory split hero. Each of understand, four requirements, review qualifications, three steps and useful resources is an immersive scene; the final CTA is compact. Portrait stacks complete copy and image; landscape uses a split only when both copy and subject retain safe minimum widths. All requirement text remains present.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#understand` | **I** | `editorial-two-column` | Understand the movement. — 1 paragraph |
| 2. `#requirements` | **I** | `two-column-four` | Information to include in your enquiry. — 4 groups |
| 3. `#review` | **I** | `navy-editorial` | Before arrangements are confirmed. — 2 paragraphs, 1 link |
| 4. `#steps` | **I** | `three-numbered` | From cargo brief to next steps. — 3 groups |
| 5. `#resources` | **I** | `two-resource-links` | Prepare a useful brief. — 2 groups, 2 links |
| 6. `#cta` | **C** | `cta-band` | Ready to discuss this movement? — 1 paragraph, 1 link |

**Route-specific requirements:** Cargo & conditions; Reefer specifications; Handling & readiness; Route & timing.

**Acceptance qualification:** Required conditions and equipment suitability must be reviewed before acceptance. Do not assume a cold-chain guarantee or a particular reefer configuration from a general service description.

### 19. `/services/bonded` — `bonded`

First section: **H**. Current hero recipe: `split-ivory`. Owning hero asset: `services-bonded`. Current title: **Clarify the cargo status before the movement.**

Use its own services-bonded photograph and ivory split hero. Each of understand, four requirements, review qualifications, three steps and useful resources is an immersive scene; the final CTA is compact. Portrait stacks complete copy and image; landscape uses a split only when both copy and subject retain safe minimum widths. All requirement text remains present.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#understand` | **I** | `editorial-two-column` | Understand the movement. — 1 paragraph |
| 2. `#requirements` | **I** | `two-column-four` | Information to include in your enquiry. — 4 groups |
| 3. `#review` | **I** | `navy-editorial` | Before arrangements are confirmed. — 2 paragraphs, 1 link |
| 4. `#steps` | **I** | `three-numbered` | From cargo brief to next steps. — 3 groups |
| 5. `#resources` | **I** | `two-resource-links` | Prepare a useful brief. — 2 groups, 2 links |
| 6. `#cta` | **C** | `cta-band` | Ready to discuss this movement? — 1 paragraph, 1 link |

**Route-specific requirements:** Cargo status; Documentation; Handover points; Timing & cargo.

**Acceptance qualification:** Bonded status does not itself confirm route or cargo acceptance. Documentation and operational requirements must be clarified before arrangements are confirmed.

### 20. `/services/import-export` — `import-export`

First section: **H**. Current hero recipe: `split-ivory`. Owning hero asset: `services-import-export`. Current title: **Prepare for the next port handover.**

Use its own services-import-export photograph and ivory split hero. Each of understand, four requirements, review qualifications, three steps and useful resources is an immersive scene; the final CTA is compact. Portrait stacks complete copy and image; landscape uses a split only when both copy and subject retain safe minimum widths. All requirement text remains present.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#understand` | **I** | `editorial-two-column` | Understand the movement. — 1 paragraph |
| 2. `#requirements` | **I** | `two-column-four` | Information to include in your enquiry. — 4 groups |
| 3. `#review` | **I** | `navy-editorial` | Before arrangements are confirmed. — 2 paragraphs, 1 link |
| 4. `#steps` | **I** | `three-numbered` | From cargo brief to next steps. — 3 groups |
| 5. `#resources` | **I** | `two-resource-links` | Prepare a useful brief. — 2 groups, 2 links |
| 6. `#cta` | **C** | `cta-band` | Ready to discuss this movement? — 1 paragraph, 1 link |

**Route-specific requirements:** Movement direction; Container & cargo; Readiness & documents; Route & timing.

**Acceptance qualification:** Port requirements, documents and responsibilities need review. General coordination information is not a promise of customs clearance or guaranteed port timings.

### 21. `/services/dangerous-goods` — `dangerous-goods`

First section: **H**. Current hero recipe: `split-ivory`. Owning hero asset: `services-dangerous`. Current title: **Cargo information first. Acceptance after review.**

Use its own services-dangerous photograph and ivory split hero. Each of understand, four requirements, review qualifications, three steps and useful resources is an immersive scene; the final CTA is compact. Portrait stacks complete copy and image; landscape uses a split only when both copy and subject retain safe minimum widths. All requirement text remains present.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#understand` | **I** | `editorial-two-column` | Understand the movement. — 1 paragraph |
| 2. `#requirements` | **I** | `two-column-four` | Information to include in your enquiry. — 4 groups |
| 3. `#review` | **I** | `navy-editorial` | Before arrangements are confirmed. — 2 paragraphs, 1 link |
| 4. `#steps` | **I** | `three-numbered` | From cargo brief to next steps. — 3 groups |
| 5. `#resources` | **I** | `two-resource-links` | Prepare a useful brief. — 2 groups, 2 links |
| 6. `#cta` | **C** | `cta-band` | Ready to discuss this movement? — 1 paragraph, 1 link |

**Route-specific requirements:** Classification; Safety information; Packaging & quantity; Route & timing.

**Acceptance qualification:** A form submission does not confirm cargo acceptance. Dangerous-goods movements require operational and regulatory review before arrangements are confirmed.

### 22. `/resources/cargo-planning-guide` — `cargo-guide`

First section: **H**. Current hero recipe: `ivory`. Owning hero asset: none (text-only). Current title: **Plan the brief before the movement.**

Use a full-screen ivory introduction. Keep the topic band and five guide steps in normal continuous reading flow. The four-row example brief is the one immersive scene; CTA remains compact.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#guide-nav` | **C** | `topic-links` | In this guide. — 5 links |
| 2. `#cargo` | **F** | `guide-step` | 1. Describe the cargo. — 1 groups, 1 paragraph |
| 3. `#route` | **F** | `guide-step` | 2. Define collection and delivery. — 1 groups, 1 paragraph |
| 4. `#handling` | **F** | `guide-step` | 3. Explain handling needs. — 1 groups, 1 paragraph |
| 5. `#timing` | **F** | `guide-step` | 4. State the timing. — 1 groups, 1 paragraph |
| 6. `#documentation` | **F** | `guide-step` | 5. Clarify documentation. — 1 groups, 1 paragraph |
| 7. `#example` | **I** | `navy-example-brief` | A useful brief brings the details together. — 5 paragraphs |
| 8. `#cta` | **C** | `cta-band` | Turn the brief into an enquiry. — 1 paragraph, 2 links |

### 23. `/resources/quote-checklist` — `quote-checklist`

First section: **H**. Current hero recipe: `ivory`. Owning hero asset: none (text-only). Current title: **The details behind a useful quote request.**

Use a full-screen ivory introduction. Five checklist groups remain continuous reading flow; the enquiry/booking distinction forms one immersive navy scene. Checklist ticks are static content, not a second form.

| Order / literal ID | Mode | Current recipe | Heading / density |
| --- | --- | --- | --- |
| 1. `#contact` | **F** | `static-checklist` | Your contact details. — 2 groups |
| 2. `#cargo` | **F** | `static-checklist` | Your cargo. — 3 groups |
| 3. `#locations` | **F** | `static-checklist` | The collection and delivery points. — 2 groups |
| 4. `#timing` | **F** | `static-checklist` | The timing. — 2 groups |
| 5. `#additional` | **F** | `static-checklist` | Additional requirements. — 4 groups |
| 6. `#expectations` | **I** | `navy-editorial` | An enquiry starts a review. — 1 paragraph, 1 link |
| 7. `#cta` | **C** | `cta-band` | Have the details ready? — 1 paragraph, 1 link |

### Legal document expansion

All six routes use **H introduction → C status → F reading → C related links → C footer**. Keep each document’s title and contents independent; do not substitute a generic privacy screen for all legal URLs. The following headings are current source inventory, not final legal drafting.

| Concrete route | Current document title | Current reading headings |
| --- | --- | --- |
| `/legal/privacy` | Privacy policy | Information we collect; Why we use it; Sharing and safeguards; Retention; Your choices and rights |
| `/legal/popia` | POPIA privacy notice | Responsible party; Purpose and information; Operators and transfers; Security and retention; Access, correction and objection; Complaints |
| `/legal/terms` | Website terms and conditions | Website use; Information and availability; Enquiries and quotations; Third-party services; Approval status |
| `/legal/cookies` | Cookie policy | Essential cookies only; Authenticated sessions; Analytics and marketing |
| `/legal/accessibility` | Accessibility statement | Commitment; Target; Report a barrier; Ongoing improvement |
| `/legal/paia` | PAIA access guidance | How to enquire; Assessment; Manual and forms |

### Dynamic, validation and error states

| Route / component | State | Sections / protected behavior |
| --- | --- | --- |
| `/careers` | Published rows | H hero; I values; F `#opportunities` with actual published records; I process/region; C CTA. Order by published_at as source does. Long lists grow; no fake demo jobs. |
| `/careers` | Empty | Same section order. Exact current branch “No public vacancies are listed right now.” / “Check back for future opportunities.” plus Contact CTA. |
| `/careers` | Query unavailable | Same section order. Exact branch “Vacancies are temporarily unavailable.” / “Please try again shortly.” The audit saw this unavailable branch; it is not evidence of an empty vacancy database. |
| `/careers/[id]` | Published role | H real title/location/employment intro; C `#role-facts`; F `#role`; F `#application`; C `#privacy`. Source description and requirements are authoritative. Artwork map currently empty. |
| `/careers/[id]` | Well-formed missing/unpublished role | H “This vacancy has closed.” intro; F `#role` with applications no longer accepted/current-vacancies link; C privacy. No application form. |
| `/careers/[id]` | Query unavailable | H unavailable intro; F `#role` with temporary-unavailable wording and current-vacancies link. No role facts/form/privacy branch invented. |
| `/careers/[id]` | Invalid identifier | Existing source guard `/^[0-9a-f-]{36}$/i` calls notFound. Do not strengthen/change API or validation behavior within a visual task. |
| `/services/[service]`, `/resources/[guide]`, `/legal/[document]` | Unknown slug | Existing source calls notFound. Shared404 should be reviewed as H main content plus compact recovery/footer. |
| `/contact`, `/request-a-quote` | Idle | All existing labelled inputs/fieldsets, consent checkbox and Send enquiry action present; no content-motion hiding. |
| EnquiryForm | Invalid required/email/message/consent | Inline aria-invalid/describedby and existing role=alert summary/focus-field buttons; page expands; preserve entered values. |
| EnquiryForm | Sending | “Sending…”, disabled submit, aria-busy=true; layout stable; optional loader visual must not cover or delay the form. |
| EnquiryForm | Success | Only after response.ok and result.ok===true. Existing success statement; actual form reset/idempotency reset retained. It does not confirm a cargo booking. |
| EnquiryForm | Network/server/rate/payload/origin/idempotency error | Existing source-specific error message/status; fields stay usable and entered values survive failure. IDEMPOTENCY_CONFLICT clears the current key. |
| CareerApplicationForm | Idle/native validation/upload | Native labelled PDF chooser, maximum 5MB disclosure, hidden vacancyId FormData contract; required consent. |
| CareerApplicationForm | Submitting/error | “Submitting…”, busy/disabled action; server/network message in role=alert; all controls remain stable. |
| CareerApplicationForm | Success | Form replaced with role=status acknowledgement only after actual response.ok; private CV/storage contract retained. |
| FAQ details | Initial/open/closed | Eleven questions total: first Services & cargo and first Quotes & enquiries open initially; others closed. Independent native details; answer height auto. |
| Photos/motion | Image unavailable, JS unavailable, imports fail, reduced motion, saveData | Complete readable HTML, action links and reserved media geometry stay available. No indefinite blank overlay or content hidden until animation starts. |

### Public access and protected boundaries

| Route / pattern | Current source | Inventory implication |
| --- | --- | --- |
| `/login` | PublicFrame, includeMotion=false, existing staff-login/LoginForm | Target first access section H with form auto growth; footer C. No animation of credentials, recovery or status. Preserve noindex/nofollow. |
| `/login?error=unauthorised` | Login access denied alert | Same H wrapper; exact alert remains visible, form grows. |
| `/login?error=recovery` | Invalid/expired recovery alert | Same H wrapper; actual recovery status remains visible. |
| `/login?next=…` | Internal-only next accepted; default/operations | Preserve safe internal next handling. Do not infer new public portal permissions. |
| `/staff-login` | Redirects to/login, forwarding string query values | No second designed login page or extra loading interstitial. |
| `/login/reset`, `/staff-login/reset` | Same password update component/action | Security boundary, same first-section H wrapper if shared shell is later aligned; natural-height password form. Pending Saving…, success/error contract preserved. |
| `/login/mfa` | Restricted admin identity/AAL2 checks and MFA actions | Protected security view. Preserve current redirects, QR/secret/code flow and labels; do not include actual account data in public review art. |
| `/auth/callback`, `/auth/confirm`, `/api/auth/logout` | Auth endpoints | No public marketing redesign or consent interception; preserve transport/session behavior. |
| `/operations/**`, `/client/**`, `/driver/` and associated API routes | Operations, clients and offline driver tools | Outside public-site visual scope. Marketing motion/loader/consent must be scoped to .public-site; do not animate or reset protected content/storage. |
| Unknown route /404 | Separate not-found.module.css and own short brand footer | Target H recovery main + C footer. Keep Back to home and actual status; no public data requests, fabricated navigation or trapped focus. |

## Shared recipe behavior

| Current recipe | Desktop composition | Mobile / landscape / zoom growth rule |
| --- | --- | --- |
| `three-inline` | 3 inline facts | Facts stack; never compress factual wording |
| `four-facts` | 4 facts across | 2×2 then one column if text needs it |
| `split-photo-right` | Copy + route-owned photo, 5:6 | Copy then 3:2 photo; allow full section growth |
| `editorial-two-column` | Two readable columns; single paragraph uses one wider column | Single reading column; no text smaller than body size |
| `service-grid` | 6 service rows in 2 columns | 6 stacked rows; immersive minimum can be exceeded |
| `service-grid-detailed` | 6 service rows with Prepare lists, 2 columns | 6 complete stacked rows including Prepare lists; no carousel or clipping |
| `two-column-six` | 6 use cases, 2×3 | One column; row lengths may exceed viewport |
| `two-column-four` | 4 complete groups, 2×2 | One column; all explanation remains visible |
| `two-column-three` | 3 complete groups across | One column; 2 columns only if copy fits |
| `three-principles` | 3 groups across | One column; 2 on tablet if readable |
| `three-numbered` | 3 steps across; numbering stable | 3 stacked steps in one continuous section |
| `navy-editorial` | One navy editorial scene, max readable copy width | One column; preserve qualification beside action |
| `navy-split-diagram` | Copy left; Home planning graphic right | Copy, scaled original SVG, full-size HTML captions stacked |
| `navy-regional-diagram` | Coverage planning schematic + HTML captions | Same schematic scaled; captions stack; no invented geography |
| `four-checks-diagram` | 4 stable labelled checks + decorative connectors | 2×2 tablet; vertical 4-step list below 600px |
| `two-resource-links` | 2 useful resource entries side by side | 2 stacked complete links; target minimum 44px |
| `six-team-placeholders` | 6 genuine empty records in a 3×2 portrait grid | 2 columns 360–599px, 1 below 360px; grid remains natural height |
| `photo-editorial` | Copy + Contact coastal photograph, 5:7 | Copy then route-owned photograph; preserve skyline framing |
| `document-panel` | Document icon/copy + external document link | Copy then genuine external link; no fake PDF preview |
| `topic-links` | Wrapping topic anchors | 2 columns or wrap; short navigational band |
| `faq-group` | Independent native details with rule separators | Native summaries/answers wrap; answer-open height is content driven |
| `guide-step` | Readable main column + useful-details sidebar | Main paragraph then useful details; no fixed viewport gaps between reading steps |
| `static-checklist` | Static content in 2 columns | One column; decorative ticks remain non-interactive |
| `navy-example-brief` | 4 stable labelled HTML rows in a navy scene | 4 full-size rows stacked; no miniature SVG text |
| `cta-band` | Short copy/action band | Copy then full-width action; natural compact height |
| `quiet-contact-band` | Short help copy + ordinary contact links | Stack links under help copy; natural height |
| `quiet-note` | Plain factual note in normal flow | Same readable note; no full-screen treatment |
| `review-notice` | Explicit current content status in normal flow | Same status until revised copy is supplied by legal/content work |
| `contact-form-split` | Contact methods 5/12 + form 7/12 | Contact methods then complete single-column form; no nested form scroll |
| `quote-form-with-sidebar` | Form 8/12 + sidebar 4/12 | Complete form first, then route-owned photo/help sidebar |
| `career-application-form` | Readable application column; name/email may share a row | Native PDF input and all fields stack; allow status to expand |
| `live-careers` | Real vacancy rows or authoritative empty/unavailable state | Every published row remains visible in normal flow |
| `vacancy-copy` | Real description + requirements, preserving line breaks | Single reading column; long descriptions extend the page |
| `legal-reading-with-toc` | 240px contents rail + ~760px readable column | Contents above readable text; anchors remain predictable |
| `legal-links` | Wrapped related legal links | Wrap/stack; every other document stays reachable |

## Shared shell, navigation and consent states

Header source currently uses transparent photo/ivory/dark variants, an enhanced fixed header with navy glass tint at scrollY >=48px, 88px desktop and 72px compact height. Desktop navigation is Company / Services / Coverage / Resources / Contact, plus Login and Request a quote. `details[name]` ensures one desktop disclosure opens at a time. The current compact-header breakpoint is <=1100px.

| Shared state | Current evidence | New review-pack requirement |
| --- | --- | --- |
| Desktop closed | Brand, 5 navigation destinations/disclosures, Login, quote action | Keep all real destinations; maintain photo readability and visible keyboard focus. |
| Company open | 4 company destinations in short disclosure | Desktop panel under its trigger; content auto height. Include keyboard/Escape close and focus return. |
| Services open | Overview; 6 service details in 2 groups; Who we help; Safety | Same complete destinations. Two columns desktop; compact nested list scrolls when viewport is short. |
| Resources open | Overview; planning guide, checklist, FAQs; profile, PAIA | Same complete destinations. No thumbnails using another route’s asset. |
| Compact closed | Literal Menu text + List/X icons; font-size 0 hides label only below 600px | **Replace visible Menu at every compact width with a clear three-horizontal-line hamburger.** Keep accessible label “Navigation menu”; aria-hidden strokes; >=44×44px target. At 768×1024 current Menu is visible at 16px. |
| Compact open | Native top-level details and nested Company/Services/Resources; remaining destinations/quote | Show a distinct close state; preserve native expanded semantics, no-JS disclosure, Escape, outside-pointer close, navigation close and focus restoration. Do not add a focus trap unless the final design intentionally uses a modal dialog. |
| Compact long/open landscape | Panel uses max-height:calc(100svh -72px), overflow:auto | Entire link list remains reachable within short viewport; no hidden final CTA or footer consent requirement. |
| Scrolled header | Fixed navy tint/background transition | Smooth tint transition, stable logo/control geometry; motion preference honored. |
| Footer | Brand, Company, Explore, Resources, Contact; 5 legal links | Preserve every existing fact/link and copyright/registration; add ordinary **Cookie preferences** button independent of Cookies policy link. Footer stays natural compact height. |
| Fresh consent | No current consent component | New essential-only first-visit notice with **Accept**, **Decline**, **Customise**. Clearly explain that necessary technologies remain active; optional analytics/marketing are not in use. User choices must not affect core forms/authentication. |
| Accept | Absent | Save acknowledgement/preference; close notice; no optional integrations enabled. Revisit stays quiet until policy/version requires renewed choice. |
| Decline | Absent | Save acknowledgement/preference; close notice; no optional integrations enabled. Essential technologies remain available. |
| Customise | Absent | Open preferences with Essential always active and concise purpose information; no working analytics/marketing toggles for unavailable integrations. Provide explicit save/close controls. Final wording/schema belongs to legal/content work. |
| Footer reopen | Absent | Cookie preferences opens same panel from every public footer, exposes current choice and permits changing/saving it. Preserve triggering focus on close. |
| Storage unavailable | No preferences record today | Notice/actions still work during current session; never block page or make consent save pretend to persist. Keep an accessible status when material. |
| Consent with keyboard/reduced motion/zoom | Absent | Labelled controls and dialog/region semantics; no timed disappearance, no animation-only state change, no tiny dismiss target; safe internal scroll at 320 CSSpx/short landscape. |

Consent is a new shared capability. Because the user confirmed **essential-only**, accepting must not silently enable analytics, marketing pixels, embeds or third-party scripts. Declining must not attempt to delete essential auth/driver storage. The legal/content agent owns exact notice/policy wording and persistence details; this inventory establishes the real dependency/storage boundaries.

## Actual cookies, storage, third-party and tracking inventory

| Technology / asset | Source evidence | Public/essential classification and design consequence |
| --- | --- | --- |
| Supabase SSR auth cookie family | lib/supabase/server.ts and middleware.ts use getAll/setAll; actual cookie names are SDK/project dependent | Essential authorised session continuity. Do not invent a complete hard-coded cookie list from SDK code alone. Public marketing routes are not in proxy matcher. |
| Session refresh matcher | proxy.ts covers /operations, /api/staff, /api/operations, /client, /api/client | Protected boundary; consent must not prevent required security refresh. |
| `ds_driver_session` | lib/operations/driver-input.ts; app/api/driver/session/route.ts | Essential driver grant cookie, HTTPOnly, SameSite strict, path /api/driver, secure on HTTPS; expiry from session result. Never exposed/altered by marketing preferences. |
| IndexedDB `ds-driver-v1` | public/driver/store.mjs stores reports/settings/task/epoch | Essential offline operations data; outside marketing redesign. Do not erase pending driver reports through consent. |
| `ds-driver-logout` / temporary `ds-driver-storage-check` | public/driver/app.mjs | Essential operational logout/storage check; outside public preference reset. |
| Enquiry idempotency key | EnquiryForm React useRef; crypto.randomUUID | In-memory only today; not a cookie/localStorage record. Preserve same idempotency semantics. |
| Marketing browser storage | No localStorage/sessionStorage calls in current public components; fresh audit observed none | New preference storage will be a new declared necessary record, not a pre-existing implementation. |
| Archivo /Inter Tight fonts | Root layout imports installed @fontsource packages | Self-hosted public font resources; no Google Fonts network consent. |
| GSAP /ScrollTrigger /Phosphor | Installed packages, dynamically bundled/local | Local UI resources; no third-party CDN tracker. |
| Approved photos/logo/social image | Local public/media/public-2026 assets, dynamic-solvents-logo.png, media/social-sharing.png | Local media; no embedded remote gallery/tracker. |
| Company profile link | Actual Google Drive file URL in profile#document | Ordinary explicit external navigation, no automatic embed. Keep real link. |
| Telephone/email/WhatsApp | Actual tel/mailto/wa.me contact links | Explicit user navigation/communication actions; not background-loaded tracking assets. |
| Optional analytics/marketing | Case-insensitive source scan found no gtag/GTM/GA, Pixel, Hotjar, Plausible, PostHog, Clarity or equivalent integration | User confirms essential-only. No integration exists to switch on. Cookie policy currently explicitly says no optional analytics/marketing. |
| Video component | app/background-video.tsx exists; no app import/use of BackgroundVideo was found | Dormant legacy local clip helper, not a current public autoplay asset. Do not treat it as approved motion footage or loader reference. |

Current source scan included app, lib and public functional files. Audit observed client requests only; server-side Supabase careers reads can occur without appearing in browser resource logs. Existing deployment/CDN infrastructure cookies are not proven by this localhost audit.

## Asset ownership and shared material

Approved original masters remain in the 2026-10-01 pack: 19 photographic masters plus 1 Home portrait variant. Compression exports already exist under public/media/public-2026 as AVIF/WebP at 360, 640, 960, 1600 candidate widths without enlargement or source overwrite. PublicPhoto checks asset ownerRoute at render time and preserves intrinsic dimensions/alt/focal-position data. A page may use only its own photograph, including body/sidebar/thumbnail/background placements.

| Asset key | Owning route | Native pixels | Current intended use / focal position |
| --- | --- | --- | --- |
| `about-operations` | `/about` | 1536×1024 | About hero; 60% 50% |
| `careers-shift` | `/careers` | 1672×941 | Careers overview hero; 60% 50% |
| `contact-cape-town` | `/contact` | 1672×941 | Contact location section only; 50% 50% |
| `coverage-inland-road` | `/coverage` | 1672×941 | Coverage hero; 45% 60% |
| `home-road-hero-mobile` | `/` | 941×1672 | Home mobile hero only; 50% 75% |
| `home-road-hero` | `/` | 1672×941 | Full-width Home desktop hero; 70% 65% |
| `home-terminal-story` | `/` | 1536×1024 | Home cargo-first editorial frame; 50% 50% |
| `industries-warehouse` | `/industries` | 1672×941 | Who we help hero; 65% 60% |
| `profile-fleet` | `/company-profile` | 1672×941 | Company profile hero; 50% 60% |
| `quote-container-detail` | `/request-a-quote` | 1122×1402 | Quote sidebar only; 50% 50% |
| `resources-planning-desk` | `/resources` | 1536×1024 | Resources overview hero; 50% 50% |
| `safety-inspection` | `/safety-compliance` | 1536×1024 | Safety hero; 50% 55% |
| `services-bonded` | `/services/bonded` | 1448×1086 | Bonded cargo service hero; 60% 50% |
| `services-breakbulk` | `/services/break-bulk` | 1448×1086 | Break-bulk service hero; 55% 55% |
| `services-container` | `/services/containerised` | 1448×1086 | Containerised service hero; 55% 55% |
| `services-dangerous` | `/services/dangerous-goods` | 1448×1086 | Dangerous-goods service hero; 60% 50% |
| `services-import-export` | `/services/import-export` | 1448×1086 | Import/export service hero; 65% 60% |
| `services-overview-port` | `/services` | 1672×941 | Services overview hero; 65% 65% |
| `services-reefer` | `/services/reefer` | 1448×1086 | Reefer service hero; 50% 55% |
| `vacancy-yard` | `/careers/[id]` | 1672×941 | Vacancy review template; future assignment to exactly one confirmed UUID; 60% 60% |

- Shared UI exception: the genuine company logo, functional Phosphor line icons, typefaces/tokens, header/footer controls and consent controls. Do not turn shared imagery into a stock-photo pool.
- Original line-graphic ownership: Home cargo-planning curve; Coverage straight schematic; Safety four-check sequence; Cargo Guide four-row brief; Team decorative motif. Their labels remain HTML text and source meaning, not evidence of live transport status.
- Guides, FAQ, legal and team heroes remain photo-free. No borrowed truck photograph as a legal/FAQ background and no generated team identity.
- Team has exactly six null records for name/role/bio/image. Current visible wording is Portrait to be supplied / Name to be confirmed / Role to be confirmed / Biography to be supplied.
- Vacancy artwork map is empty. `vacancy-yard` belongs to the review template and may be assigned to exactly one approved real UUID; it is not a shared default for every vacancy.
- Illustrative fleet/people photographs do not prove staff identity, vehicle ownership, certification or guaranteed network reach. Preserve original genuine DS cab-side decals and plain containers; select safe cover/contain/focal framing at extreme ratios.
- Social-sharing image/icon remain site metadata; reference research, generation screenshots and motion-board demos do not become shipped runtime assets.

## Protected business/content contracts

- Preserve **Dynamic Solvents (Pty) Ltd**, established 2021, registration 2021/480980/07, Cape Town/South Africa and South Africa/sub-Saharan Africa coverage language. Availability is subject to cargo, route and operational review. Do not infer ports, offices, countries, certifications, fleet counts, live tracking, customer logos or acceptance promises.
- Preserve current telephone 021 873 9008, email info@dynamicsolvents.co.za, WhatsApp 064 228 8544 and Monday–Saturday 08:00–17:00 SAST facts and actual destination links.
- Services remain six actual detailed routes. Services-overview legacy anchors stay `containerised`, `bulk`, `reefer`, `bonded`, `import-export`, `dangerous`; links now go to dedicated routes.
- Contact remains name, email, company, enquiryType, message, consent and hidden honeypot. No added telephone input. Message 10–4000 characters. Enquiry type values are General enquiry / Compliance documents / Careers / Partnership.
- Quote remains single-page Contact details / Cargo and route / Handling requirements fieldsets with existing field names. Keep the displayed Break-bulk & consolidation mapped to submitted **Bulk load delivery**. No country field, wizard, automated quote, unsupported upload or new request-body shape.
- Both enquiry forms use `/api/enquiries` JSON with kind, idempotencyKey, website honeypot, consent and handling booleans. Only actual successful response yields acknowledgement. Existing abuse protection/idempotency/error-focus behavior is authoritative.
- Career application remains `/api/careers/applications` FormData containing vacancyId, name, email, phone, coverNote, cv, consent. Required PDF maximum 5MB and private storage unchanged; do not represent an unsupported drag/drop service or new backend.
- Careers data remains published_career_vacancies; source has description and requirements, not a separate responsibilities field. Preserve closed, unavailable and invalid-identifier branches. No real application is submitted during visual review.
- Real company-profile external link remains [supplied Drive document](https://drive.google.com/file/d/1K3IZPls4PVwFxZejKd3itLHNHa8EHQLq/view). Keep actual external destination semantics.
- Existing legal approval notices and facts are current source evidence. The final legal/content revision must correspond to real approved business facts and the confirmed essential-only technology inventory; visual art must not imply certification or approvals absent from supplied information.

## Loading and motion inventory for the pending video phase

Current installed foundation is GSAP 3.13 + ScrollTrigger, React 19, self-hosted Archivo/Inter Tight and Phosphor icons. MotionEffects scopes work to the public root, dynamically imports GSAP/ScrollTrigger, registers once, uses gsap.context/matchMedia, observes route pathname, checks reduced motion/saveData and cleans up listeners/timelines. Original public SVG/HTML graphics already exist. No Framer Motion, MotionPath dependency, canvas, shader or film is needed for the current system.

Current approved motion baseline: hero heading/introduction/photo entrance, short text/row/photo reveals, 160ms menu inner-surface entrance and link-arrow hover, 180ms header tint; Home 4.8s packet path with deliberate replay; Coverage 2.8s path; Safety 2.4s checks; Cargo Guide 1.5s brief rules. These are historical accepted design inputs, **not a new visual choice based on videos that have not yet arrived**.

No `loading.tsx`, public site loading component or dedicated branded route-transition loader was found. Existing busy states are form-specific. The requested unique site loading state is therefore a new design requirement, not polish of an existing loader. Avoid conflating actual form submission with route-loading decoration.

| State to cover in the motion/loading pack | Required invariant |
| --- | --- |
| First visit/cold assets | Actual content can render immediately; do not enforce a decorative wait or fake percent progress. A loader design must resolve on real readiness and preserve a readable fallback. |
| Fast/repeat page navigation | No forced repeated splash; route links respond immediately; URL, focus and native back/forward behavior remain stable. |
| Slow route/assets | Bounded loading state with real page context, visible useful fallback; reserved media geometry prevents layout shift. |
| Failed media/import/route load | No indefinite overlay; content and controls visible where available; actual failure message/retry route must match app capability. |
| Careers data wait/unavailable | Distinguish live data pending from true empty/closed/unavailable states; loader never fabricates vacancies. |
| Form sending/application submitting | Keep native existing busy text and actual status; no decorative route-loader takeover. |
| Reduced motion/saveData | Fully static completed layouts; no site loader choreography, path motion, photo scale, infinite cycle or forced scrolling. |
| JS unavailable | Complete SSR content, native disclosures, links and fallback forms remain reachable; no blank starting styles in CSS. |
| Rapid navigation/leave/tab hidden | Cancel/revert public work; no duplicated observers/timelines and no motion leaking into auth/operations/client/driver. |
| Long H/I section | Motion starts when relevant content enters the viewport; do not hide the entire scene at top and wait until a tall section fully fits. |
| Videos supplied later | Inspect the actual user files before choosing motion choreography; storyboard real first/loading/settled/reduced states. Do not ship reference videos or invent their content. |

Never animate inputs, labels, forms, submission/error/success regions, actual vacancy availability messages, legal reading position, primary navigation/footer links or consent action accessibility. Header/menu response does not wait for animation. Keep all H1 wrapping responsive; use complete heading blocks rather than computed line/character splitting. Smooth means stable responsive composition and intentional short transitions, not scroll hijacking or a mandatory sequence.

## Complete review/QA state checklist

1. Every concrete marketing route and each meaningful vacancy state: desktop H at 1440×900, tall/portrait H at 1440×1200, mobile 390×844, narrow 320×568 and short landscape 844×390. Capture representative I/F/C transitions below the fold, not only heroes.
2. Shared menu: desktop Company/Services/Resources open; compact hamburger closed/open and nested groups; short-landscape panel scroll; keyboard focus/Escape/navigation close; photo/light/dark/scrolled themes; narrow quote action.
3. Consent: first visit, Accept, Decline, Customise, save, current choice, revisit, footer reopen, Escape/close/focus return, blocked preference storage, reduced motion and 200%/400% reflow. Essential-only stays true in every state.
4. Contact/Quote/application: idle, validation, busy, success, server/network error and focus-return states using isolated mocks or source-authoritative fixtures. Do not post live enquiries or create database vacancies to make screenshots.
5. Native FAQ defaults and multiple independently open answers; guide/checklist/legal contents anchors with sticky-header offsets; actual profile/contact external links; team null placeholders; unknown slug 404.
6. User-supplied video-inspired loading/motion storyboards after uploads; settled match, reduced/static fallback, slow/failure/rapid-navigation states, visible-tab lifecycle and no JS. Record functional semantics separately from decorative motion.

**Handoff:** this inventory is complete enough to build the entire refreshed design pack. The parent owns Product Design workflow and route/design-phase documents; legal/content and motion agents own their distinct files. Final loading/motion visual choices remain pending the user’s uploads. No public deployment is part of this research task.
