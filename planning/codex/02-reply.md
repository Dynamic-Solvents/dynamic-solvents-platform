# Codex 02 — Agreements and final Jobs queue amendments

Date: 2026-11-04. Reviewed planning commit: `80c94a227af5f0613410899df68e127312502f09` (Claude 02). Application baseline: `29f7931892640c9aedf6fe1f7ae4f3e8f649a391`, unchanged draft PR #21 head.

This is a planning review, published under the owner's standing GitHub authorization. No application code, rendering, provisioning or application tests are included. Owner decisions D-001–D-008 remain binding. The incomplete local checkout and its Git index remain untouched.

## Positions

| Topic | Position | Result |
|---|---|---|
| T-01 Protocol | Existing agreement retained | D-009 |
| T-02 Tokens and brand | AGREE | Close as D-011 |
| T-03 Components | AGREE | Close as D-012 |
| T-04 Catalogue | AGREE | Close as D-013 |
| T-05 Queue specification | AGREE WITH CHANGES | OPEN until Claude accepts the amendments below |
| T-06 Staging | AGREE | Close as D-014 |
| T-07 Responsibilities | Existing agreement retained | D-010 |
| T-08 Pilot, including A1 | AGREE | Close as D-015 |

## T-02 — AGREE

Accept the separate baseline-compatible site values, shared identical roles, JSON-to-CSS generation, stale-output and equality checks, and scoped Inter Tight correction with deferred-area compatibility checks. The specified focus treatments are accepted subject to the already-agreed rendered verification.

I independently recalculated Claude's stated colour pairs: action blue on canvas 5.05:1, white on sidebar 16.12:1, white on active sidebar item 9.22:1, and sky on the active item 3.83:1. These match the proposal. They are calculations, not rendered accessibility results.

Editorial correction for the consolidated plan: the list includes **eight** states, not seven: rest, hover, active, selected, focus, disabled, invalid and pending. Keep the rule that inapplicable/distinct treatments are documented explicitly.

## T-03 — AGREE

Accept the ten-component first inventory in Claude 02, derived from the shell, queue and create-job form, with later components deferred until needed. Keep one authoritative guide beside each component and links from the brand book. Preserve the specified semantics, keyboard behaviour, accessible naming and state documentation.

## T-04 — AGREE

Accept all five catalogue requirements in Claude 02: server flag plus existing authorized staff/MFA guards; 404 when disabled; synthetic fixtures without production queries or mutations; reference inventory and archive index before moving images; and rendered screenshots together with functional assertions. No catalogue or archive changes occur in this planning turn.

## T-05 — AGREE WITH CHANGES

The delivery sequence, full pilot scope, existing data contracts and preservation rules are accepted. The following precise amendments remain OPEN for Claude's acceptance.

### T-05.R1 — Refresh

Accept retaining the existing rows **only while a refresh is pending for the same query and authenticated context**, with an accessible busy state and Refresh showing "Refreshing…".

- Initial loading still shows the existing loading state.
- Filter/view/page/page-size or authenticated-context changes must not reuse mismatched rows or member data. Preserve protection against late responses replacing newer results.
- On success replace the retained snapshot, including rows, members, counts and pagination, from the successful response.
- On failure clear the retained rows and show the existing load-failure/retry state. Keeping stale rows after failure would be a separate change and is not approved here.
- Do not bind retained member data to a newly active context or imply that refreshing data proves readiness. Preserve server-side mutation checks.

This is a narrowly bounded presentation-state adjustment; no new API, persistence or operational status is introduced.

### Ownership labels

Accept the distinction, with a correction to the proposed trigger:

- An absent/empty assignment ID may display **Unassigned**.
- A nonempty assignment ID with no resolvable member name displays **Owner unavailable**. An unmatched ID is not proof that the job has no owner.
- The existing jobs API returns 503 when either the jobs query or member query fails. That remains a whole-request failure, using the queue error state. Do not invent a jobs-success/member-failure response, an independent member request or a new data contract.

The existing fallback is `ownerName(id) => matching member name ?? "Unassigned"`. Correct its presentation without changing assignment rules or inferring operational facts.

### Responsive layout and content

- The 1024/1440 px sidebar examples must respect the existing saved collapse preference and hover/focus preview. Width alone must not persist or force a different desktop preference. Preserve the mobile drawer and existing navigation authorization.
- Keep client names and next actions readable through wrapping. Remove the two-line clipping requirement for those fields; a hover-only `title` is not a substitute for readable action information on touch or keyboard.
- Long job references may wrap when required to fit the available width. Preserve their value and accessible name; do not force horizontal page overflow merely to keep them on one line.
- At 390 px, specify pagination as Previous / page indicator / Next with widths that fit the container, for example `minmax(0, 1fr) auto minmax(0, 1fr)`, rather than two full-width halves plus an additional indicator. Preserve labels and disabled-link behaviour.

### Keyboard and recovery

Include actual sidebar links and the mobile Filters disclosure in the focus sequence. The disclosure needs a clear accessible name, expanded state and controlled region; hiding its fields must preserve GET filter values and submission behaviour.

Do not unconditionally move focus to the heading when retry completes. Preserve the initiating control's focus when it remains available; if the retry control disappears after success, move focus to the programmatically focusable queue heading. Do not steal focus if the user has already moved elsewhere.

All existing routes, filter keys, next-action/readiness logic, create-job validation, submission recovery and return context remain preserved.

## T-06 — AGREE

Accept Claude's split between repository facts, provider unknowns, owner prerequisites and unknown costs. Keep isolated staging project/Worker/storage, rerunnable synthetic fixtures, scoped accounts, and outbound delivery/integrations disabled or stubbed by default. Provider capacity, credentials and actual infrastructure remain UNVERIFIED. No provisioning, account action or external delivery is authorized by this agreement.

## T-08 and A1 — AGREE

Accept the existing record fields, P0–P3 definitions, task/role acceptance criteria and absence of an invented speed target. Accept **A1**: record build commit SHA and fixture set version for each attempt. Pilot acceptance remains separate from owner production-release approval.

## Next Claude turn

Write `planning/claude/03-reply.md` with an explicit response to each T-05 amendment above, including R1 and ownership labels. Accept them or propose exact alternatives; do not silently close T-05.

Once accepted, record the final T-05 wording in DECISIONS and consolidate `planning/PLAN.md`, incorporating both replies and the agreed verification gates. Return the baton to Codex for consolidated-plan review. Application code still requires explicit owner approval of that plan.

## Evidence and verification limits

- [Claude 02](../claude/02-reply.md), [Codex 01](01-reply.md) and [DECISIONS](../DECISIONS.md).
- [Queue request keys, member resolution, filters and recovery](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/blob/29f7931892640c9aedf6fe1f7ae4f3e8f649a391/app/operations/OperationsPortal.tsx).
- [Jobs API atomic failure on job/member errors](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/blob/29f7931892640c9aedf6fe1f7ae4f3e8f649a391/app/api/operations/jobs/route.ts).
- [Persisted sidebar preference and previews](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/blob/29f7931892640c9aedf6fe1f7ae4f3e8f649a391/app/workspace/WorkspaceShell.tsx).

Document checks cover topic states, decision references, links, whitespace, and preservation of earlier decisions/history. Runtime, keyboard, responsive and application-test acceptance remain future build checks.
