# Source row rejection saved — Director/manager draft

Status: Approved and locked on 2026-09-26 after the user approved both views and selected the filled blue `Open linked job` primary button. The desktop and mobile draft images are retained here; approved copies and binding visual rules are in [the lock record](../approved/workspace-source-row-rejection-saved-lock.md). Product UI implementation remains deferred until every required view and state is approved.

## Draft references

- [Desktop draft](workspace-source-row-rejection-saved-desktop-draft-v1.png)
- [Mobile draft](workspace-source-row-rejection-saved-mobile-draft-v1.png)

## Purpose and audience

Confirm the successful rejection, identify the affected incoming row, preserve the existing current match, and offer a direct next step to the linked job or report. This concept shows the Director/manager shell. Rejection permissions and other role-specific navigation variants need their own designs.

## Outcome and data limits

- Only incoming row `NAVIS_25SEP_2026.pdf` becomes rejected. The existing match `NAVIS_24SEP_2026.pdf` remains current and linked to job `DS-SYN-2051`.
- The report remains `Review` while other rows need review. `Scan clean`, `0 conflicts`, and `1 rejected` remain separate facts.
- Keep the original scanned PDF accessible and record that the rejection reason was saved in review history. Do not display invented reason text, reviewer identity, or rejection timestamp.
- Raw values are the previously approved synthetic comparison: `Yard` / `Departed`, `BLOCK RELEASE` / `RELEASED`, and `2026-Sep-27` / `--no time`. Label source markers unverified; they do not establish movement facts, work evidence, readiness, or a deadline.
- Shared synthetic context is container `DSYN9988776`, terminal `NGQURA`, vessel visit `VIS-SYN-3001`, and job `DS-SYN-2051`.

## Mobbin research and applied patterns

- [Deel — Rejecting a candidate](https://mobbin.com/flows/2d768076-16fa-4a83-be71-877b23645e8a): keep the rejected entity and decision consequence connected through the result.
- [HubSpot — Import completed](https://mobbin.com/screens/b68eafc6-ec63-462e-ba3f-79847c8add11) and [Podia — Import completed](https://mobbin.com/screens/e640034f-bf57-4907-913a-79515da345ca): make completion visible beside affected records and a next action.
- [Contractbook — Import completed with review results](https://mobbin.com/screens/6d027ce8-06bd-4c34-9d69-e468f26f327b): retain access to the reviewed file and its results after completion.
- [Xero — Reconciling a transaction](https://mobbin.com/flows/20b6281b-32f0-4804-bc8e-25776092fa94): present the completed decision as settled.

These references inform interaction patterns only. Dynamic Solvents terminology, source-review rules, role permissions, and visual identity take precedence.

## Review focus

The approved desktop success message says the previous file remains linked and the incoming file was rejected. Both views use a filled blue `Open linked job` action, selected by the user. The report counts, source markers, review-history summary, and next actions are part of the binding reference. A materially different role, state, or viewport needs a separate reference.
