# Job detail — dispatched, report awaiting review

Status: Approved by the user on 2026-09-25. Product UI implementation remains deferred until all required pages and states are designed and approved.

## Locked references

- [Desktop job detail](workspace-job-detail-dispatched-desktop-v1.png).
- [Mobile job detail](workspace-job-detail-dispatched-mobile-v1.png).

These references show synthetic job `DS-SYN-2048` for `Synthetic Client A`, with two movements: one dispatched and one planned. Movement 1 has an assigned sample carrier, two ordered stops, and a collection report awaiting staff review. The sample report has a clean proof scan and shows observed and received times separately.

## Locked interaction model

- Keep the hierarchy explicit: job (transport instruction) → movement (execution and carrier/driver assignment) → ordered stops → submitted reports and supporting evidence.
- Show the job's primary owner separately from each movement's carrier or driver assignment. The job-level `Dispatched` state is accompanied by the movement count summary so it cannot hide the planned sibling movement.
- Show each movement's status and ordered stop progress independently. Later stops remain unavailable until earlier stops are complete.
- A driver report is an observation awaiting staff review; it does not automatically update stop progress. The current primary action is `Review report`.
- Show the report source, movement/stop context, observed time, received time, review state, proof attachment and scan state. A clean scan permits evidence review; quarantined proof cannot be previewed or verified.
- Report verification and stop progress are separate actions. After verification, the controller returns to the movement, selects the matching verified report for the eligible stop, and explicitly confirms stop completion. Never complete a stop as a side effect of verifying a report.
- Keep report review outcomes explicit and reasoned. A later review screen must support `Verify report` and `Reject / request correction`, require a review note, and prevent duplicate submission while saving.
- Keep `Progress` as the default section; `Readiness`, `Charges` and `Documents` remain secondary. Keep internal charges and private source documents in the staff context; do not imply automatic client sharing.
- These views are for the Operations Controller. Driver, client, administrator and director/manager visibility must be designed per role in their own views.
- Preserve the approved side navigation, profile placement, flat red sign-out button, and softened rectangular corner treatment exactly as locked elsewhere. Do not add a top-right profile.
- Use synthetic sample data only. Do not introduce an ETA, live location, risk score, deadline, or unsupported operational fact.

## Mobbin comparison

- [Shopify Admin — marking orders as fulfilled](https://mobbin.com/flows/ae31e025-83fa-4b55-9315-8e1ea83dd1c1): use its explicit selection/review/confirmed-state rhythm for consequential actions; do not copy its customer-notification behavior without a Dynamic Solvents rule.
- [Zoho CRM — workqueue](https://mobbin.com/flows/2d9afba7-69f0-4157-892d-93cf3de859bc): keep work scanning and filters in the queue rather than crowding this detail view.
- [Jira Cloud — issue details](https://mobbin.com/screens/2173c375-47b6-4605-8831-8758c056bb9a): group status, key record properties, evidence and activity around the selected record.

Treat both images as visual acceptance references. Do not implement product UI until the remaining role-specific pages and states are reviewed and locked.
