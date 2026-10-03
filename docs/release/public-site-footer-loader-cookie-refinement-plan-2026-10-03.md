# Dynamic Solvents: footer, loading, cookies and legal refinement

Date: 3 October 2026. Status: reviewable plan; implementation has not started.

## Authority and baseline

Implement only after the user instructs the build. This planning turn changes documentation and saves read-only review evidence. It does not change application code, database records, private files, the running build or the published site.

- Authoritative checkout: `/workspace/dynamic-solvents-sites-release`.
- Published source baseline: `272a78f9f1ee114257c78508a3f9788b9b5c1ba0`.
- Existing public site: https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site/.
- Sites project: `appgprj_6a52571252248191ae1882054fb6d504`; deployed public version 15.
- Deployment: `appgdep_6ac130f47db4819194132758728cc581`.
- The older `/workspace/dynamic-solvents-platform` checkout and recovery snapshot contain earlier work. Preserve them; do not overwrite the release checkout with those versions.
- Preserve the Regional Chapters direction, transparent navigation, opening viewport sizing, content-sized following sections, photographs and ownership, genuine logo, one-shot section graphics, coming-soon routes, forms, authentication, portals, database and private storage contracts.
- Team remains withheld from public navigation. Six empty profiles stay preserved. No new vacancies.
- Preserve unrelated tracked and untracked changes, including prior release evidence. Do not reset, force-push, clean the worktree or treat old QA results as results of this refinement.

The user's latest facts supersede older notes restricting street-address publication or identifying the officer's job title differently. Historical approval packs remain historical; the implementation uses the current facts below.

| Fact | Approved value / rule |
| --- | --- |
| Company | Dynamic Solvents (Pty) Ltd |
| Company registration | 2021/480980/07; distinguish this from Information Officer registration |
| Information Officer | Chijioke Agina |
| Officer's company role | Chief Operating Officer (COO) |
| Public legal / PAIA correspondence address | 7 Rossiter Street, Wellington, Western Cape, South Africa |
| Officer contact | Use the existing public `info@dynamicsolvents.co.za` mailbox, marked “For the attention of the Information Officer”; telephone 021 873 9008. Do not invent a new mailbox. |
| Region | South Africa and sub-Saharan Africa, subject to cargo, route and operational review |
| Retention choices | The user explicitly delegated selection and approved the choices we make. The concrete schedule below is recorded under that authority. |

Do not reinterpret the correspondence address as a verified registered office, depot or cargo collection facility. Do not substitute the administrator's test inbox or personal Gmail address into public legal contacts.

## Evidence and bounded Product Design review

The user's three screenshots define the requested corrections. Current live-site captures and computed styles are saved in `docs/release/public-site-refinement-review-2026-10-03/` with `EVIDENCE.json`. Read them before editing.

1. **Planning marker:** index 0 exists at radius 6 but has fill `rgb(20, 54, 80)` and no stroke on an identically coloured section. Indexes 1 and 2 have `rgb(84, 172, 255)` fill. The defect is conflicting CSS specificity, not a missing SVG circle.
2. **Footer:** the current shared footer has fewer information groups and 48px link rows, with Resources and Contact forced to separate full-width mobile rows. The previous public version supplied six richer columns and a compact copyright/legal strip. Recover its useful density and information, keeping the current navy theme.
3. **Loading:** the source deliberately selects the compact corner presentation whenever the previous page remains readable. Its full presentation later downgrades to a corner card. This explains the user's screenshot; it is not a mobile-only render failure.
4. **Cookies:** the automatic notice becomes ready on the first readable animation frame. At 390 × 844 its measured size is 366 × 435.94px, which occupies too much of the screen.
5. **Legal status:** the prior approved incorporation plan explicitly retained draft/interim labels while the address, officer particulars and retention arrangements were missing. Approval was recorded; these labels describe the earlier missing facts. The latest instruction resolves the address, officer identity/role and authority for retention choices.

Product Design audit guidance was read. Read-only captures used installed Chromium because an in-app browser controller was not exposed. The mobile footer element capture extends beyond the visible viewport and includes the sticky header; use it for footer content/spacing, not as proof of a sticky-header defect. The audit skill's shared critical-overrides resource was unavailable. These are evidence limitations, not an application defect or a reason to repeat design approval.

## 1. Restore the 01 marker

- Correct the competing `.ps-section-dark .ps-graphic-node` fill rule in `app/public-site.css` so **all three Home stage nodes** use the same sky fill and no stroke in the approved navy illustration.
- Remove or reconcile obsolete node-specific rules instead of appending another layer of overrides. Scope the correction to the planning figures; inspect Coverage's light/navy uses as well.
- Retain the existing three circles, their positions, radius, path, parcel and captions in `PlanningGraphic.tsx`. Do not add a duplicate circle or extra numbered decoration.
- Keep the 35% drawing visibility trigger, Home's 4.8-second one-shot sequence and final state. Scroll away/back, resize and client navigation back must not reset a completed figure. Refresh can reset eligibility.
- Verify 01, 02 and 03 during first entry, mid-sequence and the final state, including reduced motion, save-data and disabled JavaScript.

## 2. Rebuild the shared footer's information and spacing

Use a single server-rendered `PublicFooter` on every public template and every existing `PublicFrame` use. Retain navy `#143650`, ivory `#F6F5F0`, sky accents, the current fonts and genuine logo. No footer minimum height, blank spacer, illustration or replay control.

### Content and destinations

Desktop columns, in DOM/reading order: **Brand, Services, Who we help, Company, Resources, Contact**.

| Group | Visible content and destination |
| --- | --- |
| Brand | Genuine logo linking home; existing regional freight summary; “Freight planning with care.” |
| Services | Containerised deliveries → `/services/containerised`; Break-bulk & consolidation → `/services/break-bulk`; Reefer containers → `/services/reefer`; Bonded & non-bonded cargo → `/services/bonded`; Import & export coordination → `/services/import-export`; Dangerous goods → `/services/dangerous-goods` |
| Who we help | Importers & exporters → `/industries#importers-exporters`; Manufacturing & industrial supply → `/industries#manufacturing`; Retail & distribution → `/industries#retail-distribution`; Construction & project teams → `/industries#construction-projects`; Temperature-sensitive supply → `/industries#temperature-sensitive`; Regulated cargo enquiries → `/industries#regulated-cargo` |
| Company | About → `/about`; Coverage → `/coverage`; Safety & compliance → `/safety-compliance`; Careers → `/careers`; Contact → `/contact` |
| Resources | Cargo planning guide → `/resources/cargo-planning-guide`; Quote checklist → `/resources/quote-checklist`; FAQs → `/faqs`; Company profile → `/company-profile`; PAIA access to records → `/legal/paia` |
| Contact | Telephone, email and WhatsApp with their existing working destinations; approved operating hours; the labelled legal/PAIA correspondence address; Request a quote → `/request-a-quote`; Login → `/login` |

Add the six explicit industry IDs to the **existing six rendered cards** in `/industries` section `needs`. Use a small optional `itemIds` input on `RichGroups`, supplied only for this page/section. Preserve `#needs` and every existing section/service anchor. Do not create six new industry routes, duplicate content or generate IDs from changing copy. Apply a suitable header scroll margin to the anchors.

Keep the approved six legal destinations and Cookie settings in the bottom strip. Use descriptive labels: Privacy policy, Terms & conditions, POPIA privacy notice, Cookie policy, Accessibility, PAIA, Cookie settings. The PAIA resource label becomes “PAIA manual” only if the implemented document passes the manual completeness check in step 5; otherwise use the honest access-to-records label without a broad draft badge.

Copyright: `© [current year] Dynamic Solvents (Pty) Ltd. · Company Reg. No. 2021/480980/07`. Retain the existing year behavior if already controlled by the approved content; do not introduce inconsistent years.

Do not restore unfinished Insights, News, Case studies or Team links from the older footer. Company profile links use the working profile page/request path, not a private or invented PDF download.

### Responsive layout specification

- **1280px and wider:** six columns, `1.25fr 1fr 1fr .85fr 1fr 1.45fr`, 24px column gaps, existing `.ps-shell` width/gutters. Top padding 48px, main-to-divider spacing 32px, bottom padding 24px. Let longer labels wrap naturally.
- **768–1279px:** brand spans the top row; remaining groups use three equal columns. Contact spans two columns in the final row beside Resources. Gaps 28px vertically / 24px horizontally.
- **320–767px:** brand full width; Services + Who we help share the first two-column row; Company + Resources share the next; Contact full width. Row gap 24px, column gap 20px (16px at 320–359px). Top padding 32px; main-to-divider 24px; bottom padding 24px. Resources no longer takes an unnecessary full-width row.
- **Below 320 CSS pixels**, including high zoom: one column. Maintain readable type and natural height; never clip or reduce text to fit.
- Brand logo: 112px wide desktop, 96px phone, genuine intrinsic proportions. Brand summary: 14px / 22px, maximum 34ch desktop; no forced line breaks.
- Group headings: 12px / 18px, 700 weight, uppercase with `.08em` tracking, 12px gap before links. Link text: 14px / 21–22px.
- Desktop link rows: minimum 32px; mobile rows: minimum 40px. Longer labels grow. Quote/action buttons: at least 44px. Retain clear keyboard focus and adequate spacing between adjacent targets.
- Contact uses small existing Phosphor icons with text labels; icons are decorative. Email and address wrap without horizontal overflow. Distinguish correspondence address from coverage information.
- Bottom strip: 1px ivory/20% divider, 16px top padding. Copyright and wrapped legal links share a row where their actual widths fit; they stack when needed. Legal links have 32px desktop / 40px mobile target rows with 12–16px horizontal gaps.
- Keep restrained footer entry motion using existing hooks and fallbacks. No repeated animation or hidden links if enhancement fails.

## 3. Replace the corner loader with a full-screen circular truck

### Presentation

- All eligible **verified pending public navigation** uses one opaque full-viewport navy surface. Remove the compact branch, compact CSS and the eight-second downgrade. Desktop, tablet and phone receive the same composition.
- Use a fixed, prefixed surface portalled to `document.body`, outside animated ancestors. Keep styling independent of the `.public-site` ancestor, with proper viewport/safe-area sizing. Do not move or transform the application's DOM to create the loader.
- Central genuine DS logo inside a fine sky circular road. One original top-down truck illustration travels clockwise on the road. White trailer, navy cabin details, sky highlights, visible wheels, genuine DS logo on the trailer. Use inline SVG and the existing logo image; no video, generated substitute logo, new animation library or 3D engine.
- Ring size: `min(320px, 64vw, 62dvh)` with a `vh` fallback. Approximately 250px at 390px phone width and 320px on desktop. Keep the viewBox square, a generous outer inset for the truck and a constant circular radius. Centre the truck on the road and orient the cabin along the clockwise tangent.
- Central logo width: approximately 44% of the ring. Truck silhouette about 44 × 22 units in a 360 × 360 viewBox. Inspect at actual display size so it reads as a truck rather than a parcel. Genuine branding must remain crisp.
- “Loading page” below the ring: 16px / 24px, ivory, 20px gap. Centre the entire ring/label group, including short landscape and zoomed viewports. No frame, corner card, progress percentage or extra marketing text.

### Motion and lifecycle

- Retain the **300ms threshold** and existing pending-token ownership from `useLinkStatus`. Click intent, pointer hover, a same-page anchor or an already-ready route never starts the loader.
- Once visible, the truck makes continuous clockwise laps, **3.2 seconds per revolution, linear**, until actual pending navigation finishes. Animate one truck-only orbit wrapper around the fixed centre; the road and central DS logo remain stationary siblings. Orient the cabin along the clockwise tangent inside that wrapper; do not add a separate competing rotation.
- Surface entry: restrained opacity over 160ms, with no movement of the underlying page. **Readiness releases immediately:** do not wait for entry, a lap or an exit animation to finish, even if completion arrives mid-lap.
- Cancel, commit, rejected navigation, an error boundary, browser Back, unmount and obsolete tokens release the surface and clean up. Older pending reports must not dismiss a newer navigation. Retain rapid-navigation guards.
- Retain the current priority rules for deliberately open menus/settings and visible form/application feedback. A pending surface never conceals a functional error or success message. These suppressed states must still release normally.
- Surface prevents interaction with the hidden old page. Make the underlying public content inert only while the surface is visible; keep the live status outside the inert subtree. Preserve focus and scroll position on cancellation and let successful route focus behavior operate normally. Do not trap focus in a loader with no controls.
- Reduced motion/save-data: the same centred full-screen layout with a stationary truck and readable status. Hidden tabs pause the decorative orbit; preference changes are respected live. Import/CSS animation failure leaves a static loading status. JavaScript-disabled navigation uses native document loading and never hides the page behind an orphan surface.
- Keep this public-only; do not add it to form submissions, uploads, account mutations or private portals. Any `/login` GET inclusion must apply only to the public sign-in page, not authentication requests.
- No compulsory branded introduction on a ready page or a manufactured delay on refresh. Initial document loading remains browser-native unless real application pending work is demonstrably available to the owner.

## 4. Delay and compact the essential-only cookie notice

### Timing and state

- Read the existing choice immediately. A valid choice suppresses the automatic notice.
- Set a document-scoped deadline **5,000ms after the first readable, hydrated public page**. Reuse that deadline across client route remounts; do not restart a fresh five seconds on every internal link. A full document refresh creates a new deadline.
- The automatic notice must not be visible before that deadline. If loading, navigation, preferences or meaningful form feedback is active at the deadline, show it only when that obstruction clears. Keep the current coordination attributes and avoid a loader/notice overlap.
- Manual Cookie settings opens immediately, even during the five-second period. Preserve native no-JavaScript settings links, Escape, focus return, cross-tab updates, blocked-storage memory fallback and cleanup.
- Preserve `ds.cookie-choice.v1`, the current notice version, `acknowledged` and `optional-declined` values, and the 180-day validity. A layout/wording clarification is not new tracking consent. Do not reset all visitors' choices for this change.

### Layout and appearance

- Ivory panel with navy text, subtle border/shadow, restrained existing corner radius. Desktop bottom-right, maximum width 360px, 16px outside gutter plus safe-area inset. Phone: 12px side/bottom safe gutters, at most 360px wide.
- Padding 16px; heading **“Essential cookies only”**, 18px / 23px. Body 14px / 20px:
  `Accept acknowledges this notice. Decline refuses optional cookies. Neither choice enables tracking.`
- Two equally prominent, equal-width Accept / Decline buttons, minimum 44px height, 8px gap, 12px gap above. Preserve accessible contrast with the existing approved action/navy colours.
- Below them, compact inline **Cookie settings · Cookie policy** links with sufficient targets. Keep the detailed explanation inside settings and the policy, instead of repeating it in the automatic card.
- At 390 × 844, aim for roughly **190–220px natural card height**, materially smaller than the measured 435.94px. At 320px, landscape and 200% zoom allow natural growth/scrolling; do not impose a hard maximum that clips text or controls.
- Explicit entry state: opacity 0, translateY 10px → opacity 1, translateY 0, **320ms**, `cubic-bezier(.22,1,.36,1)`. Choice dismissal 160ms. Do not rely solely on `@starting-style`, so the entrance remains smooth in supported Safari versions.
- No autofocus or background dimming for the automatic notice. The settings dialog remains an accessible modal. Reduced motion uses immediate settled states.
- Essential-only behavior remains unchanged: no analytics, advertising, consent manager dependency or new trackers. Both choices retain necessary requested functionality.

## 5. Incorporate confirmed facts and remove obsolete draft language

### Registration evidence checked

- The accessible GitHub default-branch recursive tree contains 435 entries, is not truncated, and has no officer designation/registration certificate. The checked source includes `docs/release/client-information-pack.md`, which previously described registration completion as unconfirmed. That note is historical, not evidence of current completion.
- Connected Drive searches for Dynamic Solvents, Chijioke, Information Officer, POPIA, designation and registration found the known company profile, escalation workbook and operational report, but no matching regulator certificate. The ambiguously named `man - Dynamic Solvents.pdf` was verified as a Transnet container report, not a PAIA manual or officer certificate. Unrelated results were not opened.
- No Codex Library search tool is exposed in this session. Do not claim it was searched or that the user's uploaded document does not exist.
- Therefore **officer identity/designation is user-confirmed; regulator registration completion is not yet evidenced**. Do not confuse CIPC company registration with Information Regulator registration. Do not publish a invented certificate number/date or mark the company “fully POPIA compliant.”
- If an actual uploaded certificate becomes available during implementation, inspect it read-only, verify company/person/current status, and record a redacted evidence reference. Keep signatures, IDs, access codes and raw private certificates out of public pages and source control.
- The registration evidence check is separate from the user's already-recorded approval of the policy content. It does not justify keeping every public policy stamped Draft.

### Public legal changes

- Review all six `legal-copy.json` records and the legal renderer. Remove obsolete **Draft notice**, **Interim guidance**, “this draft”, “awaiting approval” and broad “facts remain under confirmation” statements where the latest facts now resolve them. Do not perform a blind search/replace that creates false claims.
- Retain document routes and useful section anchors. Use normal document titles, version, and actual publication/update date in a compact metadata row. Remove the large generic draft-review block when it adds no unresolved, document-specific information. No legal reading motion.
- Privacy and POPIA: name Chijioke Agina, COO and Information Officer; publish the confirmed correspondence address and existing contact route; add the retention schedule; preserve actual purposes, recipients, rights, complaint channels and verified foreign-processing facts.
- Terms: use the approved legal company/address/contact details and South African governing law. Preserve enquiry/cargo acceptance limitations and statutory consumer/data rights. Do not promise carriage terms, liability cover, certificates or dispute arrangements not actually supplied by the company.
- Cookies: publish the essential-only policy with the complete current eight-row storage inventory and hosting `__cf_bm` disclosure. Preserve 180-day choice validity and the verified 30-minute inactivity period for the hosting security cookie. Explain secure-feature retention truthfully; policy approval does not prove every provider's exact runtime expiry.
- Accessibility: publish the statement and contact path; describe WCAG 2.2 AA as the target and verified measures as measures. Do not claim independent certification or perfect accessibility. This limitation is not a draft status.
- PAIA: fill the current nine sections with actual company/contact facts, known record categories, automatically available public information, request procedure, fees/decision/extension/remedy links, processing purposes/recipients/transfers/security, and availability/update information. Preserve working prescribed official forms.
- Check PAIA section 51/manual completeness against the existing official research. Only label a company-specific document **PAIA manual** when the implemented content genuinely constitutes that document. Do not call a regulator's generic guide the company's manual, invent an approved PDF, treat the COO title as proof of being the head of the body, or promise unverified office inspection arrangements. A complete HTML manual can be published without inventing a PDF. If specific evidence remains unavailable, use **PAIA access to records** and a precise limitation in that section/private release register rather than a generic Draft badge across the site.
- Update corresponding Resources navigation descriptions so they do not still describe resolved company details as interim. Keep any genuinely unresolved provider/registration evidence accurately recorded separately.

### Approved retention schedule

These are company policy decisions approved through the user's delegation, not a claim that automatic deletion jobs already exist. Apply them in public Privacy/POPIA/PAIA copy as policy periods/criteria and record the officer as owner. Implementation of a backend purge or a change to immutable audit/outbox contracts requires a separate technical change; it is outside this public UI refinement.

| Record class | Period / starting point | Disposal and exceptions |
| --- | --- | --- |
| Contact enquiries and quotes that do not become a transport engagement | 12 months after closure or the last substantive correspondence, whichever is later | Remove unnecessary personal details; routine delivery retries do not restart the clock. A related complaint or legal hold suspends disposal. |
| Completed transport instructions, contracts, relevant handover/proof and commercial records | 7 years after completion/closure; accounting records for the current financial year and previous 7 completed financial years | Keep the minimum evidence needed for the contract/statutory record. Apply any longer statutory period, late tax filing, claim or investigation hold. Do not apply seven years indiscriminately to irrelevant attachments or duplicate personal information. |
| Unsuccessful applications and private CVs | 6 months after the final recruitment decision or vacancy closure, whichever is later | No automatic talent pool or reuse for unrelated roles. Access/complaint/dispute needs can justify a documented hold. |
| Successful applicants / employment records | Necessary records transfer to the employment file; retain during employment and for the applicable statutory period afterwards, with 7 years as the company default for core statutory/payroll records | Remove unnecessary application duplicates and sensitive extras when their purpose ends. Statutory payroll/accounting retention takes precedence; do not keep every HR attachment under a blanket rule. |
| Account profile/contact data | Active account, then 90 days after closure/offboarding | Revoke access under existing workflows; retain only required contract/audit information under its own category. This plan does not change account deletion or session APIs. |
| Routine company-controlled access/security logs | 90 days from creation | Longer preservation only for a documented security/abuse investigation or required audit record. Provider log retention is governed by the verified service configuration. |
| Material incident, privacy/access-request and essential accountability records | 2 years after resolution | Retain longer only where an outstanding complaint, regulator request, claim or applicable law requires it. Keep minimal evidence, not unnecessary full document copies. |
| Notification message content and routine delivery diagnostics | 90 days after terminal delivery/failure resolution | Preserve minimum idempotency keys, linked-record identifiers, status and necessary audit timestamps for the parent record's lifetime. Never delete ledger data in a way that causes duplicate delivery. Provider retention must be verified separately. |
| Temporary scanner copies; rejected/orphaned private uploads | Temporary copies: remove after processing completes. Rejected/orphaned uploads: review for removal within 7 days after the rejection/issue resolves | Do not delete evidence under an incident hold or a legitimate pending review. Do not change the private PDF quarantine/scanner contracts in this UI pass. |
| Backups and offline proof | Backups follow the provider's actual configured rotation and restore requirements. Offline proof remains until successful sync/export or an authorised safe disposal decision; review unsynchronised work after 7 days | Do not invent a 30-day backup guarantee or delete unsent driver work to satisfy a date. Reapply authorised deletions after restoration and keep backup access restricted. Exact provider limits belong in verified operational records. |
| Cookie notice choice and requested device preferences | Notice choice validity: 180 days. Other essential preferences/session/offline storage: the accurate feature-specific criteria in the cookie inventory | Browser clearing and verified sign-out/task/cache lifecycle apply. Preserve unsent work. Hosting security cookie: 30 minutes of continuous inactivity. |

Officer-led retention review: quarterly, with a record of the category, reason for any extension, responsible owner and next review date. A valid legal/request/investigation hold overrides ordinary disposal; release the hold when it ends. Delete, securely destroy or irreversibly de-identify records when lawful purpose ends. Public copy should state the approved policy and request path, not falsely advertise automatic purging or completed compliance certification.

Research support (not a promise of a legal audit): POPIA/PAIA sources already saved in `docs/design/public-site-2026-10-02/research/legal/`; [SARS record keeping](https://www.sars.gov.za/client-segments/record-keeping/) fetched in full; [Companies Act section 24](https://lawlibrary.org.za/akn/za/act/2008/71/eng@2026-05-22#chp_2__part_C__sec_24) retrieved as a targeted quotation. Section 24 requires seven-year periods for relevant company records and the current plus seven completed financial years for accounting records. The latter page was too long for a full-page extraction; only the relevant returned section is evidence. Keep statutory/hold exceptions rather than mechanically copying a search snippet's shorter period.

## 6. File map and implementation order

| File | Scope |
| --- | --- |
| `app/public-site.css` | Reconcile marker fills; scoped footer layout/targets; replace compact loader rules with full-screen/orbit rules; compact cookie card and explicit entry/exit states |
| `app/public-site/PublicFooter.tsx` | Six content groups, genuine logo/tagline, contact/address/action content, complete legal strip |
| `app/public-site/navigation.json`, `navigation.ts` | Exact footer data/confirmed public facts; remove resolved interim descriptions; retain Team filtering and primary navigation destinations |
| `app/public-site/Sections.tsx` | Small optional industry card anchor mapping only; retain exhaustive renderer and existing content |
| `app/public-site/PublicNavigationPending.tsx` | One full-screen surface, inline branded truck, body portal, real-pending lifecycle, interaction/focus/scroll cleanup and motion preferences |
| `app/public-site/PublicLink.tsx` | Preserve actual pending reporting; change only if needed for lifecycle cleanup or the public sign-in GET allowlist |
| `app/public-site/CookiePreferences.tsx` | Five-second document deadline, concise notice, explicit entrance, existing decisions/settings/coordination |
| `app/public-site/legal-copy.json`, `legal-content.ts` | Confirmed officer/address, approved retention periods, truthful legal status and inventory details |
| `app/legal/[document]/page.tsx` | Compact published-document metadata instead of a large obsolete draft block, stable legal reading |
| `tests/public-refinements.test.mjs`, `tests/rendered-html.test.mjs` | Update affected presentation/navigation/status assertions while retaining meaningful contracts and full server-rendered legal copy checks |
| Existing release QA scripts / new focused refinement script | Verify five-second consent, full-screen real pending/orbit lifecycle, computed marker fill, footer destinations/spacing and legal facts |
| New refinement evidence directory and `design-qa.md` | Capture changed views/states and record the results after implementation; do not overwrite the old release's passed evidence |

Sequence after build instruction:

1. Read this plan, verify HEAD and published source, inspect the evidence and all relevant shared components. Preserve unrelated work and inspect any newly available registration proof.
2. Implement the marker correction and server-rendered footer/data/industry anchors. Verify static phone/tablet/desktop layouts before changing animation.
3. Replace only the loading surface and its obsolete presentation branches. Keep actual Link pending ownership, public scope, feedback priorities and cleanup.
4. Implement the compact five-second cookie notice, retaining persisted decisions and settings behavior.
5. Update the six legal documents, navigation descriptions and compact document metadata using the confirmed facts and approved retention choices. Save a separate private verification note for unsupported registration/provider assertions.
6. Update obsolete presentation assertions and the targeted browser checks; preserve business contract tests. Run checks below and correct actual defects.
7. Capture matching reference/rendered footer, graphic, cookies and loading states. Inspect mobile and desktop together, fix every Product Design P0/P1/P2 discrepancy, and only then record a new QA pass.
8. Keep a verified browser-reachable local preview running and present it for review. Publishing this new refinement requires the user's build/publication instruction; planning itself does not modify the live site.

Do not add dependencies or migrations, re-export approved photography, rebuild all page designs, run synthetic production submissions, send emails, change legal provider settings or implement destructive retention jobs as part of this refinement.

## 7. Verification and release acceptance

Run after implementation:

```sh
npm run typecheck
npm run lint
npm run test:ui
npm run test:domain
node --import tsx --test tests/careers.test.ts tests/bounded-form.test.ts
npm run test:rendered
```

The rendered check includes the build. Reuse the existing QA scripts from `docs/release/qa-public-site-2026-10-03/` after updating the scoped obsolete expectations, or put revised scripts/results in a new refinement directory. Do not declare existing compact/one-shot-loader assertions to be this design's pass.

Specific acceptance:

- **Footer:** all existing public destinations, legal routes, Login's public frame, not-found and careers alternate public states use the same complete footer. Verify real links and six industry targets in server-rendered HTML. No unfinished Team/news/case-study destinations. Existing phone/email/WhatsApp behavior remains correct.
- **Responsive:** 320, 360, 390, 768, 1024 and 1440px widths; 844 × 390 landscape; actual browser 200% zoom. No overflow, clipped/widowed contact information, artificial section height or spacer. Check phone Safari viewport/safe-area behavior where available; otherwise record that browser coverage precisely.
- **Markers:** all three nodes compute to the intended sky fill on navy and remain visible during the entry/final states. Coverage stays readable. No second copy of the 01 node.
- **Loading:** gate real public RSC requests in isolated browser fixtures. Old content may remain readable, but after 300ms the surface covers the whole viewport on phone and desktop. Measure its rectangle. After more than eight seconds it is still full-screen. Sample multiple orbit phases while genuinely pending; ready/error/cancel/back removes it immediately, including mid-lap. Fast requests produce no loader flash. Intent alone, hash links and form submissions do not manufacture a loader.
- **Loading interaction:** no click-through or focus on concealed content, no leaked inert/scroll state, stale token or orphan portal. Menu/settings/form feedback retain priority. Preference changes and hidden tabs behave correctly. Public content and private portal regression checks remain valid.
- **Cookie time:** fresh visitor has no automatic notice at four seconds and sees the settled compact notice after the five-second deadline, subject to obstructions. Client navigation does not restart the deadline. Reload with a valid choice shows no notice; expired choice uses the normal delay. Manual settings remains immediate. Inspect entry/exit timing and 320px/zoom behavior; no fixed-height clipping.
- **Cookie behavior:** Accept/Decline persist the existing correct values; neither enables optional cookies. Settings Escape/focus return, cross-tab changes, denied storage and no-JavaScript fallback pass. Loader, menu and meaningful form feedback never overlap the notice improperly.
- **Legal:** all six routes retain complete readable server HTML, current dates/versions, official working links and appropriate document titles. Confirmed name, role, address and retention criteria appear consistently. No obsolete generic draft stamp or invented certificate/download/head-of-body/compliance assertion. Remaining evidence gaps are stated precisely in the release register.
- **Motion fallback:** reduced motion, save-data, disabled JavaScript and failed optional animation import yield usable settled content. Section graphics retain one-shot behavior and never acquire visitor-facing replay controls.
- **Business preservation:** meaningful enquiry/auth/upload/domain/SSR tests remain intact; no endpoint, payload, legacy service value, published vacancy behavior, private 5MB PDF handling, access control or storage contract changes.
- **Visual QA:** compare retained composition references with rendered changed components at matching viewports/states, using this written refinement as the new footer/loader/cookie/status authority. Save fresh captures. Record `final result: passed` in project-root `design-qa.md` only after the new checks and P0/P1/P2 fixes are complete; do not claim a plan is an implementation QA pass.

If the user later instructs publication, reuse `.openai/hosting.json` and the established `scripts/package-sites-release.mjs` workflow. Preserve public access and existing runtime secrets/organization configuration. Exclude local preview state, save/deploy the exact checked source, verify the new deployment and its live changed states, and record the new version plus rollback reference to version 15. Company-domain changes remain separate.

## Review outcome

This plan specifies the requested five corrections and incorporates the latest legal facts and approved retention authority. Application and Sites implementation remain pending the user's instruction. Registration proof was not located in the accessible sources; Codex Library access was not available, and no absence or completed registration claim is made.
