# Dynamic Solvents — implementation and validation sequence

Date: 22 September 2026 | Governing requirements: [operations PRD](operations-prd.md)

This is the execution backlog for the agreed product direction. Estimates and launch dates follow foundation verification and integration access checks. It does not authorise purchases, publishing or production changes.

## Milestone 0 — Verify foundations and prove integration paths

- Inventory the actual app, migrations, deployed configuration and existing user changes. Recheck relevant findings in the September audit, especially permissions, migration reproducibility, enquiry delivery, notification workers and role/state mismatches.
- Run the existing build, lint, type and relevant tests as a baseline. Establish clean disposable database setup and authenticated browser verification before relying on the foundation. Record unavailable tooling as a verification gap.
- Reconcile legacy roles/states into an explicit migration/capability mapping. Both directors must have full admin capabilities; do not elevate unrelated legacy memberships.
- Inventory actual vehicles, tracker identifiers and availability. With securely supplied read access, validate Ezitrack endpoints, limits and data/display rights. Record supported cadence and fields; never copy keys into docs or fixtures.
- Observe a permitted Navis export session, verify a secure connection method for the supplied HTTP portal address, and confirm report variants, retrieval permissions and session behaviour. Keep retrieval read-only.
- Conduct one dispatcher walkthrough and short driver/director/client reviews using real cases privately. Confirm readiness evidence, completion evidence, missing report-marker meanings and exception responsibilities. Record changes to the PRD rather than silently changing scope.
- Use existing brand and interface conventions to prepare the action board, job detail and driver-task flow for review before expanding the UI. Follow Product Design's visual workflow when new visual exploration is required.

Exit: baseline and evidence register complete; capability mapping agreed; dependent integration work either proven or explicitly gated. Core development may continue with synthetic data and report upload if live integrations remain unavailable.

## Milestone 1 — Operational record and staff workflows

Deliver R01, R02 and the core of R04/R07.

- Add instruction/movement/stop relationships, composable cargo requirements, optional container references and general road movement support. Migrate additively and retain mappings to existing shipment references.
- Implement transactional, version-checked commands and audit/outbox persistence for acceptance, planning, assignments, readiness, progress review, cancellation and closure.
- Build intake queue, source-backed draft review, action board, movement detail, fleet/driver registry and leave/availability controls. Integrate existing website enquiries into the authorised intake queue.
- Add private document lifecycle, evidence verification, primary/backup ownership and internal charge capture. Store money in minor units with explicit currencies; no accounting engine.
- Add tests for A02–A05, A08, A12 and A13, including negative authorisation and concurrency cases. Verify import, export and non-container work rather than testing only the original shipment type.

Exit: office users can run a complete synthetic job with multiple movements and cargo checks; changes survive reload and retry; unresolved prerequisites prevent dispatch.

## Milestone 2 — Driver and subcontractor execution

Deliver R03 and assignment-scoped evidence access.

- Implement Android-prioritised PWA task views, acknowledgements, progress, problem reporting, checks and proof submission.
- Implement scoped/revocable subcontractor grants, expiry, reassignment handling and staff-assisted recovery. Do not expose internal commercial documents through task links.
- Implement explicit offline queues and idempotent replay with authority revalidation. Keep cached data minimal and clear it on logout.
- Verify A05–A08 on representative Android devices or equivalent browser/device tests, including loss of connection mid-upload, link forwarding, expired/revoked links and reassignment during offline work.

Exit: internal and outsourced movements produce reviewable evidence; a disconnected device cannot accidentally duplicate progress or bypass reassignment controls.

## Milestone 3 — Careers administration

Deliver R09 as a bounded module using the same admin capability checks.

- Add vacancy publishing and private applicant handling, including file scanning and email outbox acknowledgement.
- Replace the static careers state with published vacancy reads and vacancy detail/application pages, preserving the public site's design.
- Verify A11 and public/private separation, including publication cache invalidation, concurrent closure/application submission and failed email retry.

Exit: an admin publishes and closes a vacancy without deployment; no applicant data appears in public or transport APIs. Deploying the module still requires release approval.

## Milestone 4 — Sources, fleet visibility and notifications

Deliver R05, R06 and durable R07 processing. Begin adapter feasibility in milestone 0; this milestone is integration into the completed workflow.

- Implement deterministic PDF import with provenance, count checks, idempotency and staged reconciliation. Use sanitised representative fixtures preserving layout/markers; keep supplied operational PDFs outside committed fixtures.
- Add corrections, conflict review, reused-container matching and stale-source states. Reproduce A01, A02 and A09 against representative variants, including a truncated report.
- Integrate Ezitrack only after its gate passes; keep provider logic behind one adapter contract. Tie observations to assignment history and show unavailable/stale data explicitly.
- Add a monitored, read-only Navis retrieval worker only after its gate passes. Upload remains the documented fallback. Do not bypass MFA or automate bookings.
- Wire durable worker processing for ingestion, email, retries and escalation. Exercise concurrent claims, abandoned work recovery, provider failures, replay and duty roster handover.
- Verify A09 and A10 with controlled outages and an escalation drill. Confirm timestamp/timezone and date-only deadline handling.

Exit: supported automatic sources feed the same reviewed job record; failures are observable; notification acceptance is distinct from human acknowledgement. Unproven adapters remain disabled rather than represented as live.

## Milestone 5 — Client portal and director reporting

Deliver R08 and director projections in R07.

- Implement organisation-scoped requests, milestone timelines, staff-confirmed ETAs and explicit document shares. Extend projections rather than exposing internal base records.
- Add director views for open/overdue work, capacity, subcontracting, evidence gaps and verified cost exposure; show data completeness and calculation denominators.
- Test A07 and A13 using separate client organisations and direct API/file access, not only menu visibility. Verify grants are revoked after client/member access changes.

Exit: a client can submit and follow work without seeing another client, internal GPS, rates or private notes. Directors can drill into each reported issue.

## Milestone 6 — Pilot, recovery and release

- Complete A01–A14 with recorded evidence. Run proportionate regression, database policy, browser, mobile/offline, dependency and secret checks.
- Confirm the actual named owners/backup/duty roster, budget, sender access, data handling and source-specific operating rules. Obtain explicit approval for paid resources and release actions.
- Pilot with two drivers, one subcontractor contact and one client organisation, supported by the office team. Run at least two working weeks and 20 completed movements; extend for low volume.
- Measure administration time, repeated entry, status-chasing contacts, evidence submission and exceptions against baseline. Reconcile daily with the current process and preserve phone fallback for urgent issues.
- Exercise source failure, email failure, missed acknowledgement, offline evidence sync, backup restore and rollback. Keep adapters independently disableable without stopping manual operations.
- Correct launch-blocking defects, document operating/support responsibilities and obtain release approval before expanding access. Do not claim automated collection is complete if staff still download reports.

Exit: correctness/security/recovery gates pass; pilot results and limitations are reported honestly; support owners and rollback procedure are documented.

## Implementation guardrails

- Preserve unrelated existing changes. Scope each implementation change to a milestone and reference requirement/acceptance IDs.
- Add focused failing regression tests where practical before behavior changes. Avoid source-string tests as substitutes for actual authorisation, database transactions and working UI journeys.
- Keep business rules server-enforced; use one capability model and explicit legacy mappings. Check every file/download access independently of visible navigation.
- Keep real operational PDFs, credentials, customer contact details and commercial data out of committed fixtures, public previews and logs.
- Do not start a broad replatforming, microservice split, native app, AI agent framework or ERP migration without evidence of a requirement this architecture cannot meet.
- Track any unverified provider entitlement or operational policy as a dependency with an owner, evidence required and affected feature. A missing integration must not block unrelated careers or staff workflow development.
