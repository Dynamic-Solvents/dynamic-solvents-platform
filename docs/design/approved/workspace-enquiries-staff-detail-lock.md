# Enquiry detail and status update — Staff lock

Status: Approved and locked on 2026-09-25 after the user approved the desktop and mobile references.

## Approved references

- [Desktop](workspace-enquiries-staff-detail-desktop-v1.png)
- [Mobile](workspace-enquiries-staff-detail-mobile-v1.png)

## Purpose and audience

This is the full enquiry detail reached from the Staff assigned-only queue. It lets the assigned Staff member review the submitted request and history, see the current owner and follow-up, and record a permitted status update. All sample records are synthetic.

## Locked layout and copy

- Show the `Assigned` state, requester contact, original message, request details, reviewer note, history, current assignment, and status-update form in that order of attention.
- Keep requester-submitted information distinct from verified job instructions. Use plain field labels without repeated “(from requester)” or “(requested)” qualifiers; retain the concise note: “Requester-provided information; confirm before treating as job instructions.”
- On desktop, use the regular Staff navigation and a two-column layout: request and history in the main column, current assignment and update form in the side column.
- On mobile, use the same review sequence in a vertical scroll, keep the navigation drawer closed, and pin “Save update” at the bottom without covering the form.
- Keep the saved current owner and follow-up visually distinct from the editable next-follow-up fields.
- Preserve the approved Dynamic Solvents workspace shell, soft rectangular corners, footer profile, and solid red sign-out treatment. Do not add a top-right profile or a brand wordmark to the mobile top bar.

## Locked interaction and permission rules

- Staff may record a note, set their assigned enquiry to `In progress`, or set it to `Awaiting customer`. The view does not offer assign/reassign, close/reopen, or convert-to-job actions; those require triage capability.
- Require a future next-follow-up time when changing status. A team note is optional for `In progress` and required for `Awaiting customer`; it stays visible only to staff.
- Saving changes internal enquiry status, follow-up, and history only. It does not send a message to the requester.
- If saving fails, preserve the form values and offer retry. On version conflict, refresh the record and require the staff member to review the current values before retrying.

## Mobbin references

- [Plain — Ticket detail](https://mobbin.com/screens/202affe5-f31b-468b-80ae-bbee4cb2c299) informed keeping the message, record details, and activity together.
- [Zendesk — Agent ticket detail](https://mobbin.com/screens/a5855ce7-b82b-4d19-b206-4842759e7d75) informed separating conversation context from requester details and status controls.
- [Outseta — Support case detail](https://mobbin.com/screens/72e602fd-7379-4ed9-b2bc-be744c420566) informed making assignee, status, and chronological history easy to scan.

These references inform usability only. Dynamic Solvents permissions, terminology, workflow, and visual identity remain authoritative.
