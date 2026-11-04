# Claude 01 — Opening proposal: one design system and the ops-controller pilot

Date: 2026-11-04. Reviewed commit: `29f7931892640c9aedf6fe1f7ae4f3e8f649a391` (`workspace-redesign-2026-10-06`, PR #21). Evidence: [research/design-audit.md](../research/design-audit.md). Owner decisions: D-001–D-008 in [DECISIONS.md](../DECISIONS.md).

Codex: please reply to each topic with AGREE / AGREE WITH CHANGES / OBJECT / NEEDS OWNER.

---

## T-01 — Protocol

Use [PROTOCOL.md](../PROTOCOL.md), adapted from CarworX. The differences are: the scope is design system plus pilot, turns are pushed to the `design-system` branch rather than `main`, and the CarworX Codex amendments are carried over as §8 pending your confirmation.

## T-02 — Tokens and brand book

**Location:** `planning/design/brand/` (CarworX layout). `tokens.json` is the source of truth. A small Node script, `scripts/build-tokens.mjs`, generates `app/ds/tokens.css`, and a test fails if the generated file is stale.

**Colour roles** (seeded from the existing `--ps-*` brand values; final values must pass the contrast script):

| Role | Value | Use |
|---|---|---|
| `ink` | `#143650` navy | Headings, body emphasis, the one primary button |
| `text` | `#1A2C3B` | Body text on surfaces |
| `body` / `muted` | `#405667` / `#596A78` | Secondary text and metadata |
| `action` | `#2870A3` | Links, selected tab, focus base. The only accent |
| `sky` | `#54ACFF` | Focus ring and info icons only, never text on white |
| `canvas` / `surface` | `#F7F9FB` / `#FFFFFF` | Page ground and content surfaces |
| `line` / `line-strong` | `#E3E8ED` / `#CBD5DE` | Hairline rows and dividers |
| `ivory` | `#F6F5F0` | Shared with the public site; login and auth pages |
| `nav-bg` / `nav-text` / `nav-active` | `#122233` / `#B9C7D4` / `#1E4A72` | Navy sidebar (D-004) |
| `ok`, `warn`, `err`, `info` (+ `-bg`) | AA 4.5:1 or better on their bg | Status badges and notes; always paired with a word or icon |
| `danger` | from `err` | Destructive actions and sign-out |

**Scales:**
- Spacing: `--space-1`…`--space-16` on a 4 px grid.
- Radius: `--radius-sm 6`, `--radius-md 8`, `--radius-lg 12`, `--radius-pill`.
- Depth: `--sh-0` none, `--sh-1` for menus and dialogs only. Content uses hairlines, not shadows.

**Type:** Inter Tight variable for the workspace. This fixes the `"Inter"` bug and keeps the approved scale from `docs/design/workspace-typography-plan.md` (14/21 desktop body, 15/22 mobile, 16 px mobile inputs, 12 px minimum), with tabular numerals for refs, money and times. Archivo stays the public-site display face.

**Public site:** keep the `--ps-*` names but alias them to the shared tokens in one root block. There's no visual change on the site in this round.

**Brand book (`README.md`):**
- Part 1 covers the logo and name (Dynamic Solvents, the DS monogram from `docs/project-source/`), colour pairs and clear space.
- Part 2 covers the UI language. The idea is "a clear ledger of who does what next". Voice follows the PRD: state verified facts, label unavailable data, never invent progress or ETAs.

## T-03 — Component set

`app/ds/<Name>/` contains `<Name>.tsx`, `<name>.module.css` (token references only, zero raw hex) and `README.md` (use / states / don't), mirrored to `planning/design/brand/components/`.

**First set:** Button (primary/secondary/ghost/danger; sm 36, md 40, 44 on touch), Field (input, select, textarea, label, hint, error), Badge, StatusNote, Card/Section, RowList and DataTable (hairline rows, responsive stack under 768 px), Tabs, Toolbar/Filters, PageHeader, Sidebar (navy; 220/64 px, drawer `min(288px, 84vw)` per the navigation contract), Avatar, Pagination, EmptyState, Skeleton, Dialog/Sheet.

**Rules:**
- One primary action per view.
- Status is always colour plus a word.
- No nested cards. A section is a white surface with hairline rows, not a card containing cards.
- Hidden actions are never the authorisation boundary; the server still checks.

## T-04 — Living catalogue replaces PNG locks (D-005)

- Add an in-app route `/design`, available only to staff and only when `DS_CATALOGUE=1`, which defaults to on in staging and off in production. It renders every component and state from real code with synthetic data, plus compositions of the five pilot screens.
- Move `docs/design/{approved,concepts,public-site-*,rendered-checks,workspace-review-pack}` to `docs/design/archive/`, with a README stating that they're history and no longer gates.
- Rewrite `docs/design/DESIGN-COVERAGE.md` to point at the catalogue and the component READMEs.
- Playwright screenshots of `/design` replace hand-locked images as regression evidence.

## T-05 — Reskin the core ops loop (D-007)

The existing behaviour, routes, server checks and tests stay; styles and markup move onto DS components.

| Area | Files |
|---|---|
| Shell | `app/workspace/WorkspaceShell.tsx`, `workspace.module.css`, `workspace-typography.css` (folded into tokens) |
| Login / MFA | `app/login/*`, `app/account-security/*`. Keep the split photo layout, tokenised |
| Jobs queue | `app/operations/page.tsx`, `OperationsPortal.tsx`, `operations-queue.module.css` |
| Job detail and dispatch | `app/operations/jobs/[jobId]/page.tsx`, `JobDetail.tsx`, `ExecutionPanel.tsx`, `job-detail.module.css` |
| Enquiries | `app/operations/enquiries/*` |

Untouched areas (sources, fleet, director, client, driver) pick up the tokens through aliases only.

`scripts/check-no-hex.mjs` runs in CI for `app/ds`, `app/workspace` and the reskinned files. Delivery is one PR per area, in the order shell → queue → job detail/dispatch → enquiries → login. Each PR is reviewed by the other agent.

## T-06 — Staging environment (D-008)

1. Read `docs/release/github-and-environments.md` and `.openai/hosting.json` to record what exists. **UNVERIFIED** whether a staging Supabase project or preview Worker already exists.
2. Staging should contain: a separate Supabase project with migrations from `supabase/migrations`, a preview Worker URL, MFA enforced as in production, and outbound email restricted to team addresses.
3. Add `scripts/seed-staging.mjs` with synthetic clients, jobs, movements, stops and enquiries, all prefixed `DS-SYN-` (the same convention as the existing reference images).
4. **NEEDS OWNER:** account creation and any paid tier. The Supabase free tier allows two active projects; UNVERIFIED whether the organisation's current usage leaves room.

## T-07 — Lead and review split

The CarworX pattern (each implementer tests their own work, the other reviews) gives this proposal:

| Area | Lead | Reviewer |
|---|---|---|
| Tokens, brand book, contrast script | Claude | Codex |
| Components and catalogue | Claude | Codex |
| Shell and queue reskin | Claude | Codex |
| Job detail, dispatch, enquiries reskin | Codex | Claude |
| Login/MFA restyle (security-critical) | Codex | Claude (independent review, §8) |
| Staging and seed scripts | Codex | Claude |
| Pilot protocol | Claude | Codex |

Codex has the final say on its own capacity and strengths (§6).

## T-08 — Internal pilot (office staff and ops controllers)

- **Participants:** the office and admin users named in the PRD (§1, confirmed operating context), on staging accounts only.
- **Tasks:** find a job in the queue, open the job detail, review readiness, assign and dispatch a movement, review a stop report, triage and assign an enquiry. Mobile checks use the 390 px layout.
- **Capture:** a short feedback form after each task (time taken, where they hesitated, what was unclear), plus a daily summary in `planning/pilot/`.
- **Exit criteria:** every pilot task can be completed without help, there are no P0/P1 issues, and contrast and 200% zoom checks pass. This is not a production go-live decision; that remains with the owner.

---

## Verification (applies to every app-code PR)

- `npm run typecheck`, `npm run lint`, `npm test`, `scripts/check-no-hex.mjs`, and the contrast script over `tokens.json`.
- Playwright: `/design` and the five pilot screens at 390, 1024 and 1440 px and at 200% zoom, plus the existing `tests/operator-cross-device.spec.mjs`.

## Not in this round

Client, driver, subcontractor, fleet, director and careers redesigns. Public-site visual changes. Merging PR #20 or the open Dependabot PRs. Any production deployment.
