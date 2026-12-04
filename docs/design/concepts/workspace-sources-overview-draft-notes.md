# Source reports overview — Operations Controller draft

Status: Approved and locked on 2026-09-25. The canonical references are in [approved](../approved/workspace-sources-overview-lock.md); the images below remain the original concepts. Product UI implementation remains deferred until every required view and state is approved.

## Draft references

- [Desktop draft](workspace-sources-overview-desktop-draft-v1.png)
- [Mobile draft](workspace-sources-overview-mobile-draft-v1.png)

## Purpose and hierarchy

This is the `/operations/sources` overview for an Operations Controller. It puts the current intake path and the latest reports needing attention in one scan. Each report shows its upload time, scan state, extraction count, unresolved row count, and a direct “Review rows” action. The mobile layout stacks those facts into touch-friendly cards instead of shrinking a desktop table.

The automatic Navis feed is explicitly shown as **Disabled**. Manual PDF upload is identified as the current intake path. The `Scan clean` badge describes the file scan only; it does not mean extracted source data has been verified or that job readiness changed. Raw terminal markers and unresolved rows remain separate from verified movement facts and operational readiness.

The Operations Controller can review reports and record verified source facts. Fact revocation remains unavailable in this role and is not shown here. Staff Access and administrative actions are outside this controller view.

## Synthetic concept data

Every filename, timestamp and count in the concept is synthetic:

- `NAVIS_25SEP_2026.pdf`, uploaded 25 Sep 2026 at 09:42 SAST: scan clean, 42 of 42 rows extracted, four rows to review (three pending and one conflict).
- `NAVIS_24SEP_2026.pdf`, uploaded 24 Sep 2026 at 08:15 SAST: scan clean, 38 of 38 rows extracted, two pending rows to review.
- The summary totals are two reports and six rows to resolve.

These samples do not assert that a live feed is enabled, that any real report was uploaded, or that a movement fact is verified.

## Mobbin research and applied patterns

References were inspected from more than one product category; Dynamic Solvents terminology, permissions and visual identity take precedence.

- [HubSpot — Importing a file](https://mobbin.com/flows/76a881cf-e903-4eaf-bb60-f7a779cd06c2): the flow has clearly sequenced type, upload, mapping and final-details steps, followed by an import summary. Applied here as a clear boundary between the compact report overview and its focused row-review flow.
- [Attio — Importing a CSV](https://mobbin.com/flows/2c5ec636-6d46-416e-b798-ae09d51881c3): the field-mapping step pairs each source column with an attribute and a visible data preview; starting the import has a separate confirmation. Carry this evidence-first mapping and explicit confirmation into the later report-review screens.
- [AirOps — Importing a file](https://mobbin.com/flows/ac5f9ffc-1236-4aea-8ae9-0341fbaab55f): a focused “Map CSV to Grid” step makes the mapping decision explicit before the resulting rows are shown. This supports keeping row reconciliation in a focused task instead of adding controls to the overview.
- [Vanta — Reports overview](https://mobbin.com/screens/01d6b455-320c-41c9-9b03-8e56579e89e0): the screen groups small status summaries with a clear audit list. Applied as a restrained scan hierarchy, without importing risk scoring or compliance language.
- [Better Stack — Resolved incidents](https://mobbin.com/screens/acb885f3-2a0c-46b6-832d-593c00ae6045): compact filters and a readable record table support finding a specific item. The concept keeps report identity, review state and next action adjacent; it does not copy the dark visual theme.

## Scope still open

This pair designs only the overview. The next view to design after this pair is approved is an individual uploaded report: PDF/scan result, extracted rows, matching context, row-level evidence, pending/conflict resolution, revisions, and a clear saved result. Empty, loading, upload failure, rejected-file, network retry, and stale/conflict states also need their own reviewed designs. Verified-fact creation and its role-gated confirmation should be designed in that sequence; fact revocation needs a separate administrator/manager view.

PDF upload constraints for the future intake view are defined by the existing system: PDF only, up to 10 MB, and held in quarantine while scanning. The report endpoint currently returns the latest 30 reports; overview pagination or older-report navigation remains to be designed if needed.

## Visual rule

If approved, implement to the selected images: retain the approved Operations Controller shell, Sources active state, hidden mobile drawer, no top-right profile, pale workspace, navy text, cobalt action, green clean-scan indicator, thin blue outlines, and soft rectangular corners. Preserve the information order and stacked mobile cards. Any role, state, or viewport that requires a materially different layout needs its own approved reference before implementation.
