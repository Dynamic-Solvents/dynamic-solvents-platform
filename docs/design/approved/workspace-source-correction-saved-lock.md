# Source correction saved — Director/manager lock

Status: Approved and locked on 2026-09-26 after the user approved the desktop and mobile references. This locks the successful correction outcome only; rejection and recovery outcomes remain separate designs.

## Approved references

- [Desktop](workspace-source-correction-saved-desktop-v1.png)
- [Mobile](workspace-source-correction-saved-mobile-v1.png)

## Locked purpose and hierarchy

Confirm that the manager's correction saved and that the incoming source row is now the current match for the linked job. Keep the report file and status, shared identifiers, current raw row, prior superseded match, correction audit context, and next actions easy to scan. Preserve direct access to the original scanned PDF.

The report shows `0 conflicts` but remains in `Review` while other rows still need review. A clean scan is a separate file-security result. The previous match remains in review history as superseded; it is not deleted. The correction reason is recorded in review history and the correcting member and role are identified without inventing a timestamp or reason text.

Keep raw status `Departed`, raw hold `RELEASED`, and raw last-free marker `--no time` labelled as unverified report markers. The saved correction does not verify movement facts, work evidence, readiness, or deadlines. Direct the reviewer to `Open linked job` or `Back to source report`.

## Synthetic example

All displayed data are synthetic: report `NAVIS_25SEP_2026.pdf`, container `DSYN9988776`, terminal `NGQURA`, vessel visit `VIS-SYN-3001`, and job `DS-SYN-2051`. The incoming row is shown as the current match; `NAVIS_24SEP_2026.pdf` remains as the superseded previous match.

## Mobbin-derived interaction rules

- [Attio — Resolving issues during import](https://mobbin.com/flows/535a7828-5915-47a2-b782-c6bfd708adc0): keep a completed issue connected to its imported record context.
- [Xero — Reconciling a transaction](https://mobbin.com/flows/20b6281b-32f0-4804-bc8e-25776092fa94): make a completed reconciliation visibly settled.
- [HubSpot — Import completed](https://mobbin.com/screens/b68eafc6-ec63-462e-ba3f-79847c8add11) and [Podia — Import completed](https://mobbin.com/screens/e640034f-bf57-4907-913a-79515da345ca): pair the success state with affected data and a clear next action.
- [Contractbook — Import completed with review results](https://mobbin.com/screens/6d027ce8-06bd-4c34-9d69-e468f26f327b): keep the imported file and review path accessible after completion.

These references informed interaction patterns only. Dynamic Solvents terminology, data rules, permissions, and visual identity take precedence.

## Strict visual rule

Match the approved Director/manager shell, Sources active state, no top-right profile, soft rectangular corners, green saved state, report/scan/conflict statuses, neutral raw markers, visible superseded history, correction audit context, amber unverified-data note, scanned-PDF access, and linked-job/report actions. Keep the `Review` status separate from the zero-conflict count. Any materially different role, state, or viewport needs its own approved reference before implementation.

Product UI implementation remains deferred until every required page and state has been approved.
