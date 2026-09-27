# Source row rejection reason — Director/manager lock

Status: Approved and locked on 2026-09-26 after the user approved the desktop and mobile references. This locks the rejection-reason form only; the saved rejection outcome and recovery states remain separate designs.

## Approved references

- [Desktop](workspace-source-row-rejection-reason-desktop-v1.png)
- [Mobile](workspace-source-row-rejection-reason-mobile-v1.png)

## Locked purpose and hierarchy

Keep the incoming source row, the current matched row, the linked job, and the consequences of rejection visible while the Director/manager enters a required reason. The current match stays linked. Submitting rejects only the incoming row; cancelling returns without recording a decision.

The reason must contain at least 3 characters and is recorded in review history. Keep the report's `Review` state and clean scan result distinct. Raw source values remain unverified markers and do not become movement facts, work evidence, readiness, or deadlines.

## Synthetic example

All displayed data are synthetic: report `NAVIS_25SEP_2026.pdf`, container `DSYN9988776`, terminal `NGQURA`, vessel visit `VIS-SYN-3001`, and job `DS-SYN-2051`. The current row remains `NAVIS_24SEP_2026.pdf`; the incoming row is `NAVIS_25SEP_2026.pdf`.

## Mobbin-derived interaction rules

- [Juicebox — Rejecting a profile](https://mobbin.com/flows/812595c8-425c-4513-b6e0-f8e02f7a78ab): keep the reviewed entity in context beside the required reason and decision.
- [Deel — Rejecting a candidate](https://mobbin.com/flows/2d768076-16fa-4a83-be71-877b23645e8a): state the consequence and make cancellation distinct from rejection.
- [Airwallex — Reason for resubmission](https://mobbin.com/screens/388fbbc8-1e58-4a8b-b3ba-8619ada8e349): keep the affected record visible while entering the rationale.

These references inform interaction patterns only. Dynamic Solvents terminology, data rules, permissions, and visual identity take precedence.

## Strict visual rule

Match the approved Director/manager shell, Sources active state, no top-right profile, soft rectangular corners, responsive comparison of current and incoming values, neutral raw values with `Changed` badges, and a separate unverified-data note. Clearly state that the current match stays linked and only the incoming row will be rejected. Require a 3-character reason before enabling the red, non-glowing reject action; keep a clear cancel path. Any materially different role, state, or viewport needs its own approved reference before implementation.

Product UI implementation remains deferred until every required page and state has been approved.
