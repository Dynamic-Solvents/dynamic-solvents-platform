# Pickup completed — Operations Controller

Status: Approved by the user on 2026-09-25. Product UI implementation remains deferred until all required pages and states are designed and approved.

## Locked references

- [Desktop success state](workspace-pickup-completed-desktop-v1.png).
- [Mobile success state](workspace-pickup-completed-mobile-v1.png).

These references show the saved result of completing Stop 1, Pickup at Synthetic depot, for Movement 1 of job `DS-SYN-2048`. The verified collection report is linked to the completed stop. Stop 2, Delivery at Sample receiver, remains Planned and is next in sequence. The movement and job remain open.

## Locked interaction model

- Show a visible success confirmation and update the stop row to `Completed` with its linked `Collection report · Verified` evidence.
- Keep Movement 1 and the job at `Dispatched`; completing a stop does not complete a movement or close a job.
- Keep Delivery at `Planned`. State that its own verified completion report is needed before its progress can be recorded. Do not offer an action that implies delivery or movement completion is available yet.
- Keep the next step visible: review the delivery report when it arrives.
- Preserve separate job owner and movement assignment data, Progress as the selected section, and all locked navigation, profile-placement and button-corner rules.
- Use synthetic sample data only. Do not add ETA, GPS, risk score, deadline, customer notification, or unsupported facts.

## Mobbin comparison

- [Shopify Admin — marking orders as fulfilled](https://mobbin.com/flows/ae31e025-83fa-4b55-9315-8e1ea83dd1c1): show a clear resulting status after confirmation; keep the changed record itself as lasting confirmation rather than relying only on a transient toast.

Treat both images as visual acceptance references. Do not implement product UI until remaining role-specific pages and states are reviewed and locked.
