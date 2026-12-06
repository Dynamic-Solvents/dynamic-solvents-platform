# Operational tools overview — Operations Controller lock

Status: Approved and locked on 2026-09-25 after the user approved both desktop and mobile references. This locks the overview only; destination details and role-specific views remain to be designed.

## Approved references

- [Desktop](workspace-operational-tools-controller-desktop-v1.png)
- [Mobile](workspace-operational-tools-controller-mobile-v1.png)

## Locked purpose and hierarchy

The `/operations/tools` overview is for an Operations Controller. Put actionable work awaiting review before general destinations. The two synthetic examples represent a submitted collection report and a pickup progress confirmation. Follow them with three separate work areas: Movement execution, Private documents, and Client access.

Keep the mobile menu closed in this page state and make its cards touch-friendly. The mobile page may continue below the initial viewport.

## Role visibility

Do not show Staff Access to this Operations Controller. Design an Administrator/portal administrator variant separately, and validate every destination against the signed-in user's actual permissions. Do not expose private client or staff details beyond the intended audience.

## Mobbin-derived interaction rules

- Keep a short task queue with the relevant status and next action beside each record.
- Group broader work by distinct operational purpose instead of embedding every edit form on the overview.
- Consequential edits and conversions open focused flows, preserve an explicit review step, and show a visible completed result.

These choices were informed by [Google Workspace Admin Home](https://mobbin.com/flows/90a890c5-e5fd-4920-a65f-a81642cb66a0), [Google Workspace Admin Adding a user](https://mobbin.com/flows/9fca12d6-5b26-4944-ba9d-a949560db5b2), [Google Workspace Admin Users](https://mobbin.com/screens/c7e98dbc-32a0-4f57-8cef-3659ebfc0899), and [Squarespace Content & Memberships](https://mobbin.com/screens/832bf878-b38c-49f8-9ba3-26e63f5fb818). Dynamic Solvents terminology, permissions, and identity take precedence.

## Strict visual rule

Match the approved references' hierarchy, task-row placement, card grouping, responsive stacking, palette, spacing, and shell. Preserve the locked sidebar, including the profile only in its footer, icon-only in-sidebar collapse control, solid red sign-out action, and soft rectangular corner treatment. Do not add the administrator-only Staff Access card to this controller view. If a role, viewport, or state needs another arrangement, approve a separate reference before implementation.

All displayed enquiry identifiers and activity examples are synthetic. Product UI implementation remains deferred until all required pages and states have been approved.
