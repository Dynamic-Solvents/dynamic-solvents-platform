# Project backlog

## End-to-end audit remediation

Added: 12 September 2026. Source: [project audit](project-audit-2026-09-12.md).

Audit IDs preserve traceability to evidence, affected files, confidence and limitations in the report. Priorities reflect the audit; verification gaps are not confirmed production defects. Checking an item requires recorded validation evidence. A locally implemented feature remains open here until its stated acceptance check passes.

## Status at 23 September 2026

- The published Site is version 10. The connected Supabase project has 14 applied migrations, one active staff administrator, and no jobs, movements, client organisations, drivers or enquiries. The invitation/recovery link reached account setup on a physical iPad, and the administrator completed setup and entered the workspace.
- Local Phase 6 gate, domain, driver and UI tests passed. Type checking, lint and `npm audit --audit-level=high` passed; the audit reported zero vulnerabilities. These checks do not establish authenticated cross-role access, live worker delivery or device-wide operator readiness.
- The separate `site` checkout contains substantial uncommitted and unshipped changes, including enquiry-worker and staff-access migrations. Preserve that work. Reconcile it with the Site's published source and migration history before treating those features as deployed.
- The Site runtime lists the public Supabase configuration, service-role key and enquiry hash secret, but no email-sender or PDF-scanner worker configuration. Confirm any separate worker host and schedule before claiming automated enquiry, source-report or alert delivery. The Supabase security advisor also flags callable `command_client_publication` and disabled leaked-password protection; review both with direct role tests and Auth settings.
- Pilot and full release gates remain open. In particular, run authenticated API/file and revocation tests, integrated import/export and offline workflows, worker failure drills, a timed restore/rollback exercise, physical-device checks, and the approved pilot. See [Phase 6 readiness](../product/phase-six-readiness.md); its connected-database snapshot predates the current 14-migration state.

### High priority and release blockers

- [ ] **A01 — Restore production preview asset delivery.** Resolve local CSS/JS/media 404s and verify the hosted environment separately. Acceptance: production preview loads assets, hydrates and passes an automated browser smoke check.
- [ ] **A02 — Complete enquiry delivery and staff retrieval.** Implement or verify a durable notification consumer, retries, dead-letter visibility and an authorized staff inbox. Acceptance: a synthetic enquiry reaches staff, with failed delivery and recovery exercised.
- [ ] **A03 — Complete operational workflows.** Deliver shipment intake, verification, transitions, pickup, acknowledgement, closure and scoped staff/client/driver access. Acceptance: import and export journeys pass integrated tests; keep operational use disabled until then. Break this epic into implementation tasks before work begins.
- [ ] **A04 — Enforce full database readiness prerequisites.** Match approved import/export rules and deadline types in the atomic command. Acceptance: database tests reject missing cargo safeguards and incorrect deadlines, and verify atomic task/alert/outbox/audit creation.

### Medium priority

- [ ] **A05 — Restrict enquiry reads.** Allow only approved staff roles and define organization ownership. Acceptance: database negative tests deny driver, finance-only, inactive and unauthorized organization access.
- [ ] **A06 — Fix tablet navigation breakpoints.** Align desktop/mobile navigation rules. Acceptance: menu links remain visible and usable at 820, 821, 850, 900 and 901px, including keyboard interaction.
- [ ] **A07 — Restore footer link visibility.** Remove the white-on-white quote/Login styling. Acceptance: both links are readable in normal, hover and focus states across viewport sizes.
- [ ] **A08 — Correct external-event subject identity.** Distinguish vessel, shipment, booking and voyage context. Acceptance: unrelated vessel updates never supersede or invalidate one another, with reused-container cases covered.
- [ ] **A09 — Make staff invitations recoverable and idempotent.** Handle partial Auth/database success, resend, expiry and revocation; clear pending UI state after network failure. Acceptance: fault injection at each provisioning step leaves a recoverable, accurately reported state without duplicate access grants.
- [ ] **A10 — Preserve enquiry edits during retries.** Bind idempotency keys to immutable payloads or reject mismatched repeats. Acceptance: response loss followed by an edited retry cannot silently discard the new details.
- [x] **A11 — Resolve dependency audit gate failures.** `npm audit --audit-level=high` reported zero vulnerabilities on 23 September 2026; Phase 6 gate, domain, driver and UI tests, type checking and lint passed in the published-source checkout. Recheck on dependency changes.
- [ ] **A12 — Add integrated verification and broaden coverage.** Add real auth/API/RLS tests, clean migration checks, browser journeys and explicit CI typechecking. Acceptance: meaningful tests detect the audited failures and demonstrate the project's coverage requirement beyond operations-only helpers.
- [ ] **A13 — Verify and enforce privileged MFA.** Establish provider settings and application assurance-level enforcement with enrollment/recovery flows. The published staff-invitation gate requires `aal2`, but no enrollment/challenge UI is present, so an administrator cannot complete that path through the app. Acceptance: privileged writes fail without the required assurance and succeed only after verified MFA, including a working enrollment/recovery journey.
- [ ] **A14 — Correct homepage heading contrast.** Replace insufficient heading colors. Acceptance: large text meets at least 3:1 contrast, with related states checked in a working browser build.

### Low priority

- [ ] **A15 — Constrain post-auth redirects.** Normalize destinations and enforce the trusted origin or an explicit destination allowlist in callback/login paths. Acceptance: slash-backslash and other external destinations are rejected while valid local recovery/login destinations work.
- [ ] **A16 — Add actionable form validation.** Align browser/server constraints and expose accessible field errors. Acceptance: users can identify and correct each invalid field without relying on nonexistent highlighting.
- [ ] **A17 — Add page-specific SEO metadata and sitemap.** Define distinct titles/descriptions, canonical URLs and a production sitemap. Acceptance: public routes have appropriate metadata and the sitemap returns valid content without private routes.

### Additional integration and assurance work

- [ ] **V01 — Reconcile domain/database vocabulary.** Define shared contracts or explicit mappings for shipment states and staff roles; verify round-trip persistence and access for each intended role.
- [ ] **V02 — Verify clean migration reproducibility.** Run all migrations and SQL contracts against disposable Supabase; resolve the undeclared `public.rls_auto_enable()` prerequisite if absent.
- [ ] **V03 — Update database and release documentation.** Describe the implemented readiness RPC, disabled closure and missing worker accurately; record actual deployment/rollback procedures.
- [ ] **V04 — Validate external-event lifecycle.** Test correction ownership, cancellation, reversal, ordering and reconciliation projections before adapters are enabled.
- [ ] **V05 — Verify durable worker behavior.** Exercise competing claims, abandoned locks, retries, provider idempotency, dead letters and fifteen-minute escalations against real storage and sandbox providers.
- [ ] **V06 — Establish enquiry maintenance and abuse controls.** Validate trusted forwarding headers, distributed rate limiting, attempt-table indexing/cleanup and approved retention behavior.
- [ ] **V07 — Complete browser and performance assurance.** Once A01 is resolved, test desktop/tablet/mobile, keyboard use, video playback/fallbacks, reduced motion and Core Web Vitals; record evidence rather than infer from source tests.
- [ ] **V08 — Verify media recovery/export reproducibility.** Restore canonical masters and regenerate delivery assets on a clean environment with documented dependencies.
- [ ] **V09 — Complete content and legal approval.** Resolve draft notices, Information Officer/operator/retention details and the PAIA manual label/link; record business and legal approvals.
- [ ] **V10 — Verify target-environment release controls.** Inspect current protected review, environment separation, DNS/TLS, security headers, monitoring, provider settings and timed backup restoration against approved RPO/RTO.
- [ ] **V11 — Complete remaining security assurance.** Finish the interrupted independent review and live role/auth/deployment validation with authorized synthetic data. Preserve the audit's partial-coverage qualification until evidence closes these gaps.
- [ ] **V12 — Reconcile the working tree with the published Site.** Inventory the uncommitted `site` changes, identify which are intended to ship, and bring migrations, API routes, worker scheduling and CI into one reviewed source of truth. Acceptance: the deployed revision, repository revision and applied migration list agree, with no user work lost.
- [ ] **V13 — Refresh operating and security documentation.** Correct stale connected-database counts, dependency advisories and passwordless-access descriptions after the source is reconciled. Acceptance: the release checklist and portal-security document describe the actual invitation/password setup, workers, fallback and remaining gates.

### Planned UI/UX redesign

- [ ] **U01 — Redesign the operations workspace.** Review the information architecture and role-specific journeys for office staff, drivers, subcontractors and clients. Redesign the action board, job/movement detail, evidence and document handling, offline/retry/conflict states, navigation, and empty/error states for phones, tablets and desktops. Acceptance: approved prototypes and task-based usability checks on the supported device matrix, followed by accessible implementation and regression tests. Keep the existing functional and access gates in force during redesign.
- [ ] **U02 — Redesign the public website.** Review the homepage, service and industry pages, enquiry path, navigation, content hierarchy, imagery and responsive layouts against the approved brand and factual copy. Acceptance: approved visual/content direction, accessible responsive implementation, and browser checks for key public journeys and forms.

### Execution order

1. Restore preview and browser verification (A01).
2. Correct access controls, redirects, MFA and invitation lifecycle (A05, A15, A13, A09).
3. Complete enquiry delivery/retry behavior and public UI corrections (A02, A10, A06, A07, A14, A16).
4. Establish integrated CI/database checks and reconcile the published source (A12, V01–V02, V12).
5. Complete operations with validated readiness, ingestion and worker behavior (A03–A04, A08, V04–V05).
6. Close documentation, content, performance and deployment assurance items before release; plan U01–U02 with the business owners.
