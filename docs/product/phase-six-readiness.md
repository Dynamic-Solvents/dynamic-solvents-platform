# Phase 6 readiness record

Local implementation and verification, 23 September 2026. **Current release decision: NO-GO.** This is a gate record, not an approval to operate a pilot or release. The disposable database was deleted at the user's request after clean replay and selected SQL checks. Authenticated API/file, physical-device, restore/rollback and timed pilot evidence remain missing.

## Implemented locally

- Versioned movement commands keep sibling movements independent and derive partial or complete job status. The assignment command allows unfinished movements after a sibling completes.
- Readiness checks are enforced in database commands for import, export and non-terminal work. Source documents must be scanned, verified and linked to the relevant job. Internal charges use a source document, integer minor units and an explicit currency. Cost exposure remains unavailable until rate and time rules are verified.
- The staff portal can add movements and stops, record readiness, upload and verify source documents, and record sourced charges. Client document downloads require current membership, an active share, a matching job, a verified clean document and a job-document link.
- CI includes careers, Phase 4, client boundary and Phase 6 database tests, plus five browser profiles for the operator offline queue. Storage failure stops capture and directs the operator to phone-based staff recovery. Source document upload has a bounded stream even when `Content-Length` is absent. Navis retrieval and Ezitrack polling remain disabled; manual report upload is the available source route.

## Local evidence

| Gate | Evidence | Result |
| --- | --- | --- |
| Multi-movement and version conflicts | `tests/phase6-operations.test.ts` | Passed locally |
| Cross-client database isolation and share scope | `tests/phase6-client-boundaries.test.ts` | Passed locally |
| Careers, Phase 4, client and Phase 6 phase gates | `npm run test:phase-gates` | Passed locally: 13 tests |
| Operator queue, replay and storage failure | `npm run test:operator-devices` | Passed: 10 checks across Android Chrome, iPhone Safari engine, iPad Safari engine, desktop Chrome, desktop Safari engine |
| Type checking | `npm run typecheck` | Passed locally |
| Upload size enforcement | `tests/bounded-form.test.ts` | Passed locally: normal and oversized streamed multipart requests |
| Build, lint and production smoke | `npm run build`, `npm run lint`, `npm run test:production-smoke` | Passed locally |
| Dependency advisory gate | `npm audit --audit-level=high` | Passed locally: zero vulnerabilities |

The Safari profiles use Playwright WebKit on Windows, so physical Safari and Edge checks remain open. The WebKit profile simulates API loss rather than disconnecting its browser context because that local engine failed to read selected files while disconnected. Physical offline capture, reload and sync must be witnessed before pilot use.

## Connected Supabase baseline (read-only)

On 23 September 2026 the connected `Dynamic-Solvents-Backend` project (`qotohycjxlygzckpuhxv`) was healthy on PostgreSQL 17. It had no development branches, Auth users, Storage objects or operator organisations. Its migration history contains seven September 11 migrations through `security_advisor_hardening`; the repository's later Phase 1–6 migration files have not been applied there. The histories use different version names, so a direct push must not be assumed safe. Supabase rejected development-branch creation because branching requires Pro. No schema or data mutation was made on the connected project during this inspection.

A separate approved disposable project (`vdoievdcarvmzetqkize`) replayed all 13 original repository migrations in order. The first Phase 5 attempt failed because the foundation already owned `public.client_document_shares`; the migration now moves that legacy table to `private`, preserving history, before creating job shares. The corrected Phase 5 and Phase 6 migrations applied successfully. A fourteenth migration made the careers view a security-invoker view. The disposable database then rejected a stale movement version and missing readiness facts, and accepted an independently ready first movement while its sibling stayed planned. The view-grant query confirmed no direct anonymous or authenticated SELECT. The disposable project was deleted at the user's request and is absent from the project list. This proves a single clean replay and selected SQL behavior; it does not prove restore, rollback, authenticated API/file access or a pilot.

The current security advisor reports 14 information-level `rls_enabled_no_policy` notices on intentionally server-only tables, with RLS enabled and no client policies; review each grant after branch replay. The performance advisor reports 56 unindexed foreign keys and 15 unused indexes on this empty project. Review representative query plans and pilot volume before making index changes. Advisor reference: [Supabase database linter](https://supabase.com/docs/guides/database/database-linter).

On the disposable project after all migrations, the security advisor had one remaining warning: authenticated users can call `command_client_publication`. That command intentionally checks the caller's `auth.uid()` against an active staff membership and scopes jobs and clients to the same operator; direct authenticated negative tests remain open. The 35 `rls_enabled_no_policy` information notices identify server-only tables without client policies. The previous careers-view error was resolved. Advisor references: [security-definer functions](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [RLS without policies](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

## Acceptance register

| PRD case | Local evidence | Remaining gate |
| --- | --- | --- |
| A01 | Phase 4 report parser test | Staging import and 87-row reconciliation |
| A02 | Idempotency tests across existing modules | Authenticated retry and duplicate audit in staging |
| A03 | Phase 6 draft, stops and readiness test | Complete import/export office journey |
| A04 | Phase 6 bulk and cargo rules test | Representative bulk/non-container job in staging |
| A05 | Driver database tests | Reassignment, leave and subcontractor handover with live auth |
| A06 | Five browser queue profiles | Physical devices, real offline and storage failure recovery |
| A07 | Client boundary database test | Direct authenticated API and file requests after revocation |
| A08 | Scan and proof gates in database tests | Out-of-order yard, GPS and report inputs in staging |
| A09 | Phase 4 report and stale-source tests | Changed layout, missing rows and provider outage drill |
| A10 | Phase 4 notification logic | Worker restart, email failure and duty escalation drill |
| A11 | Careers database tests | Hosted cache timing and private applicant file checks |
| A12 | Phase 6 sibling movement test | Staging integrated completion and partial-state evidence |
| A13 | Client projection and link checks | Live authenticated API/file checks for rate, notes and GPS absence |
| A14 | Migration fixtures in local database tests | Clean Supabase replay, legacy-role reconciliation, restore and rollback exercise |

## Staging gate

Use a disposable Supabase project. Replay every migration from an empty database, reconcile legacy roles, and record migration versions and results. Run direct API, RLS and Storage tests with two client organisations, unrelated drivers and revoked memberships. Complete a timed backup restore and rollback exercise; keep its duration, data point and operator. Exercise scanner quarantine, PDF reconciliation, notification claims and retries, provider outages, worker restarts, missed acknowledgements and offline evidence sync. Record browser/device, OS version and operator for each supported device. Confirm scanner, email sender, retention/privacy notices, source permissions and support ownership. Failed or unverified gates block pilot enablement.

## Pilot gate and measurement sheet

Before enabling real participants or records, obtain explicit approval of a roster with two internal drivers, one subcontractor contact, one client organisation, office primary and backup, duty rota, phone fallback and support route. Record the baseline using the existing process. Run at least two working weeks and 20 completed movements; extend for low volume. Reconcile daily against the existing process.

Daily measures must include numerator, denominator, failure and exclusion for: accepted jobs with active primary and backup owners (target 100%); closed movements with accepted evidence or an authorised recorded exception (target 100%); movements with evidence by end of next working day (target at least 90%); confirmed cross-scope exposures, lost accepted commands and duplicate accepted jobs (target zero). Preserve incident links and corrective actions.

Release requires the pilot result, resolved launch blockers, named support and rollback owners, and separate production approval. Unverified integrations remain described as manual or unavailable.
