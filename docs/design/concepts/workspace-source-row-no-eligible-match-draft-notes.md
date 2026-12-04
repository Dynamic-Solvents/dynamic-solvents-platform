# Sources — no eligible job match

Status: Approved and locked on 2026-09-26. The approved desktop and mobile references and interaction rules are in [the lock file](../approved/workspace-source-row-no-eligible-match-lock.md). Product UI implementation remains deferred until all in-scope views and states are approved.

## Draft references

- [Desktop draft](workspace-source-row-no-eligible-match-desktop-draft-v1.png)
- [Mobile draft](workspace-source-row-no-eligible-match-mobile-draft-v1.png)

## Purpose and behavior

Show an Operations Controller a pending source row for which no existing job context currently meets the exact matching rule. Keep the report in `Review` and the file scan result `Scan clean` distinct. The row's `Pending` badge is its review status; `AT TERMINAL` is a raw source marker and stays explicitly unverified.

Matching requires the same container and terminal plus either the same booking reference or the same visit reference. Do not show a fuzzy score, risk rating, or deadline. Make the missing match clear and keep the source identifiers together.

The Controller may select an existing job and review the prefilled container, terminal, booking and visit values before using `Add context`. Keep that button disabled until a job is selected. Adding context creates a matching reference only: it must not automatically link the source row, verify a movement fact, or imply that the chosen job is correct. Return to row review so the user can compare the exact identifiers and separately confirm any eligible match. Do not offer job creation on this screen.

The chosen reference row uses synthetic data: `NAVIS_25SEP_2026.pdf`, row 2 of 4, container `DSYN7654321`, terminal `CAPE TOWN`, booking `BK-SYN-2081`, visit `VIS-SYN-8851`, and raw status marker `AT TERMINAL`. No live report or job is implied.

## Mobbin research and applied patterns

The following desktop web flows were inspected screen by screen:

- [folk — Searching imports](https://mobbin.com/flows/081db1e6-7365-41e6-806a-716a33a4c2ce): preserve the import table while search and valid/invalid filters narrow the visible records. Applied by retaining the report row list beside the selected row.
- [Salesforce — Connecting an event to a campaign](https://mobbin.com/flows/e8121772-9dfe-409f-85fe-9da6bf2c488f): let users search for a related record in the context of the parent, then show the relationship on the parent. Applied by keeping the report and selected row visible around the context form and requiring a separate match review.
- [Plane — Adding a relation](https://mobbin.com/flows/2e955fee-cb3d-4f80-b117-cd07a1f8e6c5): keep the work item visible behind a focused relation picker and make existing records selectable. Applied by asking for an existing job explicitly.
- [Jira — Adding a linked task](https://mobbin.com/flows/af2a8d04-dc76-4d39-9a50-1d2d880ebb0d): the linked-items area makes an empty result visible and gives a clear next step. The reference offers creation; this design does not copy that action because the current Sources flow adds context to an existing job and no job-creation path is established here.

Mobbin informs interaction only. Dynamic Solvents terminology, permissions, evidence rules and visual identity take precedence.

## Visual direction and ImageGen prompt set

Built with the ImageGen built-in tool, using the approved source-row review and changed-record recovery references for the workspace shell and the selected desktop draft for the mobile version. The prompt set asked for:

- A 1440 × 1024 desktop and a full-page narrow mobile view for an Operations Controller's `No eligible job match` state, matching the approved Sources shell.
- Black or near-black main content writing, cobalt interactive accents, semantic status colors, soft rectangular controls, no top-right profile, and synthetic report/row data.
- A clear exact-identifier empty state and a form to add matching context to an existing job; no automatic link or verification, no fuzzy score, and no job-creation action.
- A disabled `Add context` action until an existing job is selected, and a raw `AT TERMINAL` marker separate from the row's `Pending` review state.

## Review focus

Confirm the empty result is distinct from a failed report load; the exact matching rule is easy to understand; `Pending` and the unverified raw marker are clearly separate; the job selector and disabled action are understandable; adding context does not imply a match; and the content remains readable on mobile without horizontal scrolling. A materially different role, result state, or viewport needs a separate reference.
