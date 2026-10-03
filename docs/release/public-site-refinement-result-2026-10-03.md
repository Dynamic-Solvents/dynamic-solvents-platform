# Dynamic Solvents refinement execution

Implementation started on 3 October 2026 following the user's “execute plan” instruction.

Baseline: public Sites version 15, source `272a78f9f1ee114257c78508a3f9788b9b5c1ba0`; project `appgprj_6a52571252248191ae1882054fb6d504`. Native source and audience verification matched the saved plan. Version 15 is the rollback reference for this refinement.

The existing incorporation result/validation edits and earlier untracked references are preserved. The older platform checkout is not used as the implementation source.

Product Design image-to-code/design-QA guidance is applied to the selected reference captures and revised specification. Saved context preflight reports no context file. The optional shared critical-overrides and bundled Sites workflow script could not be retrieved; the established native Sites/archive workflow remains available. The user-approved motion specification explicitly supplies the inline truck illustration approach and genuine logo; approved photography is retained.

## Implemented and checked

- Corrected Home node 01's conflicting fill without changing graphic geometry or timing.
- Expanded the shared navy footer into Brand, Services, Who we help, Company, Resources and Contact. All six service links, six industry anchors, quote/Login, complete legal links, hours and the labelled Wellington correspondence address are included. Desktop/tablet/phone/reflow spacing follows the saved specification.
- Replaced the corner loader with a full-screen portalled navy surface during verified public navigation pending after 300ms. A genuine-logo truck orbits the stationary ring/central logo every 3.2 seconds. Actual readiness removes it immediately; preferences, hidden tabs, inert/scroll/focus cleanup and interaction priority are retained.
- Delayed the compact essential-only notice until five seconds after the first readable hydration frame. Existing choice key/version/values, 180-day validity, immediate settings, memory fallback and cross-tab handling are retained. Entry is 320ms and dismissal 160ms, instant for reduced motion.
- Published all six approved substantive legal documents with Chijioke Agina, COO/Information Officer, 7 Rossiter Street, Wellington, Western Cape, South Africa and the approved ten-category retention criteria. Compact Published/update/version metadata replaces obsolete blanket Draft sections; the legal hero also overrides the frozen reference’s historical Draft suffix. No separate PAIA manual, registration certificate, head-of-body authority, inspection arrangement or automatic deletion system is invented.
- Preserved React/vinext/Cloudflare, authentication/MFA, form/legacy service contracts, private PDF handling, coming-soon/domain scope, route-owned photographs and deferred Team/new vacancy behavior.

## Observed functional defect and narrow database repair

Labelled live Contact and Quote submissions returned 201 and saved one enquiry and pending operational notice each. Duplicate retries returned the same IDs; a conflicting Contact retry returned 409; anonymous staff access returned 403.

An actual enquiry RLS failure was reproduced: `permission denied for table enquiry_triage_config`. Its existing policy directly queried a private configuration table as the caller, preventing otherwise-authorised staff reads.

`supabase/migrations/20261003184232_enquiry_cover_read.sql` was applied to the existing backend after isolated PostgreSQL-compatible regression tests and current provider documentation review. Only that cover predicate now uses a private, pinned-search-path security-definer boolean helper. The configuration table remains unreadable to authenticated users; anonymous helper execution is revoked. Existing role, assignment, organisation, cover-window and separate MFA rules remain intact.

Live PostgreSQL authenticated-role checks under the approved existing account's explicit AAL2 claims read both test enquiries; AAL1/non-members read zero. This is a policy check, **not** a signed-in browser/MFA acceptance session. The new regression also checks expiry/future/inactive cover, cross-organisation isolation, assignee scope and anonymous denial.

The exact two labelled test enquiries and their unattempted pending notices were removed after verification. No notification was sent, unrelated queue drained, role added or customer/private-upload record changed. Rate-limit records remain. See `qa-public-site-refinement-2026-10-03/LIVE-INTAKE.json`.

## Validation and presentation

Typecheck passes. Lint: zero errors/eleven existing prototype warnings; focused lint passes. UI: 43/43. Domain: 67/67. Focused careers/bounded-form: 4/4. Rendered tests including a fresh build: 9/9.

Browser results: 232 layout checks across 29 destinations/eight viewports, 28 actual Chrome 200% zoom destinations, 30 navigation/legal cases, 23 consent/loading checks, ten motion cases and four isolated form cases. No recorded findings/page errors. WebKit unavailable; physical Safari is not claimed. Root `design-qa.md` records a fresh pass after combined reference/render comparisons and focused loader/legal review.

Runtime dependency audit: zero vulnerabilities. Full audit: one unpatched build-tool advisory (`GHSA-vfj7-8cjw-p6xm`, eight propagated high entries). `braces` 3.0.3 remains the latest published release; the audit's force fix downgrades the supported runtime incompatibly. Dependencies/CI were not weakened. Fresh audit output is retained.

## Narrow launch gates still open

The deployed shared notification Edge Function matches current source, but secure configuration and automatic end-to-end enquiry delivery are unverified. GitHub's actual Background workers schedule exists; its five latest inspected schedule runs completed **skipped**. Its main source differs from this Sites checkout. No schedule was blindly enabled and no secret exposed. Concrete continuation is in `public-site-enquiry-delivery-activation-2026-10-03.md`.

The user subsequently confirmed that the regulatory information is correct and instructed continuation without a screenshot. Those particulars are accepted as user-confirmed; no certificate number or independent documentary-verification claim has been added. No further regulatory screenshot is required.

Remaining checks: signed-in staff retrieval; owner/absence cover for `info@dynamicsolvents.co.za`; provider/operator/cross-border arrangement evidence; officer-led retention procedures; the build-tool exception. These do not reopen approved design, officer/address facts, retention or legal-copy approval. The official registration account is at https://eservices.inforegulator.org.za/; its confirmation is separate from CIPC registration.

Company-domain/DNS cutover and the portal pilot remain outside this update. Team profiles/new vacancies remain deferred.

## Publication and rollback

Checked preview runs on workspace port 4190. Existing public Sites publication is in progress; native version/source/artifact/terminal deployment and anonymous live verification will be recorded in `qa-public-site-refinement-2026-10-03/PUBLICATION.json` and `LIVE-VERIFICATION.json` only after completion.

Rollback target: version 15 (`appgprj_6a52571252248191ae1882054fb6d504~appgver_8069f7e9b9b081918a9ef200387dd7b2`). Redeploy that exact version with current public audience/runtime environment; inspect terminal status and anonymous behavior. **Keep the independently verified enquiry read-policy repair on UI rollback**: it is compatible with the earlier UI and fixes its read failure. Never roll customer records, authentication or private storage back for a presentation change.
