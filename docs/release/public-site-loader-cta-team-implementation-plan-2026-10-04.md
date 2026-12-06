# Dynamic Solvents: smaller loader, clearer Home action and withheld Team

Prepared 4 October 2026, Africa/Johannesburg. Status: plan prepared; implementation and publication have not started.

## Requested result

Keep the existing full-screen navy loading surface and circular truck animation, remove its visible wording, and make the truck, genuine DS logo and circle substantially smaller. Make Home's “Explore services” action easy to read over the photograph on phones and larger screens. Withhold the Team page, navigation and people teasers until a further instruction, retaining their source files and designs.

This plan supersedes only the loader artwork dimensions/caption, Home secondary-button presentation and Team publication rules in previous plans. All other approved refinements remain the baseline.

## Verified baseline

- Checkout: `/workspace/dynamic-solvents-sites-release`.
- Existing public Site: https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site/.
- Project: `appgprj_6a52571252248191ae1882054fb6d504`; currently published version 17.
- Matching source: `feee918c16087dfecbab8efdfbddf47bc92d181a`.
- Browser captures and measured values: `qa-public-site-loader-cta-team-plan-2026-10-04/BASELINE.json`, `home-current-390.png`, `home-current-1440.png`, `loader-current-390.png`, and `loader-current-1440.png`.
- Live Home's secondary action has a transparent background and `#2870A3` lettering/border at both captured widths. At 390px it sits over a varied sunset photograph; use these live observations rather than assuming an earlier generic CSS rule is the final appearance.
- The loader has visible “Loading page” wording; its SVG is approximately 249.6px square at 390 × 844 and 320px square at 1440 × 900.
- `/meet-the-team` already returns 404 and Team links are already filtered. Home still renders `#people` (“People who take care of the details.”); About still renders `#people` (“People behind the plan.”). Both teasers must be withheld.

## 1. Reconcile before editing

Read this plan, the current release result and the baseline captures. Confirm the deployed version and source again at implementation time; version 17 is the inspected baseline, not permission to overwrite a newer edit. Preserve existing dirty release evidence and historical design folders. Follow applicable Sites source preparation instructions and retain the existing React/vinext/Cloudflare runtime.

Keep the genuine logo, route-owned photographs and DS truck decals, full-height openings, content-sized following sections, public access, legal copy, footer, cookie timing, forms, authentication, private uploads and Careers behavior. No database migration, secret change, dependency installation or company-domain cutover is needed for these presentation changes.

## 2. Make the loading artwork small and wordless

Files: `app/public-site/PublicNavigationPending.tsx` and `app/public-site.css`.

1. Remove the visible `<p>Loading page</p>` and its caption margin/style. The complete artwork should now be centred on its own, without the old caption's reserved space.
2. Retain one concise screen-reader-only “Loading” status inside the existing polite live region. Use a dedicated `.ps-loader-status` visually hidden rule that works on the body portal; the existing `.public-site .ps-visually-hidden` rule cannot reach this portal. The SVG remains decorative and hidden from assistive technology.
3. Keep the navy overlay covering the entire visible viewport. Reduce the SVG canvas to **128px square below 600px width** and **160px square at 600px and above**. Use width/height fallback units and a viewport-height bound for exceptionally short windows: phone width `min(128px, 40vw, 44vh)` followed by the `44dvh` equivalent; larger-screen width `min(160px, 32vw, 44vh)` followed by its `44dvh` equivalent. Preserve square proportions and safe-area padding.
4. Scale the existing 360 × 360 SVG as one unit so the truck, circle, centre logo and decal all shrink proportionally. The normal 128px/160px canvases yield approximately 101px/126px road diameters, 56px/70px centre-logo widths, and 16px/20px truck lengths. Inspect clarity at the actual rendered size. Do not introduce a second illustration, new logo, enclosing card or visible message.
5. Retain the clockwise 3.2-second continuous truck orbit; the road and centre logo stay stationary. Keep the existing 160ms surface entrance, actual pending-token ownership and 300ms threshold. Completion/cancellation releases the surface immediately, including mid-lap.
6. Preserve body-portal positioning, keyboard/focus and scroll restoration, inert cleanup, hidden-tab pause, reduced-motion/save-data static states, and menu/cookie-settings/form-feedback priority. Ready pages must never wait for an animation; the loader does not become a forced introduction or a form/private-portal overlay.

Done when: every loading surface is full-screen, its complete artwork is visibly much smaller and centred, and no visible loading caption remains.

## 3. Give Home's “Explore services” a solid readable surface

Primary file: `app/public-site.css`. Keep the existing label, arrow, `/services` destination and `PublicHero.tsx` semantic link.

1. Add a narrowly scoped rule for Home's opening secondary action, for example `.public-site[data-page="home"] #public-opening .ps-hero-actions .ps-button-quiet`. It must win against the final deployed stylesheet at every breakpoint. Inspect computed styles, not only source order.
2. Use **opaque ivory `#F6F5F0`**, **navy `#143650`** for label/arrow, and a **2px navy border**. Retain the 4px corner radius and the current spacing and alignment. No translucency, blend effect or dependence on the underlying photograph for text contrast.
3. Use 16px, weight 700 lettering and a minimum 48px button height. Retain full-width stacked actions below 600px and the existing desktop row/wrapping behavior. Do not disturb the primary “Request a quote” action or photo composition.
4. Hover on devices that support hover: a slightly darker opaque ivory fill; keep navy text and border. Keyboard focus must be clearly visible against both the button and image. Preserve the restrained arrow feedback and reduced-motion behavior; do not animate button opacity after the opening reveal has settled.
5. Check default, hover, keyboard focus and active states. Label contrast must remain at least 4.5:1, with an identifiable boundary and a touch target of at least 48px height.

Done when: the label and arrow are immediately legible over every Home crop, including 320px reflow and landscape.

## 4. Withhold Team completely without deleting its sources

Files: `app/public-site/team-content.ts`, `app/public-site/content.ts`, with checks of `navigation.ts`, `app/meet-the-team/page.tsx`, `app/sitemap.ts` and `app/robots.ts`.

1. Add a clearly named explicit Team release flag, initially **false**. Compute `teamIsPublished` from that flag **and** the existing complete-profile requirements. Filling profiles later must not automatically publish Team; a future instruction must explicitly enable release.
2. Filter **Home / `people`** and **About / `people`** from runtime page sections while Team is withheld. Filter at the shared data/composition layer before rendering; do not hide them with CSS. Remove their actual markup and padding without adding a replacement section or spacer. The surrounding sections join using the approved content-sized spacing.
3. Retain the existing Team filters for desktop/mobile Company menus, footer, hero/section actions and sitemap. Audit all public destinations for profile links and people teasers. Existing business references to staff, drivers or the Information Officer are not Team promotions and remain accurate public content.
4. Keep direct `/meet-the-team` requests as the normal branded 404, with no Team hero, profile content or Team-specific search preview. Keep the current robots exclusion and omit the route from sitemap/navigation.
5. Preserve `team-content.ts`, its six null records, the route/component, raw approved copy, navigation source entries, photographs/placeholders and design references in source control. No file deletion or new Team content is required. Historical reference JSON can retain Team; it must not produce a public section while the flag is false.

Done when: no visitor can reach a Team page or see a Team/people teaser, and a deliberate later release can restore the retained implementation.

## 5. Verify the targeted change and existing behavior

Use existing test infrastructure and isolated browser fixtures; do not submit enquiries or drain production notification queues for this UI change.

- Run `npm run typecheck`, `npm run lint`, `npm run test:ui`, `npm run test:domain`, and `npm run test:rendered` (which includes the build). Preserve meaningful form, auth, upload, legal and domain checks.
- Extend the existing deferred-Team rendered check to cover Home and About: no actual `section#people`, no Team links, direct Team route 404 and sitemap omission. Check that adjacent approved content remains present. Verify that even complete synthetic profiles cannot bypass the explicit false release flag. Do not change frozen reference assertions merely to remove their historical Team data.
- Review Home at 320, 360, 390, 768, 1024 and 1440px, phone landscape and actual 200% browser zoom. Confirm CTA computed colors, text contrast, bounds, focus visibility, arrow, wrapping, image crop and lack of overflow. Capture before/after at matching 390 × 844 and 1440 × 900.
- Reuse real delayed-request fixtures for the loader on phone, tablet and desktop. Measure 128px/160px artwork and full viewport coverage; inspect quarter-lap positions, centred wordless composition, one orbit and mid-lap readiness. Check fast navigation, cancellation/Back, overlapping requests, reduced motion, save data, hidden tab and cleanup. Do not fabricate pending status.
- Smoke-check all public destinations and shared navigation/footer. Verify Team is absent after direct loading, client navigation, refresh and mobile-menu use; Contact/Quote errors and cookies remain stable. Confirm no new console errors or failed assets.
- Reuse Product Design QA for the edited surfaces: inspect matching baseline/rendered pairs for the loader, Home action and surrounding Home/About section joins. Fix material discrepancies and record the result in root `design-qa.md` only after inspection. Save evidence under `docs/release/qa-public-site-loader-cta-team-2026-10-04/`.

## 6. Publish the verified update to the same Site

After the user instructs implementation, finish the code and checks, then use the existing Sites workflow to prepare/push the exact source, package the matching Worker/client output, save the version and deploy to the same project. Preserve its public audience, runtime values and service bindings. Use secret-safe credential handling and retain unrelated files/changes.

Record the actual source commit, saved version, artifact receipt, deployment ID and native succeeded result; do not assume the next version number. The rollback target for this scoped release is the current verified **version 17** (`appgprj_6a52571252248191ae1882054fb6d504~appgver_3c2b34081ba4819182092f112a0ba688`), subject to rechecking for a newer baseline. A UI rollback must retain the already applied enquiry-read database repair.

Confirm the live Home default/focus states, wordless small loader through an isolated genuine-pending browser fixture, Home/About teaser absence, Team 404 and sitemap omission. Save the publication result, open the existing Site for review and return its stable public URL. Company-domain and operational delivery work remain their existing separate tracks.

## Completion criteria

- Full-screen loader, centred 128px phone / 160px larger-screen artwork, genuine DS mark, circular truck motion, no visible caption and an accessible hidden status.
- Readable opaque Home “Explore services” button on every required viewport and interaction state.
- Team disabled by explicit release policy; Home/About people teasers removed from rendered content; no public Team destinations, while sources remain intact.
- Appropriate checks and visual QA passed, same public Site updated successfully, review link presented.

At plan creation, only this document and read-only baseline capture/evidence files were added. No application edits, source pushes or deployments were performed.
