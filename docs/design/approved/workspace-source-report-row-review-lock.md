# Source report row review — Operations Controller lock

Status: Approved and locked on 2026-09-26 after the user approved the desktop and mobile references. This locks the pending-row review state only. Conflict/no-match handling and action outcomes remain separate designs.

## Approved references

- [Desktop](workspace-source-report-row-review-desktop-v1.png)
- [Mobile](workspace-source-report-row-review-mobile-v1.png)

## Locked purpose and hierarchy

Open a focused report review from `Review rows`. Keep the report status, scan status, extraction and review counts visible above the selected row. On desktop, place the unresolved-row list beside the selected-row evidence. On mobile, use a row selector and a stacked field comparison without horizontal scrolling.

Compare the source row and candidate job context by container, terminal, booking reference, and visit reference. A candidate is eligible only when container and terminal match and at least one of booking or visit matches. Show the values themselves and a concise explanation; do not show a fuzzy score.

Keep raw status, hold, and last-free markers isolated in an amber `Unverified source markers` block. A source marker is not a verified fact, deadline, or readiness signal. Explain that matching links the row to the job only; movement facts are verified separately. Provide a direct action to open the original scanned PDF without inventing page anchors or extracted snippets.

The primary action is `Confirm match to [job]`. `More actions` contains `Reject row` and `Mark duplicate`; those actions require their own reviewed reason/confirmation states before implementation. A saved match is a separate success state and is not shown in this reference.

## Role and data constraints

This is the Operations Controller view. Source-row review and matching do not create a verified movement fact. Fact verification is a separate role-gated action; fact revocation is not available to this role. Keep the source report's `Review` state and the file scan's `Scan clean` result independent.

All identifiers, markers, counts, and dates shown are synthetic. The example is report `NAVIS_25SEP_2026.pdf`, 42 extracted rows, four needing review (three pending and one conflict), with a pending row compared to job `DS-SYN-2048`.

## Mobbin-derived interaction rules

- Keep an issue queue and its selected record state visible together.
- Compare source values with the proposed existing record before a match.
- Make the effect of confirmation explicit and keep the source document accessible.
- Keep error resolution and saved outcomes in focused states.

References inspected: [Attio import issue resolution](https://mobbin.com/flows/535a7828-5915-47a2-b782-c6bfd708adc0), [QuickBooks receipt match confirmation](https://mobbin.com/screens/334f26ae-abac-42c0-83c2-693ddff76421), [Revolut Business receipt matching](https://mobbin.com/screens/1180d5ee-a7bc-45f2-bb0f-03a09b51859a), [Xero reconciliation](https://mobbin.com/screens/d434009d-5eba-4d42-833b-19e97f3d1fa7), and [Pipedrive file detail](https://mobbin.com/flows/041cbcfd-0a61-451e-995a-8c5d09713f26). Product terminology, permissions, and identity take precedence.

## Strict visual rule

Match the approved images' Operations Controller shell, Sources active state, no top-right profile, responsive row/evidence hierarchy, soft rectangular controls, and distinct report, scan, match, and unverified-marker states. Any materially different role, state, or viewport needs its own approved reference before implementation.

Product UI implementation remains deferred until every required page and state has been approved.
