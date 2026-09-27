# Source conflict review — Director/manager draft

Status: The Director/manager correction view was approved and locked on 2026-09-26. The desktop and mobile concept files are retained here; the approved copies and binding visual rules are in [the lock record](../approved/workspace-source-conflict-review-lock.md). Product UI implementation remains deferred until every required view and state is approved.

## Draft references

- [Desktop draft](workspace-source-conflict-review-desktop-draft-v1.png)
- [Mobile draft](workspace-source-conflict-review-mobile-draft-v1.png)

## Purpose and audience

This is the manager-authorized correction state reached from a `Conflict` row. The example is for a Director/manager, whose role navigation includes External accounts and Director overview and excludes Careers. Administrator and portal administrator can also correct matched source rows, but their sidebar variants still need to be reviewed separately. A controller can inspect a conflict, but cannot replace an existing matched row.

## What creates this conflict

The source review database marks an incoming row `conflict` when a previously matched row exists in the same organization with matching container and terminal plus a matching booking or visit reference, and at least one raw field differs: status, hold, or last-free marker. The screen therefore compares the current matched row with the incoming row and highlights only those changed raw fields.

All sample values are synthetic. The current match is from `NAVIS_24SEP_2026.pdf`; the incoming conflict is in `NAVIS_25SEP_2026.pdf`. Both rows share container `DSYN9988776`, terminal `NGQURA`, visit `VIS-SYN-3001`, and job `DS-SYN-2051`. The changed raw values are status `Yard` → `Departed`, hold `BLOCK RELEASE` → `RELEASED`, and last-free marker `2026-Sep-27` → `--no time`.

## Correction behavior and data limits

- Correction is available to `administrator`, `portal_admin`, and `director_manager`. The designed view shows `director_manager` navigation specifically.
- A correction must point to the current matched row and include a reason of at least 10 characters. The reason is written to review history. The previous row remains as the superseded record; the incoming row becomes the current matched source row only when the correction succeeds.
- Keeping the current match and rejecting the incoming row requires a reason of at least 3 characters. The mobile/desktop secondary action leads to its own reason state; it must not silently reject the row.
- When both report observation timestamps are known and timezone-qualified, the database rejects a correction if the existing observation is newer. Upload timestamps must never be treated as source observation times. The supplied page-based Navis parser preserves its printed report time as raw text without an explicit timezone.
- The current overview endpoint returns only 30 reports, and its current verified-row summary omits old raw markers. A focused correction view must load the referenced prior matched row and its report directly; it must not assume the older row is present in the recent-report payload.
- Keep status, hold, and last-free fields labelled as raw report values. They are not a verified movement fact, work evidence, or a deadline. Correcting a row does not replace the separate fact-verification workflow.

## Mobbin research and applied patterns

References were inspected across multiple products. They inform the comparison and recovery patterns only; Dynamic Solvents data, roles, wording, and identity remain authoritative.

- [ChatGPT — Show changes](https://mobbin.com/flows/1d773ee4-a281-4da9-af47-0ec31b715a27): red/green revision marks make edited text visible in place. Applied as a compact field comparison with changed values highlighted, without copying the editor layout.
- [Mistral — Restoring a version](https://mobbin.com/flows/cece9907-b624-4889-8622-45ae451b8d30): an earlier version is clearly identified and restoration is an explicit action. Applied by naming the current match and incoming row distinctly and making replacement an intentional confirmation.
- [ElevenLabs — Review changes](https://mobbin.com/screens/ff16450b-9de9-4c60-8738-770be8df0a5c): the screen compares a published version to current changes and records a version description. Applied through the required correction reason and manager action.
- [Semrush — Original and new content](https://mobbin.com/screens/ed82aafc-c4dc-442d-87fc-359f7347f940): old and new content stay aligned in parallel columns with distinct choices. Applied as labelled current/incoming records and separate correction/rejection paths.
- [Figma — Compare changes](https://mobbin.com/screens/ebb90bf9-735a-4f5f-968a-8152ff58dde8): current and changed versions remain visible side by side. Applied as a compact old/new field comparison that preserves unchanged identifiers.

## Scope still open

This view covers only a manager's conflict-correction form. Review and lock are still needed for correction confirmation and saved result; reject reason and completion; a controller's no-correction-access state; stale/newer-observation and network errors; Administrator and portal-administrator navigation variants; and no-match, scan failure, revision, and other source-report states.

## Visual rule

Match the images' Director/manager sidebar destinations, Sources active state, no top-right profile, responsive side-by-side-to-stacked value comparison, clear reason requirement, and disabled correction action until valid text is entered. The incoming raw status `Departed` uses a neutral background; its `Changed` badge communicates the difference without giving the raw status extra meaning. Do not present raw values as verified facts or deadlines. A materially different role, state, or viewport needs a separate approved reference before implementation.
