# Project backlog

## End-to-end audit remediation

Added: 12 September 2026. Source: [project audit](project-audit-2026-09-12.md).

All items are open and unassigned. Audit IDs preserve traceability to evidence, affected files, confidence and limitations in the report. Priorities reflect the audit; verification gaps are not confirmed production defects. Checking an item requires recorded validation evidence.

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
- [ ] **A11 — Resolve dependency audit gate failures.** Review compatible fixes for the high Vinext/image-size and moderate Drizzle/esbuild dependency chains. Acceptance: the configured audit gate and regression checks pass; document any remaining advisories and their reachability.
- [ ] **A12 — Add integrated verification and broaden coverage.** Add real auth/API/RLS tests, clean migration checks, browser journeys and explicit CI typechecking. Acceptance: meaningful tests detect the audited failures and demonstrate the project's coverage requirement beyond operations-only helpers.
- [ ] **A13 — Verify and enforce privileged MFA.** Establish provider settings and application assurance-level enforcement with enrollment/recovery flows. Acceptance: privileged writes fail without the required assurance and succeed only after verified MFA.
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

### Execution order

1. Restore preview and browser verification (A01).
2. Correct access controls, redirects, MFA and invitation lifecycle (A05, A15, A13, A09).
3. Complete enquiry delivery/retry behavior and public UI corrections (A02, A10, A06, A07, A14, A16).
4. Resolve dependencies and establish integrated CI/database checks (A11, A12, V01–V02).
5. Complete operations with validated readiness, ingestion and worker behavior (A03–A04, A08, V04–V05).
6. Close documentation, content, performance and deployment assurance items before release.
