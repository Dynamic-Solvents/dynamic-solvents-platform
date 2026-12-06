# Enquiry assignment saved — Administrator lock

Status: Approved and locked on 2026-09-25 following the user's instruction to lock this state and proceed.

## Approved references

- [Desktop success state](workspace-enquiry-assignment-success-desktop-v1.png)
- [Mobile success state](workspace-enquiry-assignment-success-mobile-v1.png)

## Purpose and audience

This is the confirmation shown after an Administrator successfully assigns an enquiry and sets its next follow-up. It uses synthetic records. The state confirms that the command succeeded and shows the persisted owner, follow-up time, and recent activity.

## Locked layout and copy

- Keep the assigned enquiry and its requester message in view with a clear “Assignment saved” confirmation.
- Show the `Assigned` status, owner, saved next follow-up, and recent activity by the acting staff member.
- Keep request values grouped under a clear request-details heading. Use plain field labels without repeated “(requested)” qualifiers; preserve the reviewer note that submitted information must be confirmed before it is treated as job instructions.
- On mobile, keep the same information in a readable vertical sequence and anchor “Back to enquiries” and “Change assignment” at the bottom.
- Preserve the approved role-aware shell, visual identity, soft rectangular corners, footer profile, and solid red sign-out button. Do not add a top-right profile.
- Do not show an empty private note. If later requirements show a populated note in this state, keep its staff-only visibility explicit.

## Interaction rules

- The success state appears only after the assignment command is confirmed saved.
- “Back to enquiries” returns to the queue. “Change assignment” returns to the assignment form with current persisted values.
- This state does not imply that the enquiry has become a job or that submitted details have been verified.
- Network failures, validation errors, and version conflicts remain separate states to design.

## Mobbin interaction reference

- [Front — Assigning a conversation](https://mobbin.com/flows/349bfcd8-375a-406a-a39a-92342a3249b5) informed visible completion feedback and a clear route back to the assigned record.

Mobbin informs the interaction pattern only. Dynamic Solvents terminology, permissions, data, and visual identity remain authoritative.
