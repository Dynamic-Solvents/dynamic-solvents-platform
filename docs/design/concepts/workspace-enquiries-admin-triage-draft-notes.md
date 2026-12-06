# Enquiries triage inbox — Administrator draft

**Status:** Desktop and mobile overview approved and locked on 2026-09-25. The canonical references are in [`../approved/workspace-enquiries-admin-lock.md`](../approved/workspace-enquiries-admin-lock.md). Product UI implementation remains deferred.

## References

- [Desktop concept](workspace-enquiries-admin-desktop-draft-v1.png)
- [Mobile concept](workspace-enquiries-admin-mobile-draft-v1.png)
- [Approved workspace shell and visual direction](../approved/REFERENCE-INDEX.md)

## Audience and purpose

This is the `/operations/enquiries` queue for an Administrator who can view and triage organization enquiries. The page prioritizes new, unassigned requests and makes the selected request's source information available before assignment. Triage settings are visible to this role.

Ordinary staff are scoped to enquiries assigned to them. That assigned-only view needs its own design. The mobile concept shows the queue; selecting a row opens a focused detail and triage view, which also needs its own reference.

All names, companies, contact details, timestamps, and request content in these concepts are synthetic. Requested service, cargo, collection, delivery, and date values remain clearly marked as information submitted by the requester, not verified job instructions or commitments.

## Mobbin findings applied

- [Zendesk — Agent view flow](https://mobbin.com/flows/55da343c-a551-4127-b724-a6dbef6932fc): the agent workspace keeps a queue and the selected ticket's properties and conversation in a coordinated work surface. Adapted to a desktop queue plus selected enquiry; the mobile queue opens the record separately.
- [Zoho CRM — Lead detail](https://mobbin.com/screens/63d66f6d-354a-4dd8-a64d-14209a9955e5): contact identity and key lead fields stay immediately available, with related detail separated into readable sections. Adapted to requester identity, message, and clearly labelled request details.

The product's permission checks, enquiry terminology, evidence, and existing Dynamic Solvents visual identity take precedence over the references.

## Approval record

The user approved and locked both viewport references, then changed the “New” status chip from soft yellow to soft pale green. The canonical approved images and binding layout, role visibility, and visual rules are in the approved lock document.

## Remaining screens and states

Design the staff assigned-only queue; selected enquiry detail; assignment and follow-up; progress, awaiting-customer and close outcomes; conversion to a draft job; triage settings; and empty, loading, error, retry, conflict, and success states. Keep conversion review separate from the read-only source request and clearly distinguish requested dates from confirmed operational commitments.
