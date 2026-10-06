# Source rejection network retry — Director/manager lock

Status: Approved and locked on 2026-09-26 after the user approved the desktop and mobile references. This state covers a known network failure before the request reaches the server; version conflicts and ambiguous responses remain separate recovery designs.

## Approved references

- [Desktop](workspace-source-row-rejection-retry-desktop-v1.png)
- [Mobile](workspace-source-row-rejection-retry-mobile-v1.png)

## Locked purpose and behavior

Explain that the rejection request did not reach the server and no decision was recorded. The incoming row remains in conflict, the existing row remains current and linked to the job, and the entered reason stays in the form. After the failed request settles, offer `Retry rejection` and `Return to conflict review`.

Keep the original scanned PDF accessible. The report remains `Review`, scan clean, with one conflict. Raw source values remain unverified and do not establish movement facts, work evidence, readiness, or deadlines.

The example reason `Values differ from the current match.` is illustrative only. The product must preserve and retry the member's actual entry, without replacing it with fixed or invented wording. A version conflict must refresh the record and require a fresh review instead of using this retry state.

## Synthetic example

All displayed data are synthetic: report `NAVIS_25SEP_2026.pdf`, container `DSYN9988776`, terminal `NGQURA`, vessel visit `VIS-SYN-3001`, and job `DS-SYN-2051`. The current row remains `NAVIS_24SEP_2026.pdf`; the incoming row remains conflicted in `NAVIS_25SEP_2026.pdf`.

## Mobbin-derived interaction rules

- [Threads — Retry after an error](https://mobbin.com/flows/93b54f64-e46c-41fa-a462-658e2af39d68): pair a settled error with a direct retry action.
- [QuickBooks — Uploading a document](https://mobbin.com/flows/014f9d54-addd-41be-8190-723d3c288764): keep the surrounding form context visible when an attachment operation fails so users can recover without losing work.
- [Coda — Submitting a form](https://mobbin.com/flows/0b0a5b51-13f1-4355-aa74-fd5db3eaf85d): preserve form context through submission and present completion as a distinct state.

These references inform recovery patterns only. Dynamic Solvents terminology, source-review rules, role permissions, and visual identity take precedence.

## Strict visual rule

Match the approved Director/manager shell, Sources active state, no top-right profile, soft rectangular corners, and the settled red-tinted error banner. Keep the row in `Conflict`, preserve the current match, show the retained reason, and provide the red `Retry rejection` action plus outlined return action. Maintain the raw-marker warning and direct PDF access. Do not show a loading state, rejection success, invented reviewer, or event timestamp. Any materially different role, state, or viewport needs its own approved reference before implementation.

Product UI implementation remains deferred until every required page and state has been approved.
