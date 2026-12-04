# Enquiries — Assigned-only queue, Staff lock

Status: Approved and locked on 2026-09-25 after the user approved the desktop and mobile references.

## Approved references

- [Desktop](workspace-enquiries-staff-assigned-queue-desktop-v1.png)
- [Mobile](workspace-enquiries-staff-assigned-queue-mobile-v1.png)

## Purpose and audience

This is the queue for ordinary staff. It lists only enquiries assigned to the signed-in staff member and helps them find the next follow-up. All visible records are synthetic.

## Locked layout and copy

- On desktop, keep the assigned-only list and a concise selected-enquiry preview together in a split view. The “Open enquiry” action leads to the separate full detail view.
- On mobile, show a list-first queue. Selecting a row opens its detail view while the shared workspace navigation remains available through the menu.
- Provide Open, Awaiting customer, and Closed status tabs, search by subject/requester/company, and sort by soonest next follow-up.
- Show each row's subject, requester and company, current status, and next follow-up. Do not add an owner filter to an already assigned-only queue.
- In the selected preview, keep the original message separate from request details. Use plain field labels without repeated “(from requester)” or “(requested)” qualifiers; the section heading and concise reviewer note explain source and verification status.
- Show only the ordinary staff navigation: Overview, Operational tools, Enquiries, Sources, Fleet visibility, Notifications, Settings, and Account security. Omit administrator-only destinations and triage controls.
- Preserve the approved Dynamic Solvents workspace shell, desktop sidebar and mobile menu, soft rectangular controls, footer profile, and solid red sign-out action. Do not add a top-right profile.

## Locked interaction rules

- Staff see only enquiries assigned to their active membership. The queue does not expose owner reassignment or administrator triage settings.
- The default Open tab includes work that is assigned or in progress. Awaiting customer and Closed filter their matching statuses.
- Sort active work by the next follow-up time, soonest first. Do not invent risk scores or deadlines.
- Selecting a row exposes the record preview on desktop and opens the full detail on mobile. “Open enquiry” opens that same full detail from desktop.
- The full detail and its status actions are designed separately. This queue does not expose actions that ordinary staff cannot perform.
- Empty, loading, error, and retry states remain to be designed separately.

## Mobbin interaction references

- [Intercom — Filtering and sorting inbox](https://mobbin.com/flows/6211d06a-abe1-4112-92c9-a37a676704f4) informed the status segments and follow-up-first sorting.
- [Front — Assigning a conversation](https://mobbin.com/flows/349bfcd8-375a-406a-a39a-92342a3249b5) informed keeping ownership and current state visible in queue context.
- [Zendesk — Agent view](https://mobbin.com/flows/55da343c-a551-4127-b724-a6dbef6932fc) informed the linked queue-and-record work surface.

Mobbin patterns inform usability only. Dynamic Solvents terminology, roles, workflow, and visual identity remain authoritative.
