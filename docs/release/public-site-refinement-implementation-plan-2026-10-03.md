# Implement the Dynamic Solvents public-site refinements

Prepared 3 October 2026, Africa/Johannesburg. Status: implementation handoff; application changes have not started.

## Goal, authority and reference order

Complete the requested 01 marker, richer shared footer, full-screen circular truck loader, delayed compact cookies and finalised legal particulars. Keep the current public-site design, runtime and functional contracts. Finish with a verified preview and an accurately scoped release-readiness report.

The user requested this implementation plan before building. This document does not itself authorise starting the build or changing company-domain DNS. Earlier approval of public content, legal incorporation and the Sites update remains recorded; do not ask for those approvals again. Execute when the user instructs implementation, observing any publication scope supplied with that instruction.

Read in order:

1. This execution plan.
2. `docs/release/public-site-footer-loader-cookie-refinement-plan-2026-10-03.md`: authoritative measurements, routes, motion, wording and approved retention schedule.
3. `docs/release/public-site-refinement-review-2026-10-03/EVIDENCE.json` and its four screenshots, plus the user's supplied footer/graphic/loading screenshots.
4. `docs/release/public-site-incorporation-result-2026-10-03.md`, `qa-public-site-2026-10-03/FINAL-VALIDATION.json` and `LIVE-VERIFICATION.json`: evidence of the published baseline, including its remaining functional checks. These are historical results, not proof that this refinement passes.
5. Existing approved design/research packs for unchanged composition, genuine assets and official legal sources. New written specifications and latest confirmed facts take precedence over older draft labels, footer screenshots and corner-loader rules.

Use Product Design image-to-code/audit for reference comparison and QA. Do not repeat ideation, generate replacement photographs or reopen already-approved design choices. Do not add a CMS, general animation framework or consent platform.

## Confirmed launch position

Native Sites reads during this planning turn confirm:

- The site is **already active and public** at https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site/.
- Latest saved version: **15**. Source: `272a78f9f1ee114257c78508a3f9788b9b5c1ba0`.
- Sites project: `appgprj_6a52571252248191ae1882054fb6d504`.
- Saved version: `appgprj_6a52571252248191ae1882054fb6d504~appgver_8069f7e9b9b081918a9ef200387dd7b2`.
- Baseline successful deployment: `appgdep_6ac130f47db4819194132758728cc581`.
- No custom domain is attached. Updating Sites and replacing a separately hosted coming-soon page/company-domain website are separate operations.

Confirmed user inputs: Chijioke Agina is COO and Information Officer; public legal/PAIA correspondence address is 7 Rossiter Street, Wellington, Western Cape, South Africa; selection of retention periods/criteria was explicitly delegated and approved. Company number, existing public contact details, regional/service content, branded photographs, essential-only cookies and deferred Team/new vacancies are already settled.

No further design or retention approval is needed to implement these refinements. Officer registration proof, operational ownership and enabled-flow verification remain separate from those approvals. Do not keep requesting the address, officer identity, policy approval, test email or retention choice.

## Phase 1 — Freeze and verify the starting point

1. Work in `/workspace/dynamic-solvents-sites-release`. Read applicable `AGENTS.md` files if present. Inventory tracked/untracked changes and preserve unrelated work. The older platform checkout and recovery snapshot remain intact.
2. Verify `HEAD`, `.openai/hosting.json`, current saved/deployed version and public audience. If the deployed source changed, compare and reconcile it before editing; never overwrite newer work with this plan's recorded baseline.
3. Confirm the actual shared files and their consumers: `PublicFooter`, `PublicPage`/`PublicFrame`, `PublicNavigationPending`, `PublicLink`, `CookiePreferences`, legal data/renderer and scoped stylesheet. Retain existing React/vinext/Cloudflare dependencies.
4. Inspect the genuine logo and review evidence at matching viewports. Reproduce the computed index-0 fill issue. Inspect existing first/final graphic behavior and actual Link pending reports before changing lifecycle code.
5. Record baseline source/version and rollback reference in a new refinement execution register. Keep all tokens, secrets and private documents out of evidence output.

Done when: the implementer knows exactly which source is being changed, which existing behavior owns navigation/consent, and which unrelated files must be preserved.

## Phase 2 — Implement static data, marker and footer

1. Extend `app/public-site/navigation.json` with the confirmed correspondence address and officer facts where used. Keep the existing general public mailbox; label officer correspondence as “For the attention of the Information Officer.” Do not create or publicise an unconfigured mailbox.
2. Reconcile the conflicting graphic-node CSS so the three Home dots have the same sky fill on navy. Keep existing circle geometry and motion. Check Coverage separately rather than globally forcing a low-contrast colour onto every illustration.
3. Replace the footer's current sparse grouping with the exact six columns and destinations in the specification: Brand, Services, Who we help, Company, Resources, Contact. Add the genuine logo/tagline, full six-service links, real industry categories, contact/address/hours, quote/Login and compact complete legal/copyright strip.
4. Add the six explicit industry card anchors via an optional `itemIds` argument in `Sections.tsx`'s `RichGroups`, only for `/industries` / `needs`. Preserve existing section/service anchors. Use stable supplied IDs, not text-generated slugs or new pages.
5. Apply the specified six-/three-/two-/one-column breakpoints, padding, link targets, wrapping, divider and typography in scoped footer CSS. All public pages and public frames use the same server-rendered component.
6. Preserve Team filtering, current profile-request access, real Careers queries and genuine empty/closed states. Do not restore unavailable News/Case studies destinations from the old footer.
7. Verify static phone/tablet/desktop and 200% zoom before proceeding. Footer links must be complete in server HTML and remain usable without animation.

Done when: marker 01 is visible; the footer is richer and compact across public templates; all destinations and industry anchors resolve.

## Phase 3 — Implement the circular full-screen loading surface

1. Preserve `useLinkStatus` and existing pending-token ownership. Remove the compact/full selection and eight-second corner-card downgrade from `PublicNavigationPending.tsx`.
2. Render one full-viewport navy portal outside transformed ancestors. Its live status must sit outside the inert underlying public content. Preserve safe areas, focus/scroll cleanup and existing menu/settings/form-feedback priority.
3. Build the specified original inline SVG truck on a circular road, using the genuine logo both centrally and as a truck decal. The ring/central logo are stationary; only the truck orbit wrapper rotates clockwise at 3.2 seconds per lap.
4. Keep the 300ms real-pending threshold and 160ms surface entrance. Actual readiness/cancellation/errors/back/unmount remove it immediately, including mid-lap. No animation completion or manufactured intro delays navigation.
5. Keep the full-screen surface at all widths and throughout genuine long pending states. Do not put it into form submissions, uploads or private portals.
6. Respect live reduced-motion/save-data changes and hidden tabs. Fallback is the same static artwork/status. No JavaScript means normal native navigation, not an orphan overlay.
7. Exercise real delayed public requests in isolated fixtures: ready before threshold, long pending, mid-lap completion, repeated/overlapping clicks, obsolete-token reports, Back and error/cancel. Measure full viewport coverage and verify inert/scroll/focus cleanup.

Done when: the truck visibly orbits during genuine pending work on mobile and desktop, fast navigation does not flash a loader, and no ready page waits for branding.

## Phase 4 — Implement delayed compact cookie presentation

1. Preserve existing storage keys, notice version, choice values, 180-day validity and storage-denied memory fallback.
2. Record one client-only document-lifetime `firstReadableAt` after the first readable public hydration frame and set `deadline = firstReadableAt + 5,000ms`. Schedule the notice for the remaining time until that deadline; remounts/internal navigation reuse it. Do not initialise this state in shared server execution or add another five seconds to an already calculated deadline.
3. Read saved choice immediately. Valid records skip automatic notice. Menu/loading/settings/meaningful form feedback defer appearance; manual preferences remain available immediately.
4. Use the specification's concise essential-only heading/body, 16px padding, maximum 360px panel, equal 44px buttons and inline settings/policy links. At 390px aim for 190–220px natural height, with readable growth/scrolling at narrow or zoomed views.
5. Implement explicit opacity/10px translate entry over 320ms and dismissal over 160ms, with instant reduced-motion states. Preserve modal Escape/focus return, no-JavaScript links and cross-tab choice handling.
6. Use deterministic browser timers or bounded waits to check before/after five seconds, route remounts, valid/expired records, obstruction clearance, manual settings before the deadline and blocked storage. Clean up timers/listeners without erasing the document deadline or a saved choice.

Done when: fresh visitors receive a small smooth notice only after five seconds; existing choices/settings retain their exact essential-only semantics.

## Phase 5 — Finalise public legal copy using confirmed facts

1. Update all six records in `legal-copy.json` and their renderer with the current officer/address and approved schedule from the refinement specification. Keep complete structured paragraphs/lists/links in server HTML; do not replace substantive documents with summaries.
2. Replace broad draft/interim badges and obsolete “awaiting approval/facts” copy with compact document/version/update metadata. Actual publication date is the update date. Preserve stable reading and section anchors.
3. Include consistent contact, access/correction/complaint paths, statutory/hold exceptions, provider/foreign-processing facts and accurate cookie/secure-storage disclosures. Retention is approved policy; do not claim automatic backend disposal exists or modify immutable records to implement it in this UI pass.
4. Check the existing official PAIA sources/current forms and nine-section manual/access content. Use “PAIA manual” only when the company document is complete; otherwise use precise access-to-records wording. Do not fabricate a PDF, completed regulator registration, head-of-body authority, compliance certification or inspection arrangements.
5. Officer identity/designation and correspondence address are confirmed by the user. Regulator registration proof was not located in accessible GitHub/Drive; Codex Library was not searchable. If an exact document reference becomes available, inspect it read-only and retain only a redacted verification reference.
6. Update footer/Resources labels and descriptions consistently. Keep remaining evidence gaps in a private release register and only document-specific public limitations where needed, rather than stamping every approved policy Draft.
7. Recheck policy links, official references, legal reading reflow and eight-row cookie inventory. Keep the factual provider inventory consistent with the actual enabled services and accepted terms; document any agreement/transfer evidence still needing the officer's review.

Done when: six substantive legal pages publish the confirmed facts and approved retention criteria, with honest document status and no obsolete blanket draft language.

## Phase 6 — Close public production-flow checks

This is a release-verification track, not an instruction to launch the separate operations/driver/client portal pilot. Scope it to functionality actually enabled for public visitors and staff handling their submissions.

1. Verify the existing Contact and Quote form endpoints/payloads, honeypot, idempotency, validation/error focus, strict success and organisation configuration. Keep legacy service values.
2. Follow labelled synthetic submissions through the actual intended Site API, database/outbox, configured notification worker, provider receipt and authorised staff read. Verify wrong-role/anonymous access denial, duplicate/conflicting retries, delivery failure/recovery and private-file access where recruitment is genuinely enabled.
3. Previous records prove rolled-back database intake and independent provider delivery, not this complete journey. `gerrardlewu@gmail.com` is the already-approved test inbox and has an existing Auth account; that does not establish staff permissions or a signed-in session. Use approved existing accounts and secure sign-in/secret tools. Do not add roles or send passwords/OTP secrets through chat. User assistance may be needed to complete the existing sign-in during this check.
4. Inspect `supabase/functions/process-notifications/index.js` and `_shared/notification-worker.ts` against their actual deployed versions/configuration. Verify invocation authentication, sender/provider configuration and a functioning scheduler/health record before asserting automatic enquiry delivery.
5. The existing `.github/workflows/background-workers.yml` and `scripts/run-worker-cycle.mjs` process document queues; they are not evidence that the separate enquiry email Edge Function is scheduled. Inspect actual external schedules before adding another runner. Absence from one inspected system is not proof that all schedulers are absent.
6. Use isolated recipient-safe fixtures or staging for delayed/failing delivery. The shared worker also processes career, operations, invitation and reminder queues; do not drain unrelated real production queues to test one synthetic enquiry. Keep the normal operational `info@dynamicsolvents.co.za` recipient intact; independent Gmail receipts alone do not prove that mailbox is staffed.
7. Fix observed defects within previously approved contracts. If a missing worker schedule/configuration needs a concrete change, prepare and validate it first, reuse the existing host and secure secret flow, and state the exact change. Do not introduce a new paid provider or an unrelated automation service.
8. Check the actual designated recipient/owner and monitoring route. Retention/operator/transfer choices must be reflected in workable officer-led procedures, not only text. Preserve private PDFs and the 5MB restriction; leave withheld Team/new vacancies withheld.
9. Rerun runtime/full dependency audits. The latest recorded full audit has one build-tool advisory, `GHSA-vfj7-8cjw-p6xm`, with eight propagated high entries; runtime audit was clear. Attempt compatible supported fixes and rerun affected checks. Do not force an incompatible downgrade or weaken CI. If no supported fix exists, report the concrete remaining exception and its release scope accurately.

Done when: enabled public submission handling has evidence end to end and the remaining operational/security exceptions are explicit. Do not report “production ready” merely because static pages render or test emails were delivered separately.

## Phase 7 — Tests, responsive review and Product Design QA

Update only obsolete presentation assertions in `tests/public-refinements.test.mjs`, `tests/rendered-html.test.mjs` and the focused consent/loading/browser scripts. Keep meaningful auth/enquiry/media/upload/domain/SSR assertions intact.

Run:

```sh
npm run typecheck
npm run lint
npm run test:ui
npm run test:domain
node --import tsx --test tests/careers.test.ts tests/bounded-form.test.ts
npm run test:rendered
```

The rendered check includes the build. Broaden testing only for actual shared/worker changes, failures or unresolved concerns.

- Inspect 320, 360, 390, 768, 1024 and 1440px widths, 844 × 390 landscape and actual browser 200% zoom. Verify footer/anchor presence on every public destination; compare the changed visual components at matching states.
- Verify Home first/mid/final nodes, one-shot final state, no replay controls, viewport-sized openings and content-sized later sections.
- Verify full-screen loader coverage, several genuine orbit phases, release before animation completion, long-pending behavior, rapid navigation/back, interaction priority and focus/scroll cleanup.
- Verify cookie delay, compact height, smooth entry, saved choices, manual settings, obstruction handling and safe-area/reflow behavior.
- Verify stable legal text, all six substantive documents, factual consistency, genuine links, contrast and keyboard order.
- Check reduced motion, save-data, no JavaScript, optional animation failure and browser errors. Preserve portals/authentication/private files.
- Inspect Chrome/Chromium and available WebKit/Safari coverage; record real coverage rather than calling an emulated Chromium device a physical iPhone check.
- Save fresh matching captures and a new refinement result file. Fix every Product Design P0/P1/P2 issue before updating project-root `design-qa.md` to the new `final result: passed`. Keep previous release evidence intact.

Done when: checks actually pass on the revised implementation, captures match the new written refinement and no meaningful functional contract was weakened.

## Phase 8 — Reviewable preview and Sites release

1. Keep the checked preview process running. Open a browser-reachable address and verify it from the viewing environment; do not give a Windows browser an inaccessible workspace loopback/IP. Use the existing approved preview/tunnel mechanism when needed and confirm the page responds/renders before presenting it.
2. Report the exact changed components, checks, remaining officer evidence/operational gaps and withheld Team content. Keep local review and publication status distinct.
3. When publishing within the user's authorised Sites scope, reuse `.openai/hosting.json` and `scripts/package-sites-release.mjs`. Preserve existing public access, runtime secrets/organisation configuration and database/storage behavior. Push the exact checked source; build/package that source without private documents, credentials or local `.wrangler` preview state.
4. Save and deploy the exact native version. Reconcile any accepted publish-on-push window before attempting duplicate publication. Inspect terminal deployment status, anonymous live pages/assets/forms/changed states and record source/version/artifact/rollback.
5. Retain version 15 as this refinement's rollback source; do not roll database records back for a public presentation change. Rollback requires native redeployment/status verification, preserving working runtime organisation settings.
6. Company-domain cutover is conditional on separate explicit scope and DNS authority, as described below. Do not remove or overwrite a separately hosted coming-soon site as a side effect of a Sites update.

## Inputs and gates before declaring the full launch ready

| Item | Current position | Needed from whom / effect |
| --- | --- | --- |
| Design/content approval, address, officer identity/role, retention, essential-only choice | Confirmed | No new input needed; implement now when instructed. |
| Officer designation/registration documentary evidence | User confirmed officer; regulator completion evidence not found in accessible sources | User may supply an exact Codex Library reference, GitHub path or accessible existing document link. Verify rather than repeat policy approval. Missing registration proof does not block the frontend build or require blanket Draft labels; it does prevent claiming registration is verified/final legal readiness. |
| Monitored operational mailbox and absence cover | Default recipient is `info@dynamicsolvents.co.za`; Chijioke is the Information Officer; customer-enquiry mailbox coverage is not confirmed | Confirm who reads/responds to this mailbox and who covers absences. This can stay an internal assignment and does not require publishing Team profiles. |
| Authenticated staff acceptance | Approved Gmail account exists; signed-in authorised retrieval is still unproven | Technical check using the existing approved account. User may need to complete secure sign-in. Do not ask for credentials in chat or grant new permissions automatically. |
| Worker scheduling/delivery, retries, monitored queue and dependency exception | Verification/engineering work outstanding in the release record | Implementer closes the real checks and observed defects; these are not missing design decisions. Prepare concrete configuration changes before any additional scope request. |
| Provider/operator/cross-border arrangements and retention operations | Known providers/regions exist; complete agreement/owner evidence remains a check | Implementer prepares the factual inventory; Information Officer confirms actual company arrangements. No assumption of completed agreements or automatic deletion. |
| Company-domain / coming-soon replacement | Current Site is public; no custom domain is attached | Only if this is the requested launch target: identify the exact hostname/canonical preference, DNS administrator/secure access and instruction to switch. Obtain provider-returned DNS/TLS requirements during that phase. Preserve email MX/SPF/DKIM/DMARC and the verified notification domain. Update canonical URLs, sitemap/robots, Auth redirects/allowed origins and portal links; verify HTTPS, redirects, forms and rollback before cutover. |
| Company Profile direct PDF download | Approved document exists, currently private; working public email-request path is retained | Optional. Current request path can launch. Direct download needs an approved public-copy/access decision; do not broaden private Drive sharing automatically. |
| Team/photos, new vacancies, testimonials, analytics and portal pilot | Deferred or omitted | Not blockers for this public-site refinement. Keep them withheld; do not request them again for this release. |

The next implementation does not need additional design facts. Full launch readiness requires actual enabled-flow verification and the narrow business/legal/ownership evidence above. Distinguish a successful public Sites update from a completed company-domain cutover or an operational portal pilot.

## Safe continuation

Resume by reading this file and the linked refinement specification, checking the live/source baseline and continuing the first unfinished phase. Record completed phases and evidence in a new execution result rather than rewriting frozen approvals or claiming historic checks as new ones. No application, configuration, data, source push, domain or deployment was changed while preparing this handoff.
