# Enquiries — Staff assigned-only queue draft

**Status:** Desktop and mobile references approved and locked. Canonical images and interaction rules are in [`../approved/workspace-enquiries-staff-assigned-queue-lock.md`](../approved/workspace-enquiries-staff-assigned-queue-lock.md). Product UI implementation remains deferred.

## References

- [Desktop assigned-only queue](workspace-enquiries-staff-assigned-queue-desktop-draft-v1.png)
- [Mobile assigned-only queue](workspace-enquiries-staff-assigned-queue-mobile-draft-v1.png)
- [Approved Administrator triage queue](../approved/workspace-enquiries-admin-lock.md)
- [Approved workspace navigation rules](../approved/REFERENCE-INDEX.md)

## Audience and purpose

This queue is for ordinary staff and shows only enquiries assigned to the signed-in staff member. It makes the next follow-up easy to scan, supports search and status tabs, and offers a direct route into the selected enquiry. The selected record is a queue preview; a full staff detail view and its later status actions remain to be designed.

The role-scoped sidebar includes Overview, Operational tools, Enquiries, Sources, Fleet visibility, Notifications, Settings, and Account security. It omits administrator-only destinations and the owner filter because the queue is already scoped to the signed-in staff member.

All records are synthetic. The selected enquiry keeps the original requester message separate from the submitted request details. Use clean field labels without repeated “(from requester)” or “(requested)” qualifiers; section headings and one concise reviewer note communicate source and verification status.

## Mobbin findings applied

- [Intercom — Filtering and sorting inbox](https://mobbin.com/flows/6211d06a-abe1-4112-92c9-a37a676704f4): the inbox makes status segments and sort controls easy to scan. Adapted to Open, Awaiting customer, and Closed tabs, with soonest follow-up first.
- [Front — Assigning a conversation](https://mobbin.com/flows/349bfcd8-375a-406a-a39a-92342a3249b5): an assigned conversation stays connected to its owner and current state. Adapted to concise status, owner, and follow-up metadata on the selected enquiry.
- [Zendesk — Agent view](https://mobbin.com/flows/55da343c-a551-4127-b724-a6dbef6932fc): queue rows and record context work together for support staff. Adapted to the desktop split view and a list-first mobile view.

These references inform interaction patterns only. Dynamic Solvents permissions, terminology, workflow, and visual identity remain authoritative; Zoho is not the sole design reference.

## Approval record

The user approved and locked the desktop and mobile queue references. The full selected-enquiry detail and its status actions are a separate view to design next. Empty, loading, failed-load, and retry states remain to be designed before implementation.
