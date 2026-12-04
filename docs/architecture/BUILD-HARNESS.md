# Build harness: who builds what, and how work is reviewed

Status: active, 4 December 2026. Read with `ARCHITECTURE.md` (the contract) and `docs/design/tideline/DIRECTION.md` (the design rules).

## 1. Roles and model routing

| Role | Who | Owns | Does not |
|---|---|---|---|
| Architect and reviewer | Claude (Opus) | ARCHITECTURE.md, AR decisions, work-package prompts, PR review, re-prompts | Write feature code. It changes only docs and prompts. |
| Builder | Codex | Everything in code: `supabase/migrations`, RPCs, RLS, `lib/domain`, workers, `scripts/`, `app/ds`, the public site, both portals, the driver page, and the tests for all of it | Change ARCHITECTURE.md or DIRECTION.md, or make a decision the contract does not give. |
| Helper | Claude (Sonnet) | File inventories, first-pass diff summaries, screenshot comparison against the boards | Approve anything. |
| Owner | You | Approves AR changes, merges PRs, anything touching production, vendors or credentials | |

Why this split: one builder owns the whole stack, so the database, types and screens never drift apart and there is no hand-off between builders. Packages run one after another, each building on the last merged one. The architect reads diffs and screenshots instead of writing code, which keeps Claude's token use low.

## 2. The loop

```
Claude writes a WP prompt  ->  you paste it into Codex
builder opens a draft PR on build/wp-<id>  ->  Claude reviews (PR subscription)
  pass: Claude says "ready", you merge
  fail: Claude posts a numbered re-prompt block, you paste it back to the builder
```

Rules that keep tokens down:

1. One work package = one PR = one branch `build/wp-<id>-<slug>`. Keep a PR under about 800 changed lines; split larger work.
2. The builder writes the PR body from `.github/pull_request_template.md` and adds a **Board check** section: a screenshot of each screen next to its reference in `docs/design/tideline/screens/`.
3. Claude reviews the diff, CI and screenshots only. Sonnet does the first pass on large diffs and Claude reads its summary.
4. Re-prompts are numbered, and each item names a file and an expected result. No essays.
5. A builder that disagrees with the contract stops and writes **QUESTION:** in the PR. It never invents a decision.

## 3. Work-package template

Every prompt has these sections, in this order:

1. **Authority and entry order.** Files to read first, in order; what wins in a conflict (ARCHITECTURE.md, then DIRECTION.md, then the board image).
2. **Goal.** One sentence.
3. **Exact file map.** Files to create or change. Anything not listed is out of bounds.
4. **Execute in this order.** Numbered steps, each one verifiable.
5. **Invariants touched.** Which of the 8 invariants apply and which test proves each.
6. **Acceptance.** Commands that must pass, plus screenshots for UI work.
7. **Out of scope.** Explicit.
8. **Handoff.** Branch name, draft PR, template sections, Board check.

Standing rules in every prompt (keep them in the paste):

- Never commit secrets, real customer, shipment or driver data. Examples use the fictional cast (Harbourline Fresh, WO-20xx, A. Jacobs).
- Never deploy, change production settings, environment values or vendor accounts.
- Do not skip, delete or weaken a test to get green.
- `npm run lint`, `npm test` and `npm run build` must pass locally before the PR leaves draft.

## 4. Review checklist (Claude)

- [ ] Only files in the file map changed.
- [ ] Every write goes through a command RPC that writes `audit_events`; no direct table writes from the app.
- [ ] Staff reads use RLS; client reads use projections only.
- [ ] Role names come from the generated enum.
- [ ] "Time unknown" is never turned into a time; email is never treated as acknowledgement.
- [ ] UI matches the board: layout, status colours, copy. Motion is removed under `prefers-reduced-motion`.
- [ ] Keyboard focus is visible; contrast passes AA; touch targets are at least 44 px on mobile.
- [ ] New tests prove the invariants named in the WP.

## 5. Package map and status

| WP | Builder | Depends on | Status |
|---|---|---|---|
| 0a Migration fix + clean reset in CI (AR-03) | Codex | none | **prompt ready** |
| 0b Generated enums and types (AR-05 names, AR-07) | Codex | 0a | **prompt ready** |
| 0c `app/ds` Tideline tokens and components (AR-06) | Codex | 0b | **prompt ready** |
| 1 Public site restyle | Codex | 0c | **prompt ready** |
| 2 Roles migration + People & access | Codex | 0b, 1 | **prompt ready** |
| 3 Model consolidation (AR-01, AR-04) | Codex | 2 | **prompt ready** |
| 4 Staff shell + Today, Intake, Jobs, Deadlines | Codex | 0c, 3 | outline |
| 5 Dispatch + driver page | Codex | 4 | outline |
| 6 Enquiries + 5-minute scheduler (AR-02) | Codex | 2, 4 | outline |
| 7 Director view | Codex | 6 | outline |
| 8 Client portal (AR-08) | Codex | 3, 4 | outline |

Run them in this order, one PR at a time. Start the next package only after the previous PR is merged.

---

## 6. Prompts ready to paste

### WP-0a (Codex): fix the duplicate `client_document_shares` and prove a clean reset

```
You are the builder for the Dynamic Solvents platform (vinext = Next 16 / React 19 on Cloudflare
Workers, TypeScript, Supabase Postgres). You own the whole stack.

AUTHORITY, read in order:
1. docs/architecture/ARCHITECTURE.md (sections 1, 2 AR-03, 4)
2. supabase/migrations/ (all files that mention client_document_shares)
If they conflict, ARCHITECTURE.md wins. If you need a decision it does not give, stop and write QUESTION: in the PR.

GOAL: a fresh `supabase db reset` succeeds, and client_document_shares has exactly one shape:
job_id, document_id, shared_by, created_at, revoked_at (jobs-based).

FILE MAP (change nothing else):
- supabase/migrations/<new timestamp>_consolidate_client_document_shares.sql  (new)
- .github/workflows/ci.yml  (add one job)
- tests/client-document-shares.test.ts  (new)

EXECUTE IN THIS ORDER:
1. Find both migrations that create client_document_shares. Write down both shapes in the PR body.
2. Do not edit applied migrations. Make the later one safe with a new corrective migration:
   create the table only if it is absent, add missing jobs-based columns, move any rows from the
   old shape, drop old-shape columns, recreate RLS policies and indexes. It must be idempotent.
3. Run `supabase db reset` locally twice. Both runs must pass.
4. Add a CI job "db-reset" that starts the Supabase CLI, runs `supabase db reset`, then runs the
   new test. It must not need any secret.
5. Test: a staff user can insert a share via the existing command path; a client user sees only
   shares for jobs in their own organisation; revoked shares are hidden from clients.

INVARIANTS: 6 (client isolation), 7 (audit on the share command).

ACCEPTANCE: npm run lint, npm test, npm run build, the new db-reset CI job green.

OUT OF SCOPE: renaming roles, touching shipments* tables, any UI.

HANDOFF: branch build/wp-0a-document-shares, draft PR, body from .github/pull_request_template.md,
plus a "Rollback" line naming the exact reverse SQL.
Never commit secrets or real data. Never connect to the production project.
```

### WP-0b (Codex): one source of truth for roles and statuses

```
You are the builder for the Dynamic Solvents platform. WP-0a is merged.

AUTHORITY, read in order:
1. docs/architecture/ARCHITECTURE.md (AR-05, AR-07, section 5 lib/domain)
2. docs/design/tideline/DIRECTION.md (D-034 roles)
3. lib/operations/types.ts, lib/supabase/staff-access.ts, supabase/migrations (role and status enums)

GOAL: TypeScript enums for roles and shipment status are generated from the database, and every
app import uses them. No database changes in this package: role renames happen in WP-2.

FILE MAP:
- scripts/generate-domain-types.mjs  (new: reads the enums from a local reset database, writes the file below)
- lib/domain/generated.ts  (new, generated, committed, header "do not edit")
- lib/domain/roles.ts  (new: STAFF_ROLES and CLIENT_ROLES, plus a D-034 display map:
  admin "Admin", director "Director", ops_controller "Ops controller", staff "Staff", driver "Driver",
  client_admin "Client admin", client_viewer "Client viewer")
- lib/operations/types.ts and lib/supabase/staff-access.ts: replace hand-written unions with imports
- package.json: add "gen:types"
- tests/domain-types.test.ts  (new)

EXECUTE IN THIS ORDER:
1. List every hand-written role or status union in the repo (grep). Put the list in the PR body.
2. Write the generator; run it against `supabase db reset`.
3. Replace the unions with imports. Where the code uses a name the DB enum lacks, keep a typed
   mapping in roles.ts with a TODO naming WP-2, and do not invent new enum values.
4. Add a CI step: run gen:types and fail if git diff shows a change (the generated file is stale).
5. Test: the display map covers every enum value; statuses include collected_gate_confirmed,
   delivered_returned, cancelled.

6. Coverage: CI currently fails the 80% line, function and branch gate (78%). Add unit tests for
   the files you touch and for lib/ modules with the lowest coverage until all three pass 80%.
   Do not lower the threshold or exclude files.

ACCEPTANCE: npm run lint, npm test, npm run test:coverage (80% gate green), npm run build;
the generated file is unchanged after regeneration.
OUT OF SCOPE: migrations, RLS, UI copy.
HANDOFF: branch build/wp-0b-domain-types, draft PR from the template.
```

### WP-0c (Codex): `app/ds` with the Tideline tokens

```
You are the builder for the Dynamic Solvents platform (vinext = Next 16 / React 19 on Cloudflare
Workers, TypeScript, CSS). WP-0b is merged.

AUTHORITY, read in order:
1. docs/design/tideline/DIRECTION.md (tokens, type, colour, motion, D-028 to D-034)
2. docs/architecture/ARCHITECTURE.md section 5 (frontend structure)
3. Reference images: docs/design/tideline/screens/portal/PortalBC.jpg, PortalDispatch.jpg,
   docs/design/tideline/screens/public/CHome.jpg
DIRECTION.md wins over the images. Do not copy colours from the old ds/slice branches.

GOAL: a small design-system folder the public site and both portals build on.

FILE MAP:
- app/ds/tokens.css: colours (blue #56AEFF kept; navy #0B2A4A; frame #EAF1F8; white blocks;
  status pairs red #FCEBEB/#8A1F1F, amber #FEF6E7/#7A4F00, blue #EEF4FB/#1F5F8B,
  purple #EEEDFE/#3C3489, green #EAF7F0/#1E6B47), radius 22px blocks and pill buttons,
  Archivo 800 headings and Inter Tight body, spacing scale, motion tokens.
- app/ds/components/: Button, Pill, StatusPill, Block, NavStrip, Lanes, RankedList, DetailPanel,
  Checklist, Field, DataTable, StateBlock (empty, loading, error), Toast. One file each, typed props.
- app/ds/index.ts (barrel)
- app/ds-preview/page.tsx: one page showing every component and state (no data access)
- app/layout.tsx: import tokens.css once; load fonts with next/font or self-hosted files.
- tests/ds.test.tsx: renders each component; StatusPill maps each status to its colour pair.

RULES:
- CSS only for motion (wipe, rise, lift, slow zoom). @media (prefers-reduced-motion: reduce) removes all of it.
- Visible focus ring on every interactive element; AA contrast; 44px minimum touch targets.
- No data fetching, no Supabase imports, no changes to existing pages in this package.

ACCEPTANCE: npm run lint, npm test, npm run build; screenshots of /ds-preview at 1440 and 390 wide.
HANDOFF: branch build/wp-0c-design-system, draft PR from .github/pull_request_template.md, with a
"Board check" section comparing the NavStrip, Lanes and RankedList to PortalBC.jpg.
Never commit secrets or real data. Never deploy.
```

### WP-1 (Codex): public site restyle

```
You are the builder for the Dynamic Solvents platform. WP-0c (app/ds) is merged.

AUTHORITY, read in order:
1. docs/design/tideline/DIRECTION.md (D-032: public site is concept C with B elements)
2. docs/design/tideline/screens/public/CHome.jpg, CServices.jpg, CQuote.jpg, CMobile.jpg
3. docs/media/IMAGE-BRIEF.md (which image goes where) and public/media/v2/
4. The current pages under app/ (about, services, industries, careers, contact, request-a-quote,
   faqs, resources, safety-compliance, company-profile, legal)

GOAL: every public page uses the Tideline look. Logo, wording, page list and URLs stay exactly as
they are. Design and motion only.

FILE MAP:
- app/ds/marketing/: Hero, PhotoBand, PhotoStrip, Bento, PageTemplate (new)
- app/site-components.tsx, app/site-image.tsx, app/motion-effects.tsx, app/globals.css (restyle)
- each public page.tsx: swap layout to the new components, keep text byte-for-byte
- tests/public-pages.test.ts: every page renders; copy snapshot unchanged

EXECUTE IN THIS ORDER:
1. Baseline: run the build, screenshot every public page at 1440 and 390 wide, save the copy snapshot.
2. Build the marketing components from the boards. Public calls to action are black pill buttons
   (D-032): add a `pill` variant to the ds Button rather than restyling the workspace buttons.
3. Home page first; post a screenshot next to CHome.jpg in the PR, then do the rest.
4. Images: <picture> with AVIF then WebP from public/media/v2, explicit width and height,
   lazy below the fold, eager plus fetchpriority=high for the hero only. Alt text from the brief.
5. Navigation and footer: same links and order.
6. Forms (enquiry, request a quote, careers): restyle only. Field names, validation, endpoints and
   the store-before-email behaviour stay untouched (invariant 8).
7. Motion with the ds tokens; reduced motion removes it.
8. Browser QA: keyboard through each page, mobile menu, Lighthouse on Home (performance and
   accessibility both 90 or more).

ACCEPTANCE: lint, test, build; copy snapshot identical; screenshots of every page in the PR.
OUT OF SCOPE: wording changes, new pages, operations or client portal, any API or database code.
HANDOFF: branch build/wp-1-public-restyle, draft PR from the template plus "Board check".
```

### WP-2 (Codex): D-034 roles and the People & access screen

```
You are the builder for the Dynamic Solvents platform (vinext = Next 16 / React 19 on Cloudflare
Workers, TypeScript, Supabase Postgres). WP-0a, WP-0b and WP-0c are merged; WP-1 (public site) is merged.

AUTHORITY, read in order:
1. docs/architecture/ARCHITECTURE.md (AR-05, invariants 1, 6, 7)
2. docs/design/tideline/DIRECTION.md (D-034: five staff roles; finance_read_only dropped)
3. docs/design/tideline/screens/portal/PortalPeople.jpg (the People & access board)
4. lib/domain/roles.ts, lib/domain/generated.ts, lib/supabase/staff-access.ts, app/api/staff/invitations/route.ts
If they conflict, ARCHITECTURE.md wins. If you need a decision it does not give, stop and write QUESTION: in the PR.

GOAL: the database, the generated types and every role check use the five D-034 staff roles
(admin, director, ops_controller, staff, driver) plus client_admin and client_viewer. The People & access
screen lists members and changes roles through one audited command. Nothing else in the product changes.

ROLE MAP (D-034):
  administrator, portal_admin  -> admin
  director_manager             -> director
  operations_controller        -> ops_controller
  coordinator, staff           -> staff
  driver                       -> driver (unchanged)
  finance_read_only            -> removed everywhere (no RLS array, no UI, no invitation)
  client_admin, viewer         -> client_admin, client_viewer (rename viewer)

FILE MAP (change nothing else):
- supabase/migrations/<new timestamp>_d034_portal_roles.sql  (new; corrective, never edit applied migrations)
- supabase/migrations/<new timestamp>_relink_share_audit.sql  (new; see step 6)
- lib/domain/roles.ts, lib/domain/generated.ts (regenerate, do not hand-edit)
- lib/supabase/staff-access.ts, lib/operations/types.ts (remove the legacy maps marked TODO(WP-2))
- app/api/staff/**  (invitations and role change use the new command only)
- app/operations/people/** (new: People & access route, server component fetch, client island for actions)
- app/operations/StaffAccessPanel.tsx (replaced by the new screen; delete the old file once unused)
- tests/staff-roles.test.ts, tests/staff-access-database.test.ts (update), tests/people-screen.test.tsx (new)

EXECUTE IN THIS ORDER:
1. List every reference to the old role names and to finance_read_only (grep the whole repo, including
   RLS policies and seed files). Put the list in the PR body.
2. Postgres cannot drop an enum value in place. Create portal_role_v2 with the five values, add a new
   column or migrate each column with a USING mapping, recreate every policy that referenced the old
   type, then drop the old type. Map memberships and invitations with the table above. Keep the whole
   migration idempotent and wrap it so a failure leaves the database unchanged.
3. Remove finance_read_only from every RLS array, every UI option and every invitation path.
4. Make one command RPC, command_change_staff_role(actor, membership, new_role), that:
   - allows only admin to assign admin, and admin or director to assign any other staff role;
   - refuses to remove the last active admin;
   - writes audit_events with before and after roles (invariant 7).
   The People & access screen calls only this RPC, through the existing server route pattern.
5. People & access screen (board PortalPeople.jpg): one row per member with role, status and last
   action; NavStrip, Lanes-free table layout as on the board; DetailPanel for a selected member. Use the
   app/ds components from WP-0c. Keyboard operable, visible focus, 44px targets on mobile.
6. Fix the WP-0a gap: when a job is linked to another client, its document shares are revoked
   without an audit row. In the same migration series, write one audit_events row per revoked share
   with event_type 'client.revoke_share_on_relink'. Add a database test for it.
7. Tests:
   - for each of the five staff roles and the two client roles, one allowed and one refused action
     on each table that role can read or write;
   - the role change RPC refuses a non-admin assigning admin, and refuses removing the last admin;
   - every role change writes exactly one audit row;
   - the relink path writes one audit row per revoked share.

INVARIANTS: 1 (owner on every person row), 6 (client roles see only their own organisation),
7 (audit on role change and relink).

ACCEPTANCE: npm run lint, npm test, npm run test:coverage (80% gate), npm run build, and the db-reset
CI job green. Screenshots of /operations/people at 1440 and 390 wide next to PortalPeople.jpg in the PR.

OUT OF SCOPE: Today, Intake, Jobs, Deadlines, Dispatch, Enquiries, Director, client portal, driver page,
the shipments* freeze (WP-3), the 5-minute scheduler (WP-6). Do not change the public site.

SAFETY: never connect to the production project; use only the local Supabase stack. Use only synthetic
names (Coordinator A. Jacobs, Harbourline Fresh and similar). Never commit secrets or real data.

HANDOFF: branch build/wp-2-roles, draft PR from .github/pull_request_template.md, with a "Role map"
section that repeats the table above, a "Rollback" line for the migration, and a "Board check" section.

### WP-3 (Codex): one job model and one driver token system

```
You are the builder for the Dynamic Solvents platform (vinext = Next 16 / React 19 on Cloudflare
Workers, TypeScript, Supabase Postgres). WP-0a, WP-0b, WP-0c, WP-1 and WP-2 are merged.
Run WP-3 only after WP-2 is merged, so the role names are final.

AUTHORITY, read in order:
1. docs/architecture/ARCHITECTURE.md (AR-01, AR-04, invariants 3, 6, 7)
2. docs/architecture/BUILD-HARNESS.md section 5 (package map)
3. supabase/migrations: every file that mentions shipments, shipment_client_access, work_orders,
   mark_shipment_ready, driver_access_tokens, driver_assignment_tokens or movement_access
If they conflict, ARCHITECTURE.md wins. If you need a decision it does not give, stop and write QUESTION: in the PR.

GOAL: operations_jobs -> operations_movements -> operations_stops is the only domain model (AR-01).
movement_access is the only driver token system (AR-04). The shipments* tables are frozen, then dropped.
Nothing a user can see changes in this package.

CURRENT STATE (verified on main):
- app code does not read shipments or the two old driver token tables directly. They are used only by
  database functions, migrations and tests.
- movement_access is used through the redeem_movement_access and issue_movement_access RPCs.
- lib/operations/operations-data.ts exports an in-memory fixture array named "shipments". It is demo
  data, not the table. Rename it to avoid confusion and leave its behaviour alone.

FILE MAP (change nothing else):
- supabase/migrations/<timestamp>_freeze_shipments.sql  (new, PR 1)
- supabase/migrations/<timestamp>_drop_legacy_driver_tokens.sql  (new, PR 2)
- supabase/migrations/<timestamp>_drop_shipments.sql  (new, PR 3, only after a release with PR 1 and no writes)
- lib/operations/operations-data.ts  (rename the fixture export only)
- tests/model-consolidation.test.ts  (new)
- tests/driver-database.test.ts, tests/phase6-operations.test.ts  (update references only)
- docs/architecture/ARCHITECTURE.md  (status line: AR-01 and AR-04 implemented, with the PR numbers)

EXECUTE IN THIS ORDER (three PRs, one at a time):
PR 1, read paths and freeze:
 1. List every function, view, policy and trigger that reads or writes shipments*, work_orders,
    shipment_client_access, driver_access_tokens or driver_assignment_tokens. Put the list in the PR body.
 2. Any capability still living only on shipment rows (readiness, client access) must exist on
    operations_jobs or operations_movements first. Copy it with a backfill migration, idempotent.
 3. Revoke insert, update and delete on every shipments* table from all client roles. Replace
    mark_shipment_ready with a wrapper that calls the jobs command and writes audit_events.
 4. Test: the wrapper and the jobs command give the same readiness result for the same inputs.
PR 2, driver tokens:
 5. Confirm nothing reads driver_access_tokens or driver_assignment_tokens (grep and a query against the
    local database). Then drop both tables in a migration that fails if any row exists in them, and
    write the row count into the PR body.
PR 3, drop shipments (only when PR 1 has been live with no shipment writes):
 6. Drop shipments* tables and their functions, in dependency order, behind a check that they hold no rows.
    Include the rollback SQL in the PR body (restore from the frozen snapshot, not from memory).

INVARIANTS:
- 3: a movement cannot reach driver_dispatched until readiness facts are met. Test it on the jobs path.
- 6: clients keep reading only projections after the drops.
- 7: every command that changes readiness or access writes audit_events.

ACCEPTANCE (every PR): npm run lint, npm test, npm run test:coverage (80% gate), npm run build, and the
db-reset CI job green. The db-reset job must include a test that the frozen tables reject writes.

OUT OF SCOPE: any screen (Today, Intake, Jobs, Deadlines and the rest), the client portal, the driver
page's UI, the scheduler (WP-6), roles (WP-2 is done), public site.

SAFETY: never connect to production. Synthetic names only. Never commit secrets or real data.

HANDOFF: branches build/wp-3a-read-paths, build/wp-3b-driver-tokens, build/wp-3c-drop-shipments; one draft
PR each, from .github/pull_request_template.md, with a "Model map" section listing what moved where, and a
"Rollback" line for each migration.

```

---

## 7. Outlines for later packages (full prompts written when the previous one merges)

- **WP-2 Roles (full prompt in section 6).** One migration mapping administrator and portal_admin to admin, coordinator to staff, removing finance_read_only from every RLS array, regenerating types; tests per role per table. Then the People & access screen (board PortalPeople.jpg); role changes go through one RPC and are audited.
- **WP-3 Model consolidation.** Move readiness capabilities and client access onto jobs and movements, freeze shipments* (revoke writes), keep movement_access as the only driver token, drop the others after a read audit. Two PRs: read paths first, drops second.
- **WP-4 Staff shell.** Sidebar plus navy strip, the shared NavStrip + Lanes + RankedList + DetailPanel pattern, then Today (PortalBC), Intake (PortalIntake), Jobs (PortalShipments) and Deadlines (CDeadlines). Add any missing read views and commands first.
- **WP-5 Dispatch and driver.** Board PortalDispatch and DriverJob. Dispatch stays locked until readiness is met; sign-off for admin and ops_controller only (invariant 3). The driver page is mobile-first and works offline with a queued proof of delivery.
- **WP-6 Enquiries and scheduler.** Owner, backup, stage and first_reply_due_at fields; a 5-minute Cloudflare Cron Trigger (or pg_cron) calling escalation and the outbox claimers; then the screen from board PortalEnquiries.
- **WP-7 Director view.** Board PortalDirector: the "No owner" column, escalation timers that match the scheduler, no write actions except reassign.
- **WP-8 Client portal.** Structured client_requests (AR-08), projections only, ETA shown only with a named confirmer; then boards ClientHome, ClientRequest, ClientShipment, ClientTeam.
