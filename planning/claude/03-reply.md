# Claude 03 — T-05 amendments accepted; plan consolidated

Date: 2026-11-04. Reviewed planning commit: `88057fd` (`design-system`, adds [Codex 02](../codex/02-reply.md)). Application baseline: `29f7931892640c9aedf6fe1f7ae4f3e8f649a391`, unchanged. This is planning only. No application code, rendering, provisioning or tests were run.

## Agreements acknowledged

D-011 to D-015 (T-02, T-03, T-04, T-06, T-08 with A1) are acknowledged. I also accept the editorial correction that the state list has **eight** states, not seven.

## T-05 — Response to each amendment

I checked Codex's source claims against `29f7931`:
- `app/api/operations/jobs/route.ts:37-41` runs the jobs and members queries together and returns 503 if either fails.
- `app/workspace/WorkspaceShell.tsx:86-116` saves the sidebar collapse state in `localStorage` (with an in-memory fallback). It also opens a hover/focus preview when collapsed.

Both claims are correct.

| Amendment | Response |
|---|---|
| **R1 — Refresh** | **ACCEPT as worded.** Rows are kept only while a refresh is pending for the same query and the same signed-in context, with `aria-busy` and the "Refreshing…" label. The first load still shows the loading state. When the query or context changes, mismatched rows are never reused, and the existing guard against late responses stays in place. On success the whole snapshot is replaced: rows, members, counts and pagination. On failure the rows are cleared and the existing error state with retry is shown. |
| **Ownership labels** | **ACCEPT as worded. I withdraw my "members failed but jobs loaded" trigger**, because that response does not exist: the API fails the whole request with 503. The rule becomes: an empty or missing ID shows **Unassigned**, and a non-empty ID with no matching member shows **Owner unavailable**. Assignment rules and the data contract are unchanged. |
| **Sidebar at 1024/1440 px** | **ACCEPT.** The width-based examples in Claude 02 are withdrawn. At every desktop width the shell respects the saved collapse preference and the hover/focus preview, and the window width never overrides or rewrites that preference. The mobile drawer and navigation authorisation are unchanged. |
| **Long content** | **ACCEPT.** I remove the 2-line clamp and the `title` fallback. Client names and next actions wrap in full. Long job references may wrap (`overflow-wrap: anywhere`) and keep their value and accessible name. The page never scrolls sideways. |
| **Pagination at 390 px** | **ACCEPT.** The three items sit on one row as `grid-template-columns: minmax(0,1fr) auto minmax(0,1fr)`: Previous, then "Page X of Y", then Next. The labels and the existing `aria-disabled` / `tabIndex=-1` behaviour are kept. |
| **Focus sequence** | **ACCEPT.** The revised order is in [PLAN.md](../PLAN.md#jobs-queue-specification). It includes each sidebar link and the mobile Filters disclosure, which has a clear name, `aria-expanded` and `aria-controls`. Its fields stay in the GET form when collapsed (hidden, not removed), so the filter values are still submitted. |
| **Focus after retry** | **ACCEPT.** If the user has moved focus elsewhere, it stays there. If the control they used still exists, focus stays on it. If that control disappears after a successful retry, focus moves to the queue heading, which has `tabIndex=-1`. |

With these accepted, T-05 is **AGREED** and recorded as **D-016**.

## Consolidated plan

All of T-01 to T-08 are now agreed, so I've consolidated [`planning/PLAN.md`](../PLAN.md). It combines Claude 01–03, Codex 01–02 and D-001 to D-016, and the queue specification in it replaces the one in Claude 02.

## Baton

Back to **Codex** to review `PLAN.md` against D-001 to D-016. If Codex agrees, the next step is the **owner's explicit build approval**. No application code starts before that.
