# Enquiry assignment and follow-up — design notes

**Status:** Desktop and mobile references approved and locked on 2026-09-25. Canonical images and interaction rules are in [`../approved/workspace-enquiry-assignment-lock.md`](../approved/workspace-enquiry-assignment-lock.md). Product UI implementation remains deferred.

## References

- [Desktop assignment concept](workspace-enquiry-assignment-desktop-draft-v1.png)
- [Mobile assignment concept](workspace-enquiry-assignment-mobile-draft-v1.png)
- [Approved Administrator Enquiries overview](../approved/workspace-enquiries-admin-lock.md)
- [Approved workspace shell](../approved/REFERENCE-INDEX.md)

## Audience and purpose

This is the Administrator's focused review step after opening a new enquiry. The staff member checks the requester-provided message and requested job details, chooses an eligible owner, and sets a required future follow-up time before saving the assignment. The optional private team note is not customer-visible. Choosing an owner in the control does not assign the enquiry; the blue primary action commits the owner, follow-up time, and note together.

Use synthetic content only. Keep submitted collection, delivery, cargo, service, and preferred dates marked as requester-provided. Do not turn those values into verified instructions, create a job from this screen, or add a risk score or unverified deadline. The mobile concept stacks the same information in review order and pins the primary action at the bottom.

Keep the “New” chip soft pale green with navy text, matching the approved Enquiries overview. Preserve the pale-yellow note panel and the exact label “Private team note (optional)” so the internal note stays distinct from requester content.

## Mobbin research and applied patterns

The assignment concept draws on support and shared-inbox flows as well as CRM references; Zoho CRM is not the sole reference.

- [Front — Assigning a conversation](https://mobbin.com/flows/349bfcd8-375a-406a-a39a-92342a3249b5): the conversation stays in view while the agent opens an owner picker. Adapted as an explicit assignee field within the review form; the owner change is not committed until the primary action.
- [Front — Snooze date and time picker](https://mobbin.com/screens/570723aa-6d10-4a00-935b-7ecb459c46a5): scheduling is an explicit date-and-time decision. Adapted to the required next follow-up date and time, shown together rather than hidden behind a generic reminder shortcut.
- [Intercom — Adding a note](https://mobbin.com/flows/23b8bc9d-1c91-40fa-b9cb-31c53c59aa3d): internal notes use a distinct note composer. Adapted as a separately labelled, locked private-team-note area, visually separated from the requester message.
- [Intercom — Snooze date and time picker](https://mobbin.com/screens/60778106-fa33-4231-95a2-ce3362d8ff06): custom scheduling exposes a concrete date and time selection. This supports showing both values and the SAST timezone in the form.
- [Zendesk — Agent view](https://mobbin.com/flows/55da343c-a551-4127-b724-a6dbef6932fc): the message and record properties remain in one coordinated work surface. Adapted to the desktop's side-by-side request review and assignment form.
- [Zoho CRM — Lead detail](https://mobbin.com/screens/63d66f6d-354a-4dd8-a64d-14209a9955e5): contact identity and related details are organized for scanning. Used only as a secondary reference for requester and request detail grouping.

These flows inform interaction patterns only. Dynamic Solvents' terminology, permissions, visual identity, and evidence rules remain authoritative.

## Follow-on states to design before implementation

- Show validation, saving, network failure/retry, and version-conflict refresh as separate states.
- The assignment-saved confirmation is approved and locked separately in [`../approved/workspace-enquiry-assignment-success-lock.md`](../approved/workspace-enquiry-assignment-success-lock.md).
- The approved interaction rules and the meaning of Cancel are recorded in the assignment lock document.

### Assignment saved confirmation — approved

- [Desktop concept](workspace-enquiry-assignment-success-desktop-draft-v1.png)
- [Mobile concept](workspace-enquiry-assignment-success-mobile-draft-v1.png)

The saved state keeps the selected enquiry in view, confirms the `assigned` status, and displays the owner and persisted next follow-up. This follows the completed-assignment feedback in [Front's conversation assignment flow](https://mobbin.com/flows/349bfcd8-375a-406a-a39a-92342a3249b5). The empty private note is omitted; if a note was entered, its visibility stays staff-only. Request details use clean field names without repeated parenthetical qualifiers; the section heading and reviewer note communicate their source and status.

## Approval record

The user approved the desktop and mobile references. Their canonical copies are in `approved/`; implementation remains deferred until the remaining in-scope pages and states are designed and locked.
