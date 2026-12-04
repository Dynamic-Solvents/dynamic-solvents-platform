# Enquiries — Staff assigned enquiry detail draft

**Status:** Desktop and mobile references approved and locked. Canonical images and interaction rules are in [`../approved/workspace-enquiries-staff-detail-lock.md`](../approved/workspace-enquiries-staff-detail-lock.md). Product UI implementation remains deferred.

## References

- [Desktop detail concept](workspace-enquiries-staff-detail-desktop-draft-v1.png)
- [Mobile detail concept](workspace-enquiries-staff-detail-mobile-draft-v1.png)
- [Approved Staff assigned-only queue](../approved/workspace-enquiries-staff-assigned-queue-lock.md)
- [Approved workspace references](../approved/REFERENCE-INDEX.md)

## Audience and purpose

This is the full detail reached when a Staff member opens an enquiry assigned to them. It keeps the submitted request, current owner and follow-up, activity history, and permitted progress actions together so the member can review the source before recording an update.

The record is synthetic: Leah Ndlovu at Atlas Fresh Produce, “Reefer transport from Durban to Midrand”, assigned to Sam Lee. The original message and submitted request details remain distinct. Use plain field labels without repeated “(from requester)” or “(requested)” qualifiers; one reviewer note says submitted details must be confirmed before becoming job instructions.

## Interaction and permission rules

- Show the existing `Assigned` status, Sam Lee as current owner, and the persisted follow-up of 26 Sep 2026 at 12:00 SAST separately from the editable next follow-up field.
- Staff may record an internal note, mark their assigned enquiry in progress, or set it to awaiting customer. They cannot assign or reassign enquiries, close or reopen them, or convert them to jobs. Keep those controls out of this view.
- Updating status requires a future next-follow-up time. A note is optional for in-progress and required for awaiting-customer updates. Notes remain staff-only.
- Saving updates internal enquiry records and history; it does not send a message to the requester. Do not include a customer-reply composer or send button.
- Desktop uses the regular Staff navigation and a two-column detail/action layout. Mobile keeps the same review order in a vertical scroll and pins “Save update” at the bottom without covering the form.
- Network failure, stale-version conflict, validation, and empty history states remain separate designs before implementation.

## Mobbin patterns applied

- [Plain — Ticket detail](https://mobbin.com/screens/202affe5-f31b-468b-80ae-bbee4cb2c299): keeps the customer conversation, record properties, and activity together. Adapted to a distinct original-message section, plain request fields, and a concise history.
- [Zendesk — Agent ticket detail](https://mobbin.com/screens/a5855ce7-b82b-4d19-b206-4842759e7d75): separates conversation context from requester details and status controls. Adapted to the staff-only detail and update panel; its customer-reply composer is not included.
- [Outseta — Support case detail](https://mobbin.com/screens/72e602fd-7379-4ed9-b2bc-be744c420566): surfaces case status, assignee, and chronological actions together. Adapted to the current-assignment summary and history.

These references inform usability only. Dynamic Solvents permissions, terminology, data, and visual identity remain authoritative.
