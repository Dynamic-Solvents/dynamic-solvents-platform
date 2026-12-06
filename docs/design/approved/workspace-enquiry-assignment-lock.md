# Enquiry assignment and follow-up — Administrator lock

Status: Approved and locked on 2026-09-25 after the user confirmed the desktop/mobile references and selected the “Private team note” wording and soft green “New” status.

## Approved references

- [Desktop](workspace-enquiry-assignment-desktop-v1.png)
- [Mobile](workspace-enquiry-assignment-mobile-v1.png)

## Purpose and audience

This is the Administrator's review step for assigning a new enquiry. Keep the original message and submitted request details visible while the manager selects an owner and next follow-up. This reference uses synthetic records. Group submitted values under a clear request-details heading and keep the reviewer guidance visible; avoid repeating requester qualifiers on every field label. The values are not verified instructions or commitments.

## Locked layout and visual rules

- On desktop, show requester contact, original message, and requested details beside one focused assignment form.
- On mobile, stack the same information in review order, keep the navigation drawer closed, and anchor the primary action at the bottom.
- Keep the “New” status chip and “NEW REQUEST” label soft pale green with navy text; do not add a success icon.
- Keep the note panel pale yellow and label it exactly “Private team note (optional)” with a lock icon and helper text that it is staff-only.
- Preserve the approved role-aware shell, menu control, typography, spacing, soft rectangular corners, footer profile, and red sign-out treatment. Do not add a top-right profile.

## Locked interaction rules

- The visible assignment field lists active internal staff eligible to own enquiries. Existing command validation permits administrator, portal administrator, director manager, operations controller, coordinator, and staff memberships; drivers, subcontractors, and finance-read-only memberships are excluded.
- Require an eligible assignee and a follow-up timestamp later than the current time. Display the date, time, and SAST timezone.
- Selecting an owner only changes the unsaved form. “Assign & set follow-up” commits the assignee, future follow-up, and optional private note together.
- The private note is visible to Dynamic Solvents staff only and is never sent to the requester.
- Cancel returns to the enquiry without saving the form. A successful save updates the enquiry to `assigned` and makes its owner and follow-up visible in the next state.
- Keep validation, saving, network retry, version-conflict refresh, and success feedback as separate states. This lock covers the ready-to-submit form; the approved assignment-saved confirmation is locked separately. Validation, saving, network retry, and version-conflict states still need their own references before implementation.

## Mobbin interaction references

- [Front — Assigning a conversation](https://mobbin.com/flows/349bfcd8-375a-406a-a39a-92342a3249b5) informed an explicit owner choice in the selected-record context.
- [Front — Snooze date and time picker](https://mobbin.com/screens/570723aa-6d10-4a00-935b-7ecb459c46a5) and [Intercom — Snooze date and time picker](https://mobbin.com/screens/60778106-fa33-4231-95a2-ce3362d8ff06) informed the visible date-and-time follow-up control.
- [Intercom — Adding a note](https://mobbin.com/flows/23b8bc9d-1c91-40fa-b9cb-31c53c59aa3d) informed the clearly separated staff-only note area.
- [Zendesk — Agent view](https://mobbin.com/flows/55da343c-a551-4127-b724-a6dbef6932fc) informed keeping the message and record properties together during review.

Mobbin patterns inform usability only. Dynamic Solvents terminology, permissions, data, and visual identity remain authoritative.
