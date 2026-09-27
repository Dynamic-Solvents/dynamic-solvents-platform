# Source reports overview — Operations Controller lock

Status: Approved and locked on 2026-09-25 after the user approved the desktop and mobile concepts. This locks the overview only; uploaded-report review, matching, verification, and recovery states remain open.

## Approved references

- [Desktop](workspace-sources-overview-desktop-v1.png)
- [Mobile](workspace-sources-overview-mobile-v1.png)

## Locked purpose and hierarchy

The `/operations/sources` overview gives an Operations Controller a concise list of recent uploaded source reports and rows requiring attention. Each item keeps report identity, upload time, scan state, extraction count, unresolved row count, and the `Review rows` action together. On mobile, report information stacks into touch-friendly cards rather than a squeezed desktop table.

Show the automatic Navis feed as `Disabled` and explain that manual PDF upload is the current intake path. A `Scan clean` indicator is a file-scan result only; it does not assert that source values are verified or affect job readiness. Keep raw terminal data distinct from verified movement facts and operational readiness.

The Operations Controller can upload and review source reports and record verified facts. Do not expose fact revocation or Staff Access in this role's view. Preserve role-specific navigation visibility.

## Synthetic examples

All displayed filenames, timestamps, and counts are synthetic. The locked concept uses two sample reports with six rows to resolve: four rows (three pending and one conflict) in the 25 Sep 2026 sample, and two pending rows in the 24 Sep 2026 sample. No live Navis connection or verified source fact is implied.

## Mobbin-derived interaction rules

- Separate the overview from a focused upload/mapping/review flow. Show report status and next action in the overview.
- In row review, pair source values with matching context and evidence before committing a match or a verified fact.
- Keep confirmation explicit for consequential import or verification actions and show a visible saved result.
- Preserve Dynamic Solvents terminology, role rules, and visual identity; Mobbin references inform interaction patterns only.

The patterns were informed by [HubSpot Importing a file](https://mobbin.com/flows/76a881cf-e903-4eaf-bb60-f7a779cd06c2), [Attio Importing a CSV](https://mobbin.com/flows/2c5ec636-6d46-416e-b798-ae09d51881c3), [AirOps Importing a file](https://mobbin.com/flows/ac5f9ffc-1236-4aea-8ae9-0341fbaab55f), [Vanta Reports](https://mobbin.com/screens/01d6b455-320c-41c9-9b03-8e56579e89e0), and [Better Stack Resolved incidents](https://mobbin.com/screens/acb885f3-2a0c-46b6-832d-593c00ae6045).

## Strict visual rule

Match the approved images' Operations Controller shell, Sources active state, responsive hierarchy, pale canvas, navy text, cobalt actions, green scan-clean indicator, thin blue outlines, and soft rectangular corners. Keep the mobile navigation closed in this page state and do not add a top-right profile. A materially different role, state, or viewport needs a separately approved reference before implementation.

All records are synthetic. Product UI implementation remains deferred until every required page and state has been approved.
