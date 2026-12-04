# Source row rejection reason — Director/manager draft

Status: The Director/manager rejection-reason view was approved and locked on 2026-09-26. The desktop and mobile concept files are retained here; approved copies and binding visual rules are in [the lock record](../approved/workspace-source-row-rejection-reason-lock.md). Product UI implementation remains deferred until every required view and state is approved.

## Draft references

- [Desktop draft](workspace-source-row-rejection-reason-desktop-draft-v1.png)
- [Mobile draft](workspace-source-row-rejection-reason-mobile-draft-v1.png)

## Purpose and audience

This separate reason step follows `Keep current match and reject this incoming row` from the source-conflict review. The page demonstrates the Director/manager navigation variant. Rejection is permitted for `administrator`, `director_manager`, `portal_admin`, and `operations_controller`; their other navigation variants need separate references.

## Rejection behavior and data limits

- The current match stays linked to job `DS-SYN-2051`. Only the incoming row from `NAVIS_25SEP_2026.pdf` is marked rejected after submission; cancellation records no decision.
- The reason is required, at least 3 characters, and recorded in review history. The correction form's 10-character requirement does not apply to rejection.
- Rejection is available only while the row is pending or conflicted and its report is in `Review` with a clean scan.
- The incoming raw status `Departed`, raw hold `RELEASED`, and raw last-free marker `--no time` remain unverified source values, not movement facts, work evidence, readiness, or deadlines. Rejection does not verify facts.
- All record values are synthetic. The current row is `NAVIS_24SEP_2026.pdf`; the incoming row is `NAVIS_25SEP_2026.pdf`; container `DSYN9988776`, terminal `NGQURA`, visit `VIS-SYN-3001`, and job `DS-SYN-2051` are shared context.

## Mobbin research and applied patterns

References were inspected across multiple products. Their explicit decision, reason, and context patterns inform this screen; Dynamic Solvents rules and terminology remain authoritative.

- [Juicebox — Rejecting a profile](https://mobbin.com/flows/812595c8-425c-4513-b6e0-f8e02f7a78ab): keep the entity being reviewed visible alongside the rejection reason and submit decision.
- [Deel — Rejecting a candidate](https://mobbin.com/flows/2d768076-16fa-4a83-be71-877b23645e8a): state the consequence, preserve candidate context, and separate cancel from reject.
- [Airwallex — Reason for resubmission](https://mobbin.com/screens/388fbbc8-1e58-4a8b-b3ba-8619ada8e349): keep the affected request visible while entering a required rationale.

## Scope still open

The rejection-reason screen is approved and locked. The saved rejected-row outcome is the next draft; rejection retry/conflict errors and other source states still need separate references. The Director/manager conflict form and correction-saved outcome are also approved and locked.

## Visual rule

Match the images' Director/manager shell, Sources active state, no top-right profile, responsive value comparison, neutral raw values with `Changed` badges, separate unverified-data warning, clearly stated effect on the current match, three-character reason minimum, disabled reject action until valid input, and clear cancel path. Keep the reject action red without glow and preserve the workspace's soft rectangular corners. A materially different role, state, or viewport needs a separate approved reference before implementation.
