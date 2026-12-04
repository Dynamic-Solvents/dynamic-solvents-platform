# Source correction saved — Director/manager draft

Status: The Director/manager correction-saved outcome was approved and locked on 2026-09-26. The desktop and mobile concept files are retained here; approved copies and binding visual rules are in [the lock record](../approved/workspace-source-correction-saved-lock.md). Product UI implementation remains deferred until every required view and state is approved.

## Draft references

- [Desktop draft](workspace-source-correction-saved-desktop-draft-v1.png)
- [Mobile draft](workspace-source-correction-saved-mobile-draft-v1.png)

## Purpose and audience

This is the success state after a Director/manager corrects a matched source row. It confirms that the incoming row is now the current match, keeps the previous match in review history, and offers a next step to the linked job or source report.

## Screen behavior and data limits

- The example uses synthetic report `NAVIS_25SEP_2026.pdf`, container `DSYN9988776`, terminal `NGQURA`, vessel visit `VIS-SYN-3001`, and job `DS-SYN-2051`.
- The incoming row is now the current matched source row. Its raw status `Departed`, raw hold `RELEASED`, and raw last-free marker `--no time` remain unverified report values. The success state must not imply that they are verified movement facts, work evidence, readiness, or deadlines.
- The single conflict is resolved, so the report shows `0 conflicts`. The report itself remains in `Review` because other rows may still need review.
- The previous match, `NAVIS_24SEP_2026.pdf`, is retained as superseded in review history; it is not deleted.
- Show that the correction reason was saved to review history and identify the synthetic reviewer role. Do not invent the submitted reason or a correction timestamp.
- Keep the original scanned PDF available. The amber note repeats that movement facts are reviewed separately.
- `Open linked job` is the primary next action. `Back to source report` returns to source-row work.

## Mobbin research and applied patterns

References were inspected across multiple products; they inform the result and next-step patterns only. Dynamic Solvents terminology, data, permissions, and identity remain authoritative.

- [Attio — Resolving issues during import](https://mobbin.com/flows/535a7828-5915-47a2-b782-c6bfd708adc0): keep an import issue connected to the row-resolution context.
- [Xero — Reconciling a transaction](https://mobbin.com/flows/20b6281b-32f0-4804-bc8e-25782233fa94): make a completed reconciliation visibly settled.
- [HubSpot — Import completed](https://mobbin.com/screens/b68eafc6-ec63-462e-ba3f-79847c8add11) and [Podia — Import completed](https://mobbin.com/screens/e640034f-bf57-4907-913a-79515da345ca): pair success with the affected data and a direct next action.
- [Contractbook — Import completed with review results](https://mobbin.com/screens/6d027ce8-06bd-4c34-9d69-e468f26f327b): keep the imported file and review path visible after completion.

## Scope still open

The manager correction form is approved and locked; this saved outcome is still a draft. Rejection reason and completion, controller access limits, stale/newer-observation and network errors, Administrator and portal-administrator navigation variants, no-match, fact verification, revisions, upload/scan, and other source-report states still need their own references.

## Visual rule

If approved, match the images' Director/manager shell, Sources active state, no top-right profile, responsive hierarchy, green saved state, neutral raw values, retained superseded row, audit context, original-PDF action, amber unverified-marker note, and linked-job/report actions. A materially different role, state, or viewport needs a separate approved reference before implementation.
