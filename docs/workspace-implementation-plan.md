# Role workspace implementation plan

Goal: implement the five approved role experiences over existing operational data and commands, in verified batches. Preserve public pages, approved login/MFA, data and access protections. Do not deploy without the user's explicit publishing instruction.

1. Inspect existing contracts and resolve legacy role migration safely.
2. Shared responsive shell: fixed header/footer, independently scrolling navigation, temporary hover/focus expansion, persistent toggle, mobile drawer, role navigation.
3. Staff experiences: Administrator access overview, Director proposal review, Coordinator work queue, real data and authorized actions.
4. Client published shipments/bookings/documents and Driver assignments/submissions, including recovery states.
5. Focused tests per batch, integrated typecheck and build, visual comparison when browser tooling is available.

Acceptance: exactly five target roles; Administrator-only invitations; Director-only outsourcing approval; distinct proposal/offer/readiness/dispatch states; client-company published-data isolation; assigned-driver isolation; idempotency and concurrency checks; no mock data in production.

References: /workspace/designs/dynamic-solvents-role-screens/ARCHITECTURE.md and its ten role/device images.

Initial evidence: clean checkout f0bca84; hosted version 27; existing TypeScript/Vinext/Supabase app. Legacy membership roles and subcontractor logins require reviewed migration rather than inferred privilege mapping. Browser tooling and CUAR executable are unavailable.

## Responsive acceptance matrix

Implement fluid widths with minimum-zero grid tracks, stacking detail panels below lists, wrapping controls, 44px targets, readable form type, dynamic viewport height, independently scrolling navigation, safe-area inset padding, normal page scrolling and reduced-motion support. No assumption that the entire workspace fits without scrolling; the earlier no-scroll requirement concerned login/MFA.

Required visual/interaction matrix: 320×568, 360×640, 375×667, 390×844, 430×932, 540×720, 720×540, 768×1024, 820×1180, 1024×768, 1280×720, 1440×900, 1920×1080, 2560×1440, plus 844×390 landscape, short 1024×400 windows and 200% zoom. The user withdrew the “iPhone Duo” request; no special dual-screen or hinge requirement is included. Standard phone, tablet, landscape and desktop coverage remains required.

## Implemented source batches

- Shared shell: five-role navigation, mobile brand/header/drawer, persistent toggle vs temporary reveal, separate fixed account/footer and scrolling links, no fake notification counts.
- Administrator: access overview and people/administration destinations, real invitation/account controls; internal Driver and Client invitations remain separate tenant-aware flows.
- Coordinator: shipment queue and selected shipment context, real primary/backup ownership, source/execution/booking links, existing idempotent creation.
- Director: actual proposal review command bound to revision and verified evidence, Director-only decisions, immutable history and atomic receipts/audit.
- Client: company-scoped published shipment board, separate booking requests and shared documents.
- Driver: assignment list and account-scoped local submission queue; existing offline report store/outbox retained and shell cache version advanced.

## Completed locally; activation and acceptance pending

Formal offers, explicit partner acceptance, scoped execution access and dispatch gates are implemented. Partner contact edits/verification/deactivation/reactivation are versioned and Administrator-only; changes invalidate old approvals and credentials. The shared role-scoped inbox and bell navigation are implemented, with personal read state and distinct critical-alert acknowledgement.

All five role experiences are implemented in source. Client shipment/booking/document histories have bounded search and pagination. Coordinators see client booking requests directly alongside public enquiries and can record versioned review/decline outcomes or accept through shipment handover. Drivers retain the existing offline store/outbox under the updated responsive task layout. Geography/trade classification and quantified cargo are separate; declared UN numbers require dangerous-goods evidence. Director reports show recorded accepted partner commitments separately by currency. Transactional email intentions cover approved client updates/documents/booking outcomes, specifically linked driver assignments and relevant staff reviews; no actual email was sent.

The remaining release gates are supported authenticated browser/device acceptance, hosted schema/configuration activation, worker/sender acceptance and owner authorization for source push/publication. The inbox used the generated 12ui reference within existing application components because conversion admission remained unavailable. Exact visual fidelity and pilot readiness are not claimed.

See `docs/workspace-release-candidate.md` for the current integrated result and exact activation order. The older verification sections below record earlier source batches. Production remains version27; no hosted mutations or deployment were performed.

## Verification — role-workspace baseline (before offer/contact/inbox batches)

- `npm run typecheck`: passed.
- `npm run build`: passed after final source edits. Existing Vinext route-classification/config warnings remain.
- `npm run test:domain`: 161 passed, zero failed, one skipped (requires an isolated PostgreSQL Docker container for concurrent transaction checks).
- `npm run test:ui`: 54 passed. Affected enquiry/workspace contract checks rerun after final copy changes: 13 passed.
- Focused final architecture/domain integration: 25 passed, including proposal transaction, parser and navigation boundaries.
- `git diff --check`: passed.
- Browser/device visual verification: blocked. No hosted schema, sender, worker, authenticated production flow or actual foldable hardware verification is claimed.

## Latest batch verification

Offer lifecycle: 17 focused checks passed, including legacy-link cutover preflight. Partner controls/input: 8 focused checks passed; architecture integration through that batch: 30 passed. Latest integrated results are recorded in docs/outsourcing-offer-release.md and docs/workspace-notifications-release.md. No hosted migration, push, publication or actual email delivery was performed.

Latest integrated source: **187 domain checks passed, 54 UI checks passed; zero failures**. One real-PostgreSQL concurrency test skipped. Typecheck, build, scoped lint and diff checks passed. Notification backend: four focused isolation/pagination checks passed. Inbox UI remains pending the design-tool connection and subsequent browser QA.

## Release preparation result

Current all-role source builds and type-checks. Integrated domain208/UI54 checks pass, with no domain skips; built public/login HTML13 checks pass. A final six-test email boundary file also passes. PostgreSQL17 applied42 operational migrations and verified concurrent booking replay; separate concurrent job/invitation checks pass. New worker Deno and unauthenticated gate checks pass. Visual QA remains blocked. Exact evidence and owner authorization scope are in `docs/workspace-release-candidate.md`.
