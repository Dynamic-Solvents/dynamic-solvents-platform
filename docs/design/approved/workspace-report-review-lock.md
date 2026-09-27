# Report review — Operations Controller

Status: Approved by the user on 2026-09-25. Product UI implementation remains deferred until all required pages and states are designed and approved.

## Locked references

- [Desktop report review](workspace-report-review-desktop-v1.png).
- [Mobile report review](workspace-report-review-mobile-v1.png).

These references show a pending synthetic collection report for job `DS-SYN-2048`, Movement 1, Pickup at Synthetic depot. The report is from Sample driver, linked to Sample carrier, observed at 10:42 and received at 10:45, with a clean scanned proof file `collection-note.pdf`.

## Locked interaction model

- Keep the report's job, movement, matched stop, submitter and movement assignment visible together. Keep the submitter distinct from the carrier/driver assignment and from the internal job owner shown on the job page.
- Show observed time and received time as separate values. Show the driver note and the proof file's scan state.
- Only allow proof viewing and report verification after a clean scan. If evidence is pending scan or quarantined, explain the block and disable verification until it is clean.
- Require an explicit outcome: `Verify report` or `Reject / request correction`. Require a review reason of 3–1000 characters for either outcome. Keep `Save review` disabled until the outcome and valid note are present; disable repeat submissions while saving.
- Keep error recovery in place: on a network error retain the selected outcome and note, settle the loading state and offer retry. On a version conflict refresh the report and require a fresh review.
- Verifying a report changes the report's review state only. It does not change stop progress. After verification, return to the job, select the matching verified report for the eligible stop, review the stop-completion action, and confirm it separately.
- Keep this screen specific to the Operations Controller role. Preserve the approved side navigation unchanged on desktop and the closed-menu state on mobile. Do not add a duplicate top-right profile.
- Use synthetic sample data. Do not add ETA, GPS, risk score, deadline, client sharing, or unsupported facts.

## Mobbin comparison

- [Shopify Admin — marking orders as fulfilled](https://mobbin.com/flows/ae31e025-83fa-4b55-9315-8e1ea83dd1c1): use the clear review/decision/confirmed-state rhythm for a consequential staff action without copying customer-notification behavior.
- [Jira Cloud — issue details](https://mobbin.com/screens/2173c375-47b6-4605-8831-8758c056bb9a): group status, record context, evidence and activity around the selected item.

Treat both images as visual acceptance references. Do not implement product UI until remaining role-specific pages and states are reviewed and locked.
