# Notifications — draft

Status: Draft references for later batch review. No UI has been implemented.

## References

- Critical alert selected for review: [desktop v2](workspace-notification-alert-open-desktop-draft-v2.png), [mobile](workspace-notification-alert-open-mobile-draft-v1.png).
- Portal acknowledgement result: [desktop](workspace-notification-alert-acknowledged-desktop-draft-v1.png), [mobile](workspace-notification-alert-acknowledged-mobile-draft-v1.png).
- Delivery failures and escalation gaps: [desktop](workspace-notification-delivery-escalation-desktop-draft-v1.png), [mobile](workspace-notification-delivery-escalation-mobile-draft-v1.png).
- Director duty roster and admin schedule forms: [desktop](workspace-notification-duty-roster-desktop-draft-v1.png), [mobile](workspace-notification-duty-roster-mobile-draft-v1.png).
- Empty view: [desktop](workspace-notification-empty-desktop-draft-v1.png), [mobile](workspace-notification-empty-mobile-draft-v1.png).
- Load failure with retry: [desktop](workspace-notification-error-desktop-draft-v1.png), [mobile](workspace-notification-error-mobile-draft-v1.png).

## Mobbin patterns

- [Better Stack — resolve an incident](https://mobbin.com/flows/fc2ba92b-4783-43da-92c7-8acf4f16a080): separate review of current state, explicit acknowledgement, and visible result. Dynamic Solvents acknowledgement confirms only the portal record; it does not resolve the alert or confirm email delivery.
- [AirOps — inbox](https://mobbin.com/flows/f93ab7e5-6eff-4952-b5af-fc16246ec34e): compact needs-review list and selected-item detail. Keep alert data limited to fields the page receives.

## Verified rules and design decisions

- Every staff member may view critical alerts and acknowledge an open alert. Keep the exact safety notice: “Email acceptance is separate from staff acknowledgement. Continue phone escalation for urgent issues during the pilot.”
- GET returns alert title, severity, status, acknowledgement due time, acknowledgement time, escalation level and shipment ID; no creation timeline or status history is returned. Do not add a fabricated event timeline.
- Outbox records can be failed, dead-letter, or processing and include attempts and provider error text. The API exposes no retry action; do not offer one. Escalation issues include the alert reference, level and reason only.
- Duty rows include director membership and start/end. A missing future duty row means escalation to a director cannot be delivered.
- Schedule duty and record absence are intended for Administrator/Portal Administrator only because the POST API uses `requirePortalAdmin`. The current page incorrectly includes Director/manager in its `isAdmin` condition; correct this during implementation.
- Source list references use synthetic names and data. Current AAL2 and organization scoping remain in force. Keep the user's notification data separate from public email delivery semantics.
- Add loading skeletons, stable retry on GET failure, disabled/reviewed command states, and network recovery in implementation; they are not represented by the current page. Schedule mutation failure should preserve the selected member and entered period, and must not imply a save.

## Remaining states

Alert acknowledgement network failure and version conflict; schedule/absence validation, save success, failure and permission-denied views remain to be designed. The generated empty/error references are initial layout drafts and must be reviewed for exact copy and state behavior.
