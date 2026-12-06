# Stop completion review — pickup

Status: Approved by the user on 2026-09-25. Product UI implementation remains deferred until all required pages and states are designed and approved.

## Locked references

- [Desktop confirmation](workspace-stop-completion-review-desktop-v1.png).
- [Mobile confirmation](workspace-stop-completion-review-mobile-v1.png).

These references show the final confirmation for Stop 1, Pickup at Synthetic depot, on Movement 1 of `DS-SYN-2048`. The controller has selected the matching verified collection report from Sample driver. Its proof file is clean. The stop changes from Planned to Completed; the movement and job remain open.

## Locked interaction model

- Open this confirmation only after the controller selects an eligible stop and a matching verified report with a clean scan.
- Show the job, movement, stop identity and current-to-resulting stop status in the confirmation. Identify the selected evidence by report kind, review status, submitter, observed/received times and proof filename/scan status.
- Give the controller a distinct `Cancel` action and a clear `Confirm pickup complete` action. Do not submit until the explicit confirmation.
- State the scope beside the action: this completes only the pickup stop; the movement and job remain open. Delivery is next in sequence and still requires its own verified completion report.
- After successful confirmation, update Stop 1 to Completed and keep Movement 1 Dispatched and the job Dispatched. Do not show movement completion, job closure, or a delivery completion action.
- On a version conflict, refresh the record and require a new review before enabling confirmation. During a network error, settle the pending state and offer retry without silently applying the command twice.
- Keep the view specific to the Operations Controller. Preserve the approved side navigation and mobile closed-menu state; do not add a top-right profile.
- Use synthetic sample data only. Do not add a manager exception, ETA, GPS, map, risk score, deadline, or unsupported facts.

## Mobbin comparison

- [Shopify Admin — marking orders as fulfilled](https://mobbin.com/flows/ae31e025-83fa-4b55-9315-8e1ea83dd1c1): use the explicit selected-record → confirmation → visible updated-state rhythm for this consequential action, without copying its customer-notification option.

Treat both images as visual acceptance references. Do not implement product UI until remaining role-specific pages and states are reviewed and locked.
