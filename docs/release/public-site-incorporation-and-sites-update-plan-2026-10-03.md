# Dynamic Solvents — incorporation and Sites update plan

Prepared 3 October 2026, Africa/Johannesburg. Planning only: no application changes, source pushes, database changes, access changes or deployment have been performed for this request.

## Authority and intended result

The user approved items 1 (legal), 2 (public content), 4 (production checks) and 5 (release review) from the preceding review list, instructed incorporation and an update to Sites, and explicitly requested a plan before implementation. Item 3 (Team and Careers content decisions) is deferred. This plan is the next implementation handoff; it records the publishing authorization already given rather than asking for it again.

Update the existing Dynamic Solvents Site with the approved Regional Chapters website, reviewed expanded legal content and verified enabled public flows. Preserve the existing Site identity and public audience. Updating the company domain/DNS or replacing a separately hosted coming-soon site is outside this Sites update.

## Verified baseline and publishing target

- Working project: `/workspace/dynamic-solvents-platform`.
- Current local HEAD: `5661d61`; the approved public implementation and its exported media are substantial uncommitted/untracked work. Preserve it and unrelated work; never reset or clean the checkout.
- Existing manifest: `.openai/hosting.json`; project ID `appgprj_6a52571252248191ae1882054fb6d504`.
- Native Sites lookup confirms owner access, an active Site and **public** access. Do not use private deployment or change the audience.
- Current successful deployed version: **12**.
- Version ID: `appgprj_6a52571252248191ae1882054fb6d504~appgver_c3e6d1f130b88191bc9c85451823e68b`.
- Source commit: `bc15fd59b7fe2bb6df3f629754805ae0b5ef27a9`.
- Successful deployment ID: `appgdep_6ab8c530cadc81919a6653f5d5452b0d`.
- Verified URL: `https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site`.
- Native custom-domain list is empty. Do not infer the company domain is attached or amend its DNS.
- The deployed source commit is not available as a local Git tree. The old local checkout is not proof of current deployed source; open the authoritative Site source before integrating changes.
- Runtime revision 2 lists the public Site/Supabase configuration, a service-role secret and an enquiry hash secret. Secret values are redacted in native results; null values are not evidence that these secrets are missing.
- No email/scanner worker values appear in that Site inventory. A background-worker GitHub workflow exists locally; inspect its actual configuration and runs before concluding a worker is absent or operating.

Re-read native Site/version/runtime state at implementation start. Preserve any intervening changes and use the then-current successful version as the rollback baseline.

## Evidence to read before changes

1. `docs/design/public-site-2026-10-02/PLAN-REVISION.md`, `IMPLEMENTATION-PLAN.md`, implementation handoff and `qa/FINAL-VALIDATION.json`.
2. Original approved pack in `docs/design/public-site-2026-10-01`, including `APPROVAL.md`, `REVIEW.md`, site/page/asset specifications and contracts.
3. Revised spacing, navigation, motion, consent/loading and accessibility specifications from the 2 October pack.
4. `docs/design/public-site-2026-10-02/LEGAL-PROPOSALS.json` and `research/LEGAL-RESEARCH.md`.
5. `docs/release/client-information-pack.md`, current launch review register, backlog and existing release/environment records.
6. Current Product Design QA requirements and Sites building/hosting workflow.

The revised written rules win over superseded screenshots. Keep the selected direction, genuine logo, unique route-owned photographs, DS decals, opening-only viewport sizing, content-sized sections, restrained one-shot graphics, progressive navigation and truthful pending loading. Do not repeat ideation or request another image approval.

## 1. Prepare a safe authoritative source baseline

1. Inventory tracked/untracked local changes and save a local recovery snapshot outside public assets and the deployment archive. Record approved design/media hashes; keep originals untouched.
2. Use native `get_site` and the Sites source workflow to open authoritative source in an isolated checkout without overwriting this dirty project. Obtain repository credentials only when implementation starts; keep them in memory/stdin.
3. Compare live source with the approved local implementation and integrate the intended public-site diff. Preserve intervening portal, authentication, API, worker, migration and storage changes. Do not copy the entire older checkout over live source.
4. Confirm the existing React/vinext/Cloudflare runtime, package manager, lockfile, Worker entrypoint, manifest and deployment artifact layout. Select the supported execution profile from the actual environment and read its setup/preview reference; no framework conversion.
5. Reconcile only database changes necessary for the enabled public flows. Do not apply every pending operational migration to publish a public layout.

Acceptance: preserved recovery snapshot, cleanly reconciled release checkout and a recorded source/version/migration baseline, with no user work lost.

## 2. Incorporate approved public content and media

1. Carry over Home, About, service overview and all six service destinations; Who We Help, Coverage, Safety, Resources, both guides, all eleven FAQs, Company Profile, Contact, Quote and legal reading layouts.
2. Check wording against the confirmed company profile and regional brief. Broad South Africa/sub-Saharan Africa coverage is subject to cargo, route and operational review. Do not add unsupported insurance, certification, client, fleet or guaranteed-acceptance claims.
3. Keep genuine branding and existing responsive AVIF/WebP exports with their strict route ownership. Do not substitute generic imagery or repeat photographs across pages.
4. Explain illustrative photography where needed without turning the site into an implementation guide. Never identify generated people/vehicles as verified company records.
5. Verify public profile access, contact links, hours, service anchors and navigation/footer destinations.

Primary files: `app/public-site/copy.json`, `content.ts`, `navigation.ts`, the public route files and existing media/asset-map files. Avoid editing frozen reference packs as a shortcut.

Acceptance: all included destinations display complete approved information and working links; photographs, layout and motion retain the approved behavior.

## 3. Implement the six expanded legal destinations

The source proposal contains 45 sections: Privacy 11, POPIA 5, Website Terms 10, Cookies 6, Accessibility 4 and PAIA 9. Use their researched structure and verified information, updated for the completed implementation. Section counts are a completeness aid, not an instruction to publish unresolved template claims.

1. Extract document content from `app/legal/[document]/page.tsx` into a small typed module such as `app/public-site/legal-content.ts`. Store document title, summary, status, verified version/date, stable section IDs and structured copy. Do not introduce a CMS or general legal-document framework.
2. Reuse existing `CopyNodes`/`InlineCopy` rendering for paragraphs, lists and links; add a narrow accessible table renderer only for the actual cookie/storage inventory. Do not use unsafe HTML or introduce an unnecessary Markdown dependency.
3. Render the complete text in server HTML with keyboard-reachable contents anchors, cross-policy links, readable measure and content-driven spacing. Keep legal reading stable and outside reveal animation. Recheck 320px reflow and actual zoom after the longer copy is applied.
4. Fill already-confirmed legal name, registration `2021/480980/07`, general contact, hours, public location and approved service wording. Private roster/banking details stay private.
5. Privacy/POPIA: disclose the actual collection sources, purposes, applicable grounds, recipients, foreign processing, safeguards, retention/holds and rights routes. Include recruitment/private services only with accurate conditional descriptions of enabled activity.
6. Terms: separate website use/enquiry acknowledgment from written quote/cargo acceptance and reviewed transport agreements. Preserve mandatory rights; do not invent cargo liability caps, insurance promises or arbitration arrangements.
7. Cookies: update old future-tense research to the implemented essential-only notice, `ds.cookie-choice.v1`, 180-day choice validity, guarded storage and fallback behavior. Both choices preserve essential features; neither enables future optional tracking. Confirm authentication/driver storage behavior through the actual enabled journeys instead of treating library defaults as a cookie scan.
8. Accessibility: state WCAG 2.2 AA as the target, use the actual documented assessment scope/date/method and verified limitations, and provide existing assistance channels. Do not claim independent certification or invent response deadlines.
9. PAIA: incorporate useful records-access guidance and official current forms/remedies. Publish an actual company-specific manual and download only when the required facts and genuine approved document exist. Never fabricate a PDF, inspection address or officer registration.
10. Verify official source links and current prescribed forms during integration. Remove internal review instructions and bracket placeholders from public copy; record unresolved facts in the private release register. Affected documents must retain an accurate draft/interim status until their missing facts are resolved.
11. Record approval and versions accurately. User approval authorizes incorporation; it does not establish unsupplied company facts or completed registration. Remove old blanket implementation-approval gates where superseded, retaining factual unresolved notices only where needed.

Outstanding company inputs, requested during planning: approved public legal/PAIA address; Information Officer name/contact and designation/registration status; approved retention schedule or precise criteria. Provider regions, processing arrangements and actual request ownership also need verification through available records and responsible owners.

If those inputs remain unavailable, continue all independent work and incorporate confirmed material. Keep affected legal documents accurately labelled draft/interim in this incremental Sites update; do not describe the release as fully legally finalised. Final manual/policy claims remain dependent on the missing facts.

Acceptance: six substantive, accessible legal destinations with real links and truthful status; no invented facts, unrendered Markdown, template brackets or unsupported compliance claims.

## 4. Defer Team and new Careers content

1. Preserve the approved Team design and six null records for later completion. Recommended launch treatment: withhold the unfinished Team route from public navigation and sitemap, and do not serve the six empty frames as a finished public team page. Retain its design/source for local review and future activation; use a simple route/data condition rather than a new feature-flag system.
2. Preserve existing server-rendered Careers queries and real empty/unavailable/closed states. Do not create people, portraits or vacancies and never publish the review sample vacancy.
3. Preserve any genuinely existing published vacancy and its authorised handling. Relevant application/access regression checks still apply; newly enabling recruitment or adding content is deferred.

Primary files: `team-content.ts`, `navigation.ts`, `PublicHeader.tsx`, `PublicFooter.tsx`, `app/meet-the-team/page.tsx` and sitemap. Do not change the frozen approved Team specification or delete its design assets. Resolve public-route handling consistently before updating rendering tests.

Acceptance: the public update contains no invented team/vacancy content; approved unfinished work remains recoverable.

## 5. Verify and complete enabled public flows

1. Inspect the target runtime, applied database migrations/policies, authorised staff enquiry retrieval and actual notification worker host/configuration/runs. Use supported access and redact secrets in evidence.
2. In an isolated staging environment, test a synthetic Contact and Quote end to end: submission, durable record, correct authorised inbox access and real delivery to an approved test recipient. User authorisation covers production-readiness work; never send test messages to uninvolved people or copy production records to staging.
3. Preserve `/api/enquiries`, form payloads and legacy submitted service values, validation, honeypot, limits, idempotency/fingerprints, strict success handling and accessible errors. Verify failed delivery, retry/recovery and queue visibility.
4. Align checkbox text and policy wording with the confirmed processing basis. If adequate notice/consent evidence requires persistence changes, implement a narrowly scoped, separately tested additive migration/API change. Preserve old client compatibility and retry behavior; never claim a checkbox is durably recorded if it is not.
5. Verify production sender/domain and actual monitored recipient. Keep notification contents minimal and protected record retrieval role-restricted. Do not treat a queued notification as delivered email.
6. Regression-check enabled login/recovery/roles, private routes, session revocation and relevant MFA using authorised synthetic accounts. Preserve private storage and staff/client/driver boundaries.
7. If existing applications are enabled, verify private PDF handling, 5 MB limits, quarantine/scanning, authorised reviewer access and actual acknowledgments. Current lack of a scanner inventory is a question to verify, not proof of a broken or ready service.
8. Fix concrete public-flow failures within scope, with focused regression tests. Keep full shipment/operations-pilot work in its separate readiness track. Do not weaken access gates or turn off existing approved services to make a public release pass.

Likely integration surfaces: `app/enquiry-form.tsx`, existing Contact/Quote form components, `app/api/enquiries/route.ts`, `lib/enquiries/*`, relevant current database schema/migrations, existing worker scripts and approved worker configuration. Source changes depend on observed failures; do not rewrite working contracts speculatively.

Acceptance: enabled intake/access flows have real environment evidence, no falsely successful submissions, and no disclosure of protected records.

## 6. Complete presentation, metadata and release controls

1. Keep the existing transparent navigation, hamburger, reversible progressive menus and motion timings. Retain scroll-triggered one-shot graphics/final-state memory and settled reduced-motion/save-data/no-JavaScript/import-failure states.
2. Keep the genuine-logo loading graphic tied to real pending navigation, with the existing threshold/sequence and immediate readiness release. No compulsory branded wait.
3. Verify canonical metadata against the actual Sites host, retaining the existing social asset. Add an accurate public sitemap using existing routes if it is still absent; exclude private routes and deferred Team, and include only genuinely published vacancy detail routes.
4. Review robots/private indexing, response/security headers, trusted origins and rate limits in the target runtime. Do not expose private metadata or credentials through client bundles or public artifacts.
5. Record appropriate backup/restore, deployable rollback version, recovery instructions and monitoring owners for intake/email/authentication errors. Reconcile repository/release controls and actual CI capabilities; no forced visibility change or invented plan upgrade requirement.

Acceptance: the release artifact, canonical origin, included route list, recovery plan and required monitoring are recorded and coherent.

## 7. Validate the exact release and compare design

1. Run the project-prescribed typecheck, lint, UI/domain/driver/phase-gate tests, relevant careers/form tests, rendered tests/build and production smoke checks. Run required coverage/dependency/security/secret checks for this release. Treat old advisories and checklist boxes as historical until rechecked.
2. Update obsolete assertions for intentionally expanded legal content and deferred public Team availability. Retain meaningful server-rendering, legal completeness/link behavior, form contracts, access, upload and domain checks. Do not change business behavior merely to satisfy a visual assertion.
3. Check every included public destination at 360, 390, 768, 1024 and 1440px, landscape, 320px reflow and genuine 200% browser zoom. Use isolated synthetic fixtures for alternative submission and Careers states.
4. Compare retained approved reference images with matching rendered states; apply revised written spacing/motion rules. Focus the changed legal pages, header/footer and consent/form contexts; verify the approved photography and copy after integration.
5. Check keyboard/focus, dialog preferences, first-entry/settled motion, refresh/navigation back, rapid menu reversals, console/asset errors and accessibility fallbacks. Verify linked documents without claiming a complete independent accessibility certification.
6. Fix Product Design P0/P1/P2 discrepancies and recheck affected areas. Update project-root `design-qa.md` with truthful evidence and `final result: passed` only after actual QA. Record remaining factual/legal exceptions separately from visual QA.

Acceptance: the exact source/artifact passes required checks; actual failures and missing integration evidence are reported, not converted into checkmarks by approval alone.

## 8. Publish the authorised Sites update and hand it back

1. Re-read the existing Site audience and current successful version. Preserve **public** access and its existing identity.
2. Use the Sites workflow for the reconciled checkout, ordered remaining checks/builds, exact source push and validated Worker-compatible archive. Keep all original/private reference documents, credentials and review tokens out of browser assets. Do not regenerate the deployment thumbnail unless requested.
3. Use native `save_site_version`, followed by `deploy_site_version`, for the exact pushed commit/archive. Do not create a replacement Site or use private deployment. Reuse saved archive-backed versions when retrying unchanged source.
4. Poll native deployment status to terminal success. Return only the successful native URL; a source push or saved version alone is not deployment completion.
5. Open the stable Sites URL in the user's existing browser tab using the available browser handoff. Use supported preview tooling for requested browser QA; do not navigate an agent browser to production merely to complete the Sites handoff.
6. Report what was incorporated, validation, remaining Team/Careers deferral and any explicitly unresolved legal facts. Preserve the previous version/artifact and rollback instructions. If a required verification fails, fix it or report the concrete blocker instead of claiming deployment readiness.

User approval already covers updating this existing Sites destination after the planning handoff; do not introduce another generic deployment permission gate. A custom-domain/DNS or independently hosted coming-soon replacement requires its own scope instruction.

## Completion distinction

- **Incremental Sites update complete:** approved built public experience and confirmed expanded copy published successfully to the existing Site; deferrals and factual exceptions explicitly recorded.
- **Final public launch ready:** required legal facts/manual and actual enabled production-flow checks resolved, final release QA passed and operational ownership/recovery recorded.
- **Full operations pilot ready:** separate portal/pilot gates completed; not claimed by this public-site release.

No automatic recurring update is requested; do not create a schedule.
