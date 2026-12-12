# Dynamic Solvents platform: agent guide

Read this file, then only the files your task needs. Keep context small: grep for what you need instead of opening whole docs, and never read the files under "Don't read whole" below.

## Stack and commands

Next 16 + React 19 on vinext (Cloudflare Workers), Supabase (Postgres, Auth, Storage, RLS), Drizzle, Node >=22.13. `README.md` is the original starter's and out of date; ignore it.

- `npm run dev` / `npm run build` / `npm run lint` / `npm run typecheck`
- `npm test` (domain, driver, ui, ds, rendered), `npm run test:phase-gates`, `npm run test:coverage` (lib/operations at 80%)
- `npm run gen:types` after enum changes; `npm run db:generate` after schema changes

## Layout

- `app/` routes: public pages, `operations/` (staff), `portal/` and `client/` (clients), `driver/[token]`, `ds/` (Tideline design system), `api/`
- `lib/` domain logic (`domain/` generated enums and types, `operations/`, `security/`, `supabase/`)
- `supabase/migrations`, `supabase/tests`, `supabase/functions`; `scripts/` workers; `tests/`

## Hard rules

1. Writes go through command RPCs that check the actor's role and write `audit_events`. No direct table writes from the app.
2. Staff reads use RLS with the user's JWT. Client reads go only through client-safe projections, scoped to their own organisation. Internal records never reach a client query.
3. Roles and statuses come from the generated enum (`admin`, `director`, `ops_controller`, `staff`, `driver`, `client_admin`, `client_viewer`).
4. Email/SMS are outbox rows, never acknowledgement. A deadline without a confirmed hour stays "time unknown". Parser output is only a suggestion until a person verifies it and the scan is clean.
5. Never commit secrets or real customer, shipment, staff or driver data. Use the fictional cast (Harbourline Fresh, WO-20xx, A. Jacobs, L. Mokoena).
6. Never deploy or change production settings, environment values or vendor accounts.
7. Never skip, delete or weaken a test to get green.
8. One piece of work = one branch and one draft PR, under about 800 changed lines, body from `.github/pull_request_template.md`. Lint, test and build pass before it leaves draft. Claude or Codex may squash-merge once every check is green on the exact head commit and there are no conflicts. Anything touching production, migrations, secrets or vendor settings still waits for the owner.
9. A decision the docs don't give: stop and ask (write **QUESTION:** in the PR). Changing an AR or D decision needs the owner.
10. UI: matches the board, motion removed under `prefers-reduced-motion`, visible focus, AA contrast, 44 px touch targets.

## Read on demand (only when the task touches it)

| Need | File |
| --- | --- |
| Architecture, AR decisions, routes, the 8 invariants | `docs/architecture/ARCHITECTURE.md` |
| Roles, work-package loop, review checklist | `docs/architecture/BUILD-HARNESS.md` |
| Design decisions (D-028 to D-034), tokens, motion | `docs/design/tideline/DIRECTION.md`, `MOTION.md` |
| Board images for a screen | `docs/design/tideline/screens/<area>/` (open one at a time) |
| Product requirements | `docs/product/operations-prd.md` |
| Security and POPIA controls | `docs/portal-security-and-popia.md`, `docs/security/ci-security-gates.md` |
| Release and deployment | `docs/release/` |

## Don't read whole

`package-lock.json`, `docs/media/generated-assets*.json`, `app/legal/legal-copy.json`, `docs/design/tideline/evidence/**` (screenshots and Lighthouse JSON), `media-masters/`, `public/media/`, `docs/project-source/`. Grep them or ask for the one entry you need.
