# Source row rejection saved — Director/manager lock

Status: Approved and locked on 2026-09-26 after the user approved the desktop and mobile references, with a filled blue `Open linked job` primary action on both. This locks the successful rejection outcome only; retry and conflict recovery remain separate designs.

## Approved references

- [Desktop](workspace-source-row-rejection-saved-desktop-v1.png)
- [Mobile](workspace-source-row-rejection-saved-mobile-v1.png)

## Locked purpose and hierarchy

Confirm that the incoming row was rejected, while the existing row remains the current match linked to the job. Keep report status, scan result, conflict count, and rejected count distinct. Preserve access to the original scanned PDF and review history, with direct actions to the linked job and source report.

The report remains in `Review` because other rows still need review. A clean scan is a separate security result. Rejection affects only the incoming row; it does not unlink or replace the current match. Record that the reason was saved without displaying invented reason text, reviewer identity, or an exact rejection timestamp.

Raw source markers remain unverified report values. They do not establish movement facts, work evidence, readiness, or deadlines.

## Synthetic example

All displayed data are synthetic: report `NAVIS_25SEP_2026.pdf`, container `DSYN9988776`, terminal `NGQURA`, vessel visit `VIS-SYN-3001`, and job `DS-SYN-2051`. The current match remains `NAVIS_24SEP_2026.pdf`; the rejected incoming row is `NAVIS_25SEP_2026.pdf`. The example row values match the approved conflict review: `Yard` / `Departed`, `BLOCK RELEASE` / `RELEASED`, and `2026-Sep-27` / `--no time`.

## Mobbin-derived interaction rules

- [Deel — Rejecting a candidate](https://mobbin.com/flows/2d768076-16fa-4a83-be71-877b23645e8a): keep the rejection outcome attached to the affected record and make its consequence explicit.
- [HubSpot — Import completed](https://mobbin.com/screens/b68eafc6-ec63-462e-ba3f-79847c8add11) and [Podia — Import completed](https://mobbin.com/screens/e640034f-bf57-4907-913a-79515da345ca): pair visible success with affected data and a clear next action.
- [Contractbook — Import completed with review results](https://mobbin.com/screens/6d027ce8-06bd-4c34-9d69-e468f26f327b): preserve access to the reviewed file and results.
- [Xero — Reconciling a transaction](https://mobbin.com/flows/20b6281b-32f0-4804-bc8e-25776092fa94): make the completed decision feel settled.

These references inform interaction patterns only. Dynamic Solvents terminology, source-review rules, role permissions, and visual identity take precedence.

## Strict visual rule

Match the approved Director/manager shell, Sources active state, no top-right profile, soft rectangular corners, restrained green success confirmation, and blue `Open linked job` primary button. Keep `Back to source report` secondary and outlined. Show the previous current match still linked and the incoming row rejected. Preserve separate report `Review`, scan-clean, conflict, and rejected indicators, the reviewed PDF action, review-history summary, and unverified raw-marker note. Any materially different role, state, or viewport needs its own approved reference before implementation.

Product UI implementation remains deferred until every required page and state has been approved.
