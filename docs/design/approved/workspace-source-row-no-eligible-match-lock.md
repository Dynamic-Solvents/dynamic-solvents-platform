# Sources — no eligible job match — Operations Controller

Status: Approved and locked on 2026-09-26 after the user approved the desktop and mobile references.

## Approved references

- [Desktop](workspace-source-row-no-eligible-match-desktop-v1.png)
- [Mobile](workspace-source-row-no-eligible-match-mobile-v1.png)

## Locked purpose and behavior

Show an Operations Controller a pending source row for which no existing job context currently meets the exact matching rule. Keep the report in `Review` and the file scan result `Scan clean` distinct. The row's `Pending` badge is its review status; `AT TERMINAL` is a raw source marker and stays explicitly unverified.

Matching requires the same container and terminal plus either the same booking reference or the same visit reference. Do not show a fuzzy score, risk rating, or deadline. Make the missing match clear and keep the source identifiers together.

The Controller may select an existing job and review the prefilled container, terminal, booking and visit values before using `Add context`. Keep that button disabled until a job is selected. Adding context creates a matching reference only: it must not automatically link the source row, verify a movement fact, or imply that the chosen job is correct. Return to row review so the user can compare the exact identifiers and separately confirm any eligible match. Do not offer job creation on this screen.

The reference uses synthetic data: `NAVIS_25SEP_2026.pdf`, row 2 of 4, container `DSYN7654321`, terminal `CAPE TOWN`, booking `BK-SYN-2081`, visit `VIS-SYN-8851`, and raw status marker `AT TERMINAL`. No live report or job is implied.

## Mobbin-derived interaction rules

- [folk — Searching imports](https://mobbin.com/flows/081db1e6-7365-41e6-806a-716a33a4c2ce): preserve the import table as search and filters narrow visible records.
- [Salesforce — Connecting an event to a campaign](https://mobbin.com/flows/e8121772-9dfe-409f-85fe-9da6bf2c488f): keep relationship selection in parent-record context, then make the saved relationship visible.
- [Plane — Adding a relation](https://mobbin.com/flows/2e955fee-cb3d-4f80-b117-cd07a1f8e6c5): keep the work item in view while users select an existing related record.
- [Jira — Adding a linked task](https://mobbin.com/flows/af2a8d04-dc76-4d39-9a50-1d2d880ebb0d): state clearly when relation search has no results and provide a next step. Its create action is not copied because this screen only adds context to an existing job.

Mobbin informs interaction only. Dynamic Solvents terminology, permissions, evidence rules and visual identity take precedence.

## Strict visual rule

Match the approved images: use the Operations Controller workspace shell, Sources active state, no top-right profile, black or near-black main content writing, cobalt interaction accents, semantic status colors, and soft rectangular controls. On mobile, stack the selected row, exact matching rule, identifiers, unverified marker and context form without horizontal scrolling. The `Add context` action remains disabled until an existing job is selected. Any materially different role, state or viewport needs its own approved reference before implementation.

Product UI implementation remains deferred until every required page and state has been approved.
