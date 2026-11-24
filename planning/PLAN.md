# PLAN — Dynamic Solvents design system and ops-controller pilot

**State:** consolidated by Claude (Claude 03) and **reviewed and signed off by Codex** in [Codex 03](codex/03-plan-review.md). Awaiting **explicit owner build approval**. No application code starts before that approval.
**Branch:** `design-system`, cut from PR #21 `workspace-redesign-2026-10-06` (D-006).
**Application baseline:** `29f7931892640c9aedf6fe1f7ae4f3e8f649a391`.
**Sources:** [Claude 01](claude/01-opening-proposal.md), [Codex 01](codex/01-reply.md), [Claude 02](claude/02-reply.md), [Codex 02](codex/02-reply.md), [Claude 03](claude/03-reply.md), and [DECISIONS](DECISIONS.md) D-001 to D-016. If this plan and a decision disagree, the decision wins.

## 1. Goal

> **2026-11-24 — visual direction superseded.** The look described here (Ledger + navy) is replaced by **Studio** (D-018 to D-027, [Claude 05](claude/05-studio-direction.md)). The method, slices, gates and behaviour rules below still apply. Where a colour, sidebar or type value here conflicts with D-018 to D-027, the newer decision wins.


Give Dynamic Solvents one design system that is clear and clean (D-001), built the CarworX way:
- tokens and our own components, with no UI library (D-002)
- one brand foundation shared with the public site (D-003)
- a Ledger content area with a navy sidebar (D-004)
- a living catalogue in place of the PNG locks (D-005)

Apply it to the core ops loop, then run an internal pilot with office staff and ops controllers on isolated staging (D-007, D-008).

## 2. Delivery slices

| # | Slice | Lead → reviewer | Exit gate |
|---|---|---|---|
| 1 | **Foundation.** `planning/design/brand/tokens.json` generates `app/ds/tokens.css`. The `site` group is byte-equal to the `app/public-site.css` baseline, and the workspace roles are separate. Inter Tight is scoped to `.ds-workspace`. Add scripts for token freshness, site-value equality, contrast and no-hex. Write the brand book README. | Claude → Codex | Site equality, unchanged deferred-area fonts, and contrast pairs all pass |
| 2 | **Minimal components and catalogue.** The ten D-012 components, each with its own README. `/design` sits behind `DS_CATALOGUE=1` plus the staff, session and MFA guards, and uses synthetic fixtures (D-013). | Claude → Codex | 404 when the flag is unset; auth is enforced; focus is visible in screenshots and backed by assertions |
| 3 | **Shell and Jobs queue** reskin, per §4. | Claude → Codex | **Review stop for the owner and Codex** before expanding |
| 4 | Job detail and dispatch | Codex → Claude | Existing readiness, dispatch and submission behaviour and tests unchanged |
| 5 | Enquiries | Codex → Claude | Same |
| 6 | Login/MFA restyle | Codex → Claude | Independent security review (D-009) |
| 7 | Full pilot catalogue; image-reference inventory and archive index; staging, fixtures and stubs; pilot protocol | Claude: catalogue, archive, protocol. Codex: staging and seeds. | Owner approves staging, any spend and the invitations |

**Preserved throughout (D-016):**
- routes and server permissions
- next-action and readiness logic
- submission recovery and its wording
- `FILTER_KEYS` (`view`, `status`, `owner`, `q`, `page`, `pageSize`), pagination and `returnTo`

No new statuses, APIs, persistence or database changes. Deferred areas (sources, fleet, director, client, driver) get compatible aliases but no redesign.

## 3. Foundations (D-011; values superseded by D-019, D-021, D-022)

**Colours: workspace roles**

| Role | Value |
|---|---|
| ink | `#143650` |
| action | `#2870A3` |
| sky | `#54ACFF` (dark surfaces only; never focus or text on light) |
| canvas | `#F7F9FB` |
| surface | `#FFFFFF` |
| line | `#E3E8ED` |
| body | `#405667` |
| muted | `#596A78` |
| nav-bg | `#122233` |
| nav-text | `#B9C7D4` |
| nav-active | `#1E4A72` |
| ok / warn / err | foreground and background pairs at ≥ 4.5:1 |

**Colours: site group.** Copied unchanged from the baseline, for example `line #DCE3E8`. The only values shared with the workspace are `ink`, `action` and `ivory #F6F5F0`, because they are already identical.

**States.** For each role, eight states are documented explicitly wherever they apply: rest, hover, active, selected, focus, disabled, invalid, pending.

**Focus.**
- Light surfaces: a 2 px `action` outline with a 2 px offset (5.33:1 on white, 5.05:1 on canvas).
- Navy sidebar: a 2 px white ring, inset 2 px (16.12:1 on `nav-bg`, 9.22:1 on `nav-active`).

These ratios are calculated. Visibility on screen is a build check.

**Type.** Inter Tight variable, using the approved scale in `docs/design/workspace-typography-plan.md`, with tabular numerals for references, money and times.

**Spacing.** A 4 px scale.

## 4. Jobs queue specification

This supersedes the queue specification in Claude 02 and includes the Codex 02 amendments.

### Row content and hierarchy

1. **Job reference** and **client**. Together they form the row's name. The reference uses tabular numerals and semibold, and may wrap when needed while keeping its value and accessible name.
2. **Status.** A text badge from `STATUS_LABELS`. If a status has no label, show the raw status with `_` replaced by spaces. Colour is never the only signal.
3. **Primary owner.**
   - Empty or missing ID: **Unassigned**.
   - Non-empty ID with no matching member: **Owner unavailable**.
4. **Next action.** The output of `nextJobAction(job)`, shown verbatim and in full.
5. **Open job.** An explicit link with the accessible name "Open {job_number}".

**Supporting text.** Service and direction appear as muted secondary text under the client.

**What the queue does not do.** There is no row expansion and no click-anywhere-on-the-row behaviour. The existing job detail page holds the rest of the information.

**Missing fields.** A missing field shows an em dash with visually hidden "Not recorded". The queue never infers progress or readiness.

**Long content.** Client names and next actions wrap in full. There is no clamping, no `title`-only fallback, and the page never scrolls sideways.

### Viewports

**Sidebar (all desktop widths).** It always follows the saved collapse preference and the hover/focus preview in `WorkspaceShell`. Width never overrides or rewrites that preference.

**1440 px**
- The content is fluid, up to 1200 px wide.
- The PageHeader has the "Jobs" title on the left. On the right are Refresh (secondary) and New job (primary).
- Below it come the ViewTabs (Open work / All jobs), then one filter row: Search (flexible width), Status, Primary owner and Apply filters.
- Then the result count, the five-column table and pagination.

**1024 px**
- The same table and columns.
- The filters wrap: Search fills line 1; Status, Owner and Apply go on line 2.

**At ≤ 760 px CSS width**, including the 390 px check and 1440 px at 200% browser zoom:
- **Header and navigation.** The sidebar is a drawer. The PageHeader stacks: the title, then the two buttons at full width.
- **Search and filters.**
  - Search stays visible.
  - The Filters disclosure has a clear name with the active-filter count, plus `aria-expanded` and `aria-controls`.
  - Collapsed fields are hidden but stay inside the GET form, so their values are still submitted.
- **Rows.** The table stays a real `<table>` and is restyled as stacked rows using `data-label`. Each row shows, in order:
  1. reference and status
  2. client
  3. service and direction
  4. Owner
  5. Next
  6. a full-width Open job link
- **Pagination.** One row laid out as `minmax(0,1fr) auto minmax(0,1fr)`: Previous, "Page X of Y", Next.

**Spacing and sizes**

| Item | Value |
|---|---|
| Cell padding, desktop | 16 px |
| Vertical padding, mobile | 12 px |
| Space between sections | 24 px |
| Row dividers | 1 px `line` hairlines, no zebra striping |
| Minimum row height | 56 px |
| Minimum touch target | 44 × 44 px |

### Behaviour and states

**Search, views and filters.** These stay a GET form and links using the same keys. Any change resets to page 1. Active filters are listed as text, with a "Clear filters" link.

**Pagination.** Links with `aria-disabled` and `tabIndex=-1` at the ends, plus "Page X of Y".

**Return context.** `returnTo` is kept on every row link and on the create-job redirect.

**Initial load.** The existing "Loading jobs…" message (`role="status"`).

**Refresh (R1).**
- Rows are kept only while a refresh is pending for the same query and the same signed-in context. During that time the region is marked `aria-busy` and the button reads "Refreshing…".
- If the query or context changes, rows are never reused, and the existing guard against late responses stays.
- On success, replace the whole snapshot.
- On failure, clear the rows and show the error state.

**Empty states.** The existing "No open jobs" and "No jobs recorded yet" messages, and their guidance text. "No jobs match these filters" also gets the Clear filters link.

**Load failure.**
- The existing alert and the "Retry loading jobs" button. The jobs API's 503 counts as a whole-request failure.
- Focus after a retry:
  - If the user has moved focus elsewhere, it stays there.
  - Otherwise focus stays on the button they used, if it still exists.
  - If that button disappears, focus moves to the queue heading (`tabIndex=-1`).

**Create job.** Unchanged:
- the fields, `required` and `maxLength`
- "New job" / "Close form" with `aria-expanded`
- the key reset on a 400, the pending "Creating…" state, and failed-save copy that keeps the user's entries
- the unconfirmed-save copy and "Start a new submission", word for word

### Focus order

1. Skip link
2. Sidebar toggle (desktop) or drawer button (mobile)
3. Sidebar links
4. Refresh
5. New job, then the form when it is open
6. ViewTabs
7. Search, then the Filters disclosure (mobile), then Status, Owner, Apply, Clear filters
8. Each row: the job link, then Open job
9. Pagination

The focus rings are as defined in §3.

## 5. Catalogue and PNG retirement (D-005, D-013)

- **What it shows.** Every component and state, plus the pilot screens built from real code with synthetic data.
- **Access.** Behind the flag and the staff/MFA guards. It returns 404 when the flag is unset, and production leaves the flag unset.
- **Archiving the PNGs.** Before anything moves, list every link, script and test that points at an existing image. Then move `docs/design/approved|concepts|public-site-*` to `docs/design/archive/` with an index, update the references, and rewrite `DESIGN-COVERAGE.md` to point at the catalogue.

## 6. Staging (D-014)

**Verified in the repository:**
- an environment isolation document
- `supabase/migrations`
- the npm checks

**Unverified:**
- the staging project
- account capacity
- a preview Worker and its bindings
- credentials
- provider sandbox options

The cost is unknown, and none is proposed.

**Build-time plan:**
- an isolated project, Worker and storage
- rerunnable `DS-SYN-` fixtures and scoped synthetic accounts
- email, notifications, invitations, scheduled jobs, webhooks and integrations disabled or stubbed by default
- never any production data or credentials

## 7. Pilot (D-015)

**Participants.** Office staff and ops controllers on synthetic accounts.

**Tasks.**
- Find and open a job.
- Review readiness.
- Assign and dispatch a movement.
- Review a stop report.
- Triage and assign an enquiry.

**Recorded per attempt.**
- the task and the participant's role and capabilities
- viewport and fixture
- whether it was completed, any assistance, any hesitation, and elapsed time
- linked defects
- the **build SHA and fixture set version**

**Severity.** P0 to P3, as defined by Codex 01. There is no speed target.

**Exit criteria.**
- Every task is completed without help by each relevant role.
- No P0 or P1 defects are open.
- Responsive, contrast, keyboard and 200% zoom checks pass.

Pilot acceptance does **not** authorise a production release.

## 8. Verification gates

Each slice must pass the currently available checks applicable to its changes. Introduce feature-specific checks with their owning slice and retain them for later affected slices. A check for a feature not yet introduced is **pending**, not passed:
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:operator-devices`
- the new token freshness, site equality, contrast and no-hex scripts. These don't exist yet and are **not** claimed to pass.
- existing workflow, filter, pagination, return-context, permission and submission-recovery checks, with no change to business behaviour
- keyboard access and visible focus, contrast, and catalogue/pilot-screen layouts at 390, 1024 and 1440 px and 200% zoom
- catalogue access and disabled-route checks
- compatibility of the public site and of the deferred workspace areas

## 9. Approvals still required from the owner

1. **Build approval for this plan.** It is required before any application code.
2. The review stop after slice 3.
3. The staging project and any paid tier.
4. Staging invitations for the pilot team.
5. Separately, enabling any outbound delivery to real addresses.
