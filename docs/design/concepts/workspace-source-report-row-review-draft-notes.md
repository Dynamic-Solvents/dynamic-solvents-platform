# Source report row review — Operations Controller draft

Status: Approved and locked on 2026-09-26. The canonical references are in [approved](../approved/workspace-source-report-row-review-lock.md); the images below remain the original concepts. Product UI implementation remains deferred until every required view and state is approved.

## Draft references

- [Desktop draft](workspace-source-report-row-review-desktop-draft-v1.png)
- [Mobile draft](workspace-source-report-row-review-mobile-draft-v1.png)

## Purpose and scope

This is the focused row-review screen opened from `Review rows` on the locked Source reports overview. It shows a pending row and one matching job context. The proposed screen gives the controller the report state, row queue, source values, matching evidence, and the consequence of matching before they confirm. The proposed direct report URL is `/operations/sources/[reportId]`; selecting a different queue row changes the focused row within that report.

The synthetic selected row uses container `DSYN1234567`, terminal `DURBAN`, booking `BK-SYN-2048`, visit `VIS-SYN-8842`, and candidate job `DS-SYN-2048`. Each comparison field is shown on both sides. The candidate note only says which context values match; it does not show a score or imply a verified fact.

The action links the source row to a job. It does not verify a movement fact or change job readiness. Fact verification is a separate operation that requires a movement, a specific fact type, and evidence from the scanned report. The report's `Review` status and `Scan clean` result are shown independently.

## Project data and permission constraints

The existing row model provides container number, terminal code, booking reference, visit reference, raw status, raw hold, raw last-free marker, review state, and an optional linked job. Existing candidate filtering requires container and terminal to match and at least one of booking or visit to match. The screen expresses those actual values directly and does not invent fuzzy matching or confidence scores.

Raw position/status, hold, and last-free values are isolated in an amber unverified-data block. A printed date remains a raw marker, with the source timezone caveat where applicable; it is not presented as a deadline or readiness signal. The original scanned PDF is available through an `Open scanned PDF` action. The current data model does not supply extracted page anchors or snippets, so the concept does not fabricate either.

This example is for an Operations Controller. Active staff roles can review source rows, while creating a verified fact is role-gated separately; fact revocation is not available in this role. Reject and duplicate actions stay in `More actions` and need their own reviewed reason/confirmation states. Conflict resolution, no matching context, rejected rows, upload/scan failures, stale revisions, network recovery, and saved outcomes remain open.

All identifiers, marker values, counts, and dates in these images are synthetic. The selected report shows four rows requiring review (three pending, one conflict) and 42 of 42 rows extracted.

## Mobbin research and applied patterns

References came from several products and categories. They inform the interaction structure only; Dynamic Solvents' data, terminology, permissions and visual identity take precedence.

- [Attio — Resolving issues in an import](https://mobbin.com/flows/535a7828-5915-47a2-b782-c6bfd708adc0): issue rows are grouped by review state and invalid values stay visible beside their corrections. Applied by keeping the pending/conflict queue and selected row state visible together.
- [QuickBooks — Uploaded receipt match confirmation](https://mobbin.com/screens/334f26ae-abac-42c0-83c2-693ddff76421): the confirmation warns when selected transaction totals do not equal the receipt. Applied as an explicit explanation of what the match action will do, without importing financial data or its warning style.
- [Revolut Business — Receipt and matching expense](https://mobbin.com/screens/1180d5ee-a7bc-45f2-bb0f-03a09b51859a): the receipt and candidate expense remain visible side by side with a clear confirmation action. Applied as a side-by-side source-value/job-context comparison; this concept opens the original PDF separately because extracted page coordinates are unavailable.
- [Xero — Find and select matching transactions](https://mobbin.com/screens/d434009d-5eba-4d42-833b-19e97f3d1fa7): the source transaction is distinct from the existing candidate list. Applied as a strict separation between report-row evidence and job matching context.
- [Pipedrive — File detail and import summary](https://mobbin.com/flows/041cbcfd-0a61-451e-995a-8c5d09713f26): summary counts are separated from the imported record list. Applied as a small report summary above the row-level review area.

## Visual rule

If approved, match the images' locked Operations Controller shell, Sources active state, no top-right profile, responsive hierarchy, soft rectangular controls, and the source/target value comparison. Keep `Review`, `Scan clean`, match evidence, and unverified source markers visually distinct. A materially different role, state, or viewport needs a separate approved reference before implementation.
