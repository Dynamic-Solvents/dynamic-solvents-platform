# Operational tools overview — Operations Controller draft

**Status:** Historical concept notes. Approved references and binding rules are in [`../approved/workspace-operational-tools-controller-lock.md`](../approved/workspace-operational-tools-controller-lock.md); implementation remains deferred.

## References

- [Desktop concept](workspace-operational-tools-controller-desktop-draft-v1.png)
- [Mobile concept](workspace-operational-tools-controller-mobile-draft-v1.png)
- [Approved workspace shell and visual direction](../approved/REFERENCE-INDEX.md)

## Audience and purpose

This is the `/operations/tools` overview for an Operations Controller. It routes the staff member to the operational work that can be done here: review submitted work, manage movement execution, manage private job documents, and manage client access. The Administrator/portal administrator Staff Access panel is intentionally absent from this role view and needs its own permission-specific review.

All job identifiers and activity examples are synthetic. The “Needs your attention” area puts reviewable work before general management links; the work-area cards keep the underlying task groups distinct.

## Mobbin findings applied

- [Google Workspace Admin — Home](https://mobbin.com/flows/90a890c5-e5fd-4920-a65f-a81642cb66a0): staged checklist tasks expose a clear next action at the point of need. Adapted as a concise review list before the broader destinations.
- [Google Workspace Admin — Adding a user](https://mobbin.com/flows/9fca12d6-5b26-4944-ba9d-a949560db5b2): the flow makes a change through a focused form and then makes completion visible in the users list. This supports keeping consequential edits behind a dedicated destination rather than embedding every form in the overview.
- [Squarespace — Content & Memberships](https://mobbin.com/screens/832bf878-b38c-49f8-9ba3-26e63f5fb818): distinct work areas are grouped into clear cards and sections. Adapted to movement execution, documents, and client access.
- [Google Workspace Admin — Users](https://mobbin.com/screens/c7e98dbc-32a0-4f57-8cef-3659ebfc0899): task affordances sit near relevant records, while the main list remains scannable. Adapted to row-level “Review” actions.

The product’s existing terms, role permissions, brand shell, and evidence-based status labels take precedence over the reference products.

## Approval record

The user approved and locked both references on 2026-09-25. The page overview does not lock its destination pages or the separate Administrator/portal administrator Staff Access view.

No application code has been changed for this concept.
