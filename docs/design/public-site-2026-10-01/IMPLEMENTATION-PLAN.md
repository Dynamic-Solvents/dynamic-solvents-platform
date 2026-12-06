# Luna Max: approved public-site images to code

Design approved: 2026-10-02. The user confirmed the review pack with “this is perfect” and requested this implementation plan. Start the application build when the user chooses Implement Plan after switching to Luna Max. A model switch alone does not start the build.

Project: /workspace/dynamic-solvents-platform
Design pack: /workspace/dynamic-solvents-platform/docs/design/public-site-2026-10-01
Design baseline: 5661d612552712002c25053413d85ddbe263d487, branch work.

## Outcome and scope

Implement the entire future MAIN public website from the approved full-page designs: 23 page templates, all six legal documents, every navigation destination, responsive layouts, real existing enquiry/application behavior and the specified motion. Preserve the separate coming-soon site and operational portals. This plan authorizes a local implementation after Implement Plan; hosting, deployment and replacement of coming-soon remain separate.

The selected visual targets are the 34 current images in GENERATED-MEDIA.json: 28 desktop pages, three complete mobile pages, two Home open-dropdown states and one motion storyboard. Use the 19 approved photographic masters and one Home portrait variant. APPROVAL.md freezes their filenames and SHA-256 hashes. Exclude screens/superseded/, research screenshots and old public-site artwork.

The site must communicate South Africa and sub-Saharan Africa broadly, with service availability subject to cargo, route and operational review. Use the approved useful copy throughout; do not shorten pages to headline-only sections.

## Required Product Design workflow and source authority

Use Product Design image-to-code, followed by design-qa as the blocking completion gate. Load the router and user-context first, and run the user-context preflight when available. These were read while preparing this plan; preflight found no saved context, so the approved pack is the context.

This is an existing responsive website with approved desktop and mobile targets. Preserve its production runtime and established behavior. Do not scaffold a replacement app, choose the mobile-app template, repeat ideation, research alternative designs or regenerate approved assets.

Read in order:

1. This IMPLEMENTATION-PLAN.md and APPROVAL.md.
2. REVIEW.md and GENERATED-MEDIA.json: exact selected images and revisions.
3. SITE-SPEC.json: exact copy, route keys, section order/ids, links, forms and service values.
4. PAGE-SPECS.md: shared measurements, responsive recipes and native control behavior.
5. ASSET-MANIFEST.json and ASSETS.md: originals, owners, safe crops, alt text and export recipe.
6. MOTION.md: exact geometry, timings, triggers, cleanup and fallback behavior.
7. IMPLEMENTATION.md: component responsibilities, compatibility and protected behavior.
8. SOURCES.md and docs/release/client-information-pack.md when checking a business fact.

Latest user instructions win. Existing submission/data/auth contracts remain authoritative for behavior. SITE-SPEC/PAGE-SPECS supply exact text and measurements where generated raster lettering or proportions are imperfect. Images supply composition and art direction; never embed a full-page screenshot as the page.

Approved exceptions to generic image-to-code asset rules: retain the genuine supplied logo and already-generated photographs; leave six Team portrait/content placeholders as requested; implement the functional motion diagrams and hero contrast tints in the approved specifications. Those diagrams/tints must not become substitutes for photographs, brand marks or custom decorative artwork. Use the installed Phosphor library for ordinary icons.

The bundled critical-overrides reference could not be retrieved at the published resource paths during planning. Read it if available during implementation; do not invent missing requirements or treat it as a reason to repeat design approval.

## File map

| File | Action and responsibility |
| --- | --- |
| app/public-site/content.ts | New server-side typed page/section data from SITE-SPEC.json, service and guide slug lookup. Exact copy, no alternate copy. |
| app/public-site/navigation.ts | New small client-safe nav/footer/facts module from SITE-SPEC; keep full page/legal copy out of the header client bundle. |
| app/public-site/PublicPage.tsx | New server shell: id=public-site, class=public-site, skip link, SiteHeader, main id=public-main, hero, ordered sections/overrides, SiteFooter and one MotionEffects instance. |
| app/public-site/PublicHero.tsx | New photo-light, photo-dark, split-ivory, split-dark and ivory variants; Home-specific responsive composition. |
| app/public-site/Sections.tsx | New exhaustive renderer for every approved layout key. Semantic sections/lists, native FAQ, text-only links; no data-fetching/business logic. |
| app/public-site/PublicPhoto.tsx | New picture/source/img component using manifest/map; dimensions, alt, focal point, owning route, eager hero and lazy lower images. |
| app/public-site/asset-map.ts | New generated URL/dimension/srcset metadata from the dedicated image exporter. |
| app/public-site/PlanningGraphic.tsx | New approved Home/Coverage functional decorative SVG geometry; Safety/guide retain real HTML labels and Phosphor icons. |
| app/public-site/team-content.ts | New six null records, stable ids team-01 through team-06; ready for later real uploads. |
| app/public-site/vacancy-artwork.ts | New empty UUID-to-unique-photo map; no default vacancy photograph. |
| app/public-site.css | New public-only tokens/styles; import after globals.css in app/layout.tsx. |
| scripts/export-public-site-media.mjs | New deterministic, non-destructive exports of approved masters. |
| app/site-components.tsx | Update header/footer and QuoteForm presentation. Preserve existing exported names and overlayForHomeHero compatibility; header imports navigation.ts, not PublicPage/content.ts. |
| app/enquiry-form.tsx | Update markup/style hooks only; preserve the existing state machine and payload. |
| app/careers/[id]/CareerApplicationForm.tsx | Update presentation only; preserve FormData, file limits, storage and request/response behavior. |
| app/motion-effects.tsx | Replace public motion with MOTION.md; accept rootId=public-site, scope all selectors, handle path changes and cleanup. |
| Existing public page files | Migrate static layouts to the exact page keys; keep careers/legal server data logic. |
| app/coverage/page.tsx; app/meet-the-team/page.tsx | Add the approved new pages. |
| app/services/[service]/page.tsx | Add exact six-slug whitelist, awaited params, static params, notFound for unknown slugs. |
| app/resources/[guide]/page.tsx | Add exact two-slug whitelist, awaited params, static params, notFound for unknown slugs. |

Do not edit API routes, authentication, authorization, domain logic, database/schema/migrations, private storage, workers, environment settings or portal pages to achieve visual fidelity. Do not remove global styles still consumed by portals. Keep app/site-image.tsx available for the genuine logo and unrelated consumers.

## Step 1 — Check the workspace and inspect the selected targets

Read git status, current HEAD, package.json and applicable AGENTS.md. Preserve unrelated work; do not reset to the design baseline. Use installed React19, vinext/Vite/Cloudflare, Archivo, Inter Tight, Phosphor and GSAP3.13. Node must be at least22.13. Retain npm run dev/build; do not replace them with next dev/build.

Verify every current asset/screen hash against APPROVAL.md and GENERATED-MEDIA.json. Use pack-local file paths, not expired generated-image sourcePath locations. Inspect Home desktop/mobile, both dropdown states, Team desktop/mobile and Quote desktop/mobile before implementing the shared shell. When reaching a route, open its full selected image and zoom into its hero, each section and footer.

Read existing enquiry/application components, careers branches and all six legal document objects before changing their markup.

Completion: targets are unambiguous, hashes match, protected behavior is understood, and there is no application redesign outside the approved scope.

## Step 2 — Export and place the actual approved assets

Create the dedicated exporter. Read ASSET-MANIFEST.json; keep its PNG originals and public/dynamic-solvents-logo.png unchanged. Do not run scripts/export-media.mjs, which targets a different catalog/video/social kit.

Export each of the20 photo files to public/media/public-2026/:
- Width candidates360,640,960,1600, clamped to native width, deduplicated; no enlargement.
- Auto-orient, preserve natural ratio, no destructive crop.
- WebP quality82 and AVIF quality55/effort4.
- Name files with asset key and actual width. Record actual width/height and srcsets.
- If sharp is missing, add it as a devDependency with a focused lockfile update.

Implement PublicPhoto using AVIF and WebP sources plus a WebP fallback with reserved dimensions. Home portrait sources apply below600px. Use manifest focal points and safe framing; contain/natural-ratio compact frames when a crop would remove a truck, face or genuine DS decal.

Enforce ownerRoute in page data and image lookup. Photos may appear only on their owning route; Home menu states/mobile are the same route. Keep service/resource overview links text/icons, Team without photos, guides/legal/FAQ without photography, and footer without photography. Every visible truck retains its genuine side/cab-door branding; containers remain plain.

Completion: all export files/metadata exist,20 original hashes stay unchanged/distinct, every image resolves, and ownership validation finds no cross-page reuse.

## Step 3 — Implement the static design system and section renderer

Scope all new CSS under .public-site. Content shell maximum1280px; at1440px this gives80px gutters. Use32px gutters from600–1439px and20px below600px. Section vertical padding88/64/48px at desktop>=900/tablet600–899/mobile<600. Compact navigation starts below1100px independently.

Use navy#143650, action blue#2870A3, sky#54ACFF, ivory#F6F5F0, muted#596A78, decorative rule#DCE3E8 and input border#7C8C99. Archivo700/800 headings and Inter Tight400/600/700 body. H1 max64px desktop/40px mobile; Home mobile36px, with sub-Saharan unbroken. H2 42/30px, body16px/1.6, lead18px/1.55. Follow remaining PAGE-SPECS sizes.

Buttons/inputs48px tall,6px radius; touch targets at least44px. Visible3px focus rings with3px offset. Normal page flow, no screenshot-height CSS and no truncated copy.

Implement every layout key present in SITE-SPEC.json; use an exhaustive typed switch instead of silently dropping unknown sections. Implement quiet-contact-band as an ivory text/links section and legal-links as wrapped related-document links, including Privacy when viewing another document. All section ids/order/body arrays/items/links are exact. Add section overrides for real forms/careers/legal data.

Completion: reusable recipes cover all declared layouts; server HTML is visible and semantic without animation.

## Step 4 — Build the transparent navigation and full footer

Desktop header88px, genuine logo120x85 at natural424:299 ratio. Order: Company, Services, Coverage, Resources, Contact, Login, Request a quote. Native details/summary for the three dropdowns; ordinary links, decorative Phosphor caret, aria-controls, mutually exclusive opening. No ARIA menubar roles, hover dependency or focus trap.

Company panel280px/four links. Services720px/two groups of three cargo links, overview and support links. Resources640px/two groups, overview and five links. Center wide panels within shell/viewport gutters; Company under its trigger. Open panels are ivory; header remains transparent.

Compact header72px:80x56 logo, quote CTA and44px native menu summary. Outer details with nested accordions/direct links, scrolling max-height100svh−72px. Below360px visually shorten CTA to Quote while retaining accessible Request a quote. CSS hides the unused nav variant from focus order.

Implement Escape/outside pointer/focus-leave/route-selection closing and cleanup. Escape restores the originating summary focus. Native click/Enter/Space disclosures work without JS.

Readability comes from full-width hero tint: ivory.84 through88px fading by190px for navy links; navy.80 through88px fading by220px for white links. Ivory pages have one continuous ivory hero. Mobile interior titles use ivory/navy with their photo below. Use declared hero themes, never pixel-sampling. No white navbar rectangle at the top. After hydration, fixed header becomes navy glass at scrollY>=48px; no-JS absolute header scrolls naturally.

Build every footer group and all legal/contact links from SITE-SPEC, with mobile wrapping. Add skip link, one h1, ordered headings and scroll-margin112px desktop/96px compact.

Completion: Home closed/open menus and footer match selected images; keyboard/no-JS behavior and worst-case crop contrast pass at360/390/768/1024/1440px before extending shared styles.

## Step 5 — Complete Home, then the service and regional pages

Home sections, in order: capabilities, story, services, coverage, process, people, resources, CTA. Use only home-road-hero/home-road-hero-mobile and home-terminal-story. Desktop hero minimum760px; mobile minimum840px, whole branded truck in lower third, readable text above. At320px/zoom grow naturally or contain/bottom-frame the vehicle.

Next implement About, Services overview, Who we help, Coverage and Safety from their selected pages and full SITE-SPEC section content. Coverage is broad regional planning, not a map of guaranteed routes.

Then implement all six dedicated service pages:
- /services/containerised
- /services/break-bulk
- /services/reefer
- /services/bonded
- /services/import-export
- /services/dangerous-goods

Each has its own approved photo and six sections: understand, requirements, review, steps, resources, CTA. Preserve legacy Services anchors containerised, bulk, reefer, bonded, import-export, dangerous. Unknown service slugs return notFound.

Completion: each route is complete from header to footer, CTA destinations work, photos stay unique and the richer cargo requirements/process content remains present.

## Step 6 — Complete Team, Resources, guides, FAQ and Profile

Meet the Team: exactly six records with name/role/bio/image null. Three-by-two desktop, two columns360–599px, one below360px;3:4 empty frames. Display only approved placeholder wording. No generated faces, inferred staff identities or skeleton shimmer. Later real uploads replace data, not layout.

Resources links to both complete guides, FAQ, profile and legal information. No borrowed thumbnails. Cargo guide renders all five practical steps and its example brief. Quote checklist renders five groups/13 static check items; it is not an additional form.

FAQ contains all11questions/four groups. Initially open the first Services & cargo answer and first Quotes & enquiries answer; other nine closed. Native independent disclosures, no height animation.

Profile keeps confirmed facts/equipment and opens the approved Drive URL with label Open company profile, target=_blank and rel=noreferrer. Do not fabricate a local PDF.

Completion: every Company/Resources menu destination works; Team remains ready for real content and guides include the entire useful copy.

## Step 7 — Restyle Contact and Quote without changing submission behavior

Keep existing EnquiryForm kind=contact/quote and /api/enquiries. Preserve hidden website honeypot, idempotency UUID, validation, fieldErrors, focus-field buttons, aria-invalid/describedby, disabled/busy handling and strict response.ok && result.ok===true. Preserve values on failure; reset only after actual success. Send enquiry / Sending… labels come from the spec.

Contact: ivory hero; methods5/12 and one-column form7/12 desktop. Field order name, email, optional company, enquiryType, message10–4000, required consent. No phone input. Methods lead on mobile; own coast photo appears in its lower section only.

Quote: ivory hero, single-page form8/12 and sidebar4/12,32px gap. Three fieldsets; desktop two-column fields, mobile all one column including dates. Nine required fields, optional deadline/notes, four independent handling checkboxes and required consent. Cargo is a text input. Display Break-bulk & consolidation but submit exact legacy value Bulk load delivery. Country belongs in existing collection/delivery helper text, not a new API field. Sidebar uses only quote-container-detail once and follows form on mobile.

No quote wizard, upload, auto-price, booking success, fake timer or mailto replacement. Error/status regions and all form controls remain outside motion.

Completion: valid/invalid/network-failure/API-error/API-success browser states preserve contract and accessibility; field values survive failure and keyboard error focus works.

## Step 8 — Preserve server Careers, applications, Legal and Login

Keep careers pages force-dynamic and published_career_vacancies queries server-side. Preserve opportunity, empty and unavailable branches and real closing dates. Invalid id formats return notFound; valid-format missing/unpublished ids retain the closed-vacancy message and See current vacancies link, with no application form.

Use actual description and requirements with preserved whitespace. No database responsibilities field or review-only job. vacancy-artwork.ts starts empty: actual vacancies without a uniquely assigned image use an ivory text hero. vacancy-yard is review artwork available for one later approved real UUID; never a shared vacancy default.

CareerApplicationForm retains FormData to /api/careers/applications with vacancyId, name, email, phone, optional coverNote up to4000, PDF cv maximum5MB and consent. Preserve private upload storage and busy/success/error handling. Name/email two columns desktop; stack compact layouts.

Render all six legal documents—privacy, terms, popia, cookies, accessibility, paia—with existing text and draft/review notice verbatim. Add normal TOC/related links; unknown document remains notFound. Entire legal pages stay static.

Keep Login access-gateway body/destination links/auth logic; apply the shared shell and ivory top spacing only.

Completion: real server branches and file constraints remain intact. Test alternate career states with isolated local fixtures/mocks, not live database mutations. Do not publish a placeholder role to obtain a screenshot.

## Step 9 — Add the approved motion after static fidelity

Implement MOTION.md exactly with installed GSAP/ScrollTrigger and the public rootId. Dynamically import, retain active guard for late imports, use gsap.context and matchMedia, and clean up on usePathname changes/unmount. No document-wide selectors touching portals.

SSR/CSS start fully visible in settled states. Enable motion only after setup succeeds, no-preference and saveData=false. Import failure clears animated properties. No public photo parallax, video, canvas, indefinite loops, text splitting or additional motion plugin.

Shared timings: H1 block y16/.60s; intro y8/.45s, delay.12; decoded photo scale1.02/.70s only>=600px; body y16/.48s; row stagger.06 capped.30; arrow3px/.16s; dropdown inner surface y−6/.16s; header tint.18s. Functional links/CTAs/forms/errors/status/footer/legal and vacancy availability stay stable.

Home planning graphic:
- viewBox560x240; nodes72/280/488 at y130, radius7.
- Path A M72 130 C134 174 218 174 280 130; B M280 130 C342 86 426 86 488 130.
- One24x18 packet; initial60,121, middle268,121, final476,121; path progress via getPointAtLength, no MotionPath dependency.
- 4.8s timeline: draw A0–.50 and B.24–.74; node1.20–.52; move A.45–1.85; review hold1.85–2.40; move B2.40–3.80; final emphasis3.80–4.20; hold4.20–4.80, stop.
- Start once at35% visibility. Leaving viewport/hidden tab completes final state and stops; returning does not replay. Deliberate Replay graphic works, with44px reserved row; hidden no-JS/reduced/saveData.
- HTML captions remain visible; graphic never claims live shipment tracking or cargo acceptance.

Coverage has its own straight three-node diagram,2.8s once. Safety four review groups emphasize sequentially over2.4s. Cargo-guide four stable example rows receive rules over1.5s. Follow full geometry/page table in MOTION.md.

Completion: normal/reduced/saveData/no-JS/import-failure/offscreen/hidden-tab/rapid-route-change cases leave readable content and no duplicate timelines or layout shift.

## Step 10 — Update metadata and obsolete presentation checks

Update public titles/descriptions to approved sub-Saharan copy. Preserve portal-specific metadata. Use genuine logo at natural424x299 as shared OpenGraph fallback and Twitter summary image; do not create unapproved social artwork or reuse a page-owned photo across other pages.

Update obsolete design assertions in tests/public-refinements.test.mjs, tests/media-assets.test.mjs and tests/rendered-html.test.mjs to approved copy, new media catalog, native menus, scoped CSS and new metadata. Keep meaningful unsupported-claim, legal-link, genuine-logo, SSR,404, auth, enquiry, upload, domain and access checks. Do not disable tests or rewrite behavior to fit an image.

Completion: no Southern Africa wording remains in public marketing text/metadata, and tests reflect the new design while preserving functional safeguards.

## Step 11 — Run required checks and browser interaction verification

Run from the existing project:

    npm run typecheck
    npm run lint
    npm run test:ui
    npm run test:domain
    node --import tsx --test tests/careers.test.ts tests/bounded-form.test.ts
    npm run test:rendered

test:rendered includes the build; do not duplicate builds without a new reason. Fix failures introduced by the change; rerun affected checks. Add only meaningful coverage for new routes/menu/ownership behavior, not tests mirroring arbitrary markup.

Start the existing npm dev preview. Use Product Design Browser Choice: prefer the in-app Browser with agent.browsers.get("iab") when available. If unavailable, use installed Playwright Chromium and record the fallback. In Codex Desktop return the actual reachable local URL; in ChatGPT Work Mode use the required terminal.local:4173 cloud preview/browser. Keep preview running after handoff.

At360/390/768/1024/1440px check every fixed page and all six legal routes, plus career/login states. At320px no horizontal page overflow; at200% zoom no clipped navigation, content, controls or footer. Header text contrast at least4.5:1, large text3:1 and controls3:1 at worst photo crops. Protect every truck decal/illustrative face.

Test primary CTAs, all menu/footer links, legacy anchors, unknown slugs, keyboard menu open/close/focus return, FAQ states, error-summary focus, values retained after failed submissions and PDF constraints. Use API-shaped local network mocks for UI success/failure without sending real enquiries/applications; retain domain tests for server behavior. Test career branches with isolated fixtures: published role, empty, unavailable, valid missing/closed, invalid id. Do not change live data.

Check console/hydration errors, correct responsive image selection, reserved image dimensions, decoded image behavior, motion cleanup and unchanged portal presentation/access.

Completion: prescribed checks pass and actual browser behavior is verified; build/HTTP/preview health alone is insufficient.

## Step 12 — Complete blocking design QA and hand off the local result

Load Product Design design-qa and its rubric. Save screenshots/evidence under docs/design/public-site-2026-10-01/implementation-review/. Save the current QA report as /workspace/dynamic-solvents-platform/design-qa.md.

Compare all28 desktop visual targets at the logical1440px layout and the three mobile targets at390px, both open-dropdown states, and motion start/review/final frames against their specified states. Source desktop raster widths vary: record their real pixels and normalize to the logical viewport for composition, rather than forcing raster heights or reproducing image lettering errors. Mobile sources are390px. Record CSS viewport, density and normalization.

Put each selected source and rendered screenshot together in a single side-by-side comparison image/input. Include focused comparisons of navigation, hero crop/logo, typography, full section spacing, Team frames, form fields/errors and footer; separate image views or code inspection are not a visual comparison.

Explicitly review typography, spacing/layout rhythm, colors/tokens, asset fidelity and copy/content. Cite paths, viewport/state, full-view and region evidence. Record each P0/P1/P2 issue, fix, recapture and compare again. Keep final result: blocked until there are no actionable P0/P1/P2 findings. P3 polish may be noted without endless looping. If reference/browser capture is unavailable, report blocked; do not call the site done.

Completion requires design-qa.md to say final result: passed, the required checks to pass, every approved destination complete and the local preview running. Present the local preview, concise change/test results and remaining real-content placeholders (six Team profiles and unmapped vacancy artwork). Do not deploy or replace coming-soon.

## Fixed route checklist

| Route or template | Page key / selected desktop image |
| --- | --- |
| / | home / 01-home-desktop.png |
| /about | about / 02-about-desktop.png |
| /services | services / 03-services-desktop.png |
| /industries | industries / 04-industries-desktop.png |
| /coverage | coverage / 05-coverage-desktop.png |
| /safety-compliance | safety / 06-safety-desktop.png |
| /meet-the-team | team / 07-meet-the-team-desktop.png |
| /resources | resources / 08-resources-desktop.png |
| /faqs | faqs / 09-faqs-desktop.png |
| /company-profile | profile / 10-profile-desktop.png |
| /careers | careers / 11-careers-desktop.png |
| /careers/[id] | vacancy / 12-vacancy-desktop.png; real data branches and unique-artwork rules override review-only content |
| /contact | contact / 13-contact-desktop.png |
| /request-a-quote | quote / 14-quote-desktop.png |
| /legal/privacy | legal / 15-legal-desktop.png |
| /services/containerised | containerised / 16-containerised-desktop.png |
| /services/break-bulk | break-bulk / 17-break-bulk-desktop.png |
| /services/reefer | reefer / 18-reefer-desktop.png |
| /services/bonded | bonded / 19-bonded-desktop.png |
| /services/import-export | import-export / 20-import-export-desktop.png |
| /services/dangerous-goods | dangerous-goods / 21-dangerous-goods-desktop.png |
| /resources/cargo-planning-guide | cargo-guide / 22-cargo-guide-desktop.png |
| /resources/quote-checklist | quote-checklist / 23-quote-checklist-desktop.png |
| /legal/terms | legal / 24-legal-terms-desktop.png |
| /legal/popia | legal / 25-legal-popia-desktop.png |
| /legal/cookies | legal / 26-legal-cookies-desktop.png |
| /legal/accessibility | legal / 27-legal-accessibility-desktop.png |
| /legal/paia | legal / 28-legal-paia-desktop.png |
| /login | Existing compatible access gateway, no new body design |

The approved mobile/menu/storyboard filenames are in APPROVAL.md. Carry out these steps in order. Do not stop after a landing page or a partial menu; do not reopen settled design decisions.

