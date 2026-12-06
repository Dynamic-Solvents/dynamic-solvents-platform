# Enquiries overview — Administrator lock

Status: Approved and locked on 2026-09-25; updated at the user's request to use a soft pale-green background for the “New” status. This locks the Administrator queue overview only; staff assigned-only and selected-enquiry states remain separate designs.

## Approved references

- [Desktop](workspace-enquiries-admin-desktop-v1.png)
- [Mobile](workspace-enquiries-admin-mobile-v1.png)

## Locked purpose and hierarchy

This is `/operations/enquiries` for an Administrator who can see and triage organization enquiries. Default to “Needs triage”, with “All open” and “Closed” filters, search, owner filter, and newest-first order. On desktop, keep the queue and the selected request together in a split view. On mobile, show a readable queue; selecting a row opens the focused enquiry detail and triage view while preserving queue context.

The selected-record preview prioritizes requester identity, submitted message, and source details. Mark request values as requested information. Do not treat them as verified job instructions or commitments. Keep “Assign & set follow-up” as the main action; assignment requires an owner and future follow-up time. Do not create a job directly from an unreviewed request.

## Role visibility

This reference shows the Administrator's allowed destinations: Overview, Operational tools, Enquiries, Sources, Fleet visibility, Notifications, External accounts, Director overview, Careers, Settings, and Account security. The `director_manager` role does not see Careers. Ordinary staff only see enquiries assigned to them and need their own queue reference. Keep Triage settings visible only to its permitted managers.

## Locked visual rules

- Use a soft pale-green background with dark navy text for the “New” status on both desktop and mobile. Keep it subtle and without a success icon; it identifies the new state and is not a risk score.
- Keep primary actions blue. Use the approved Dynamic Solvents light canvas, navy type, pale-blue dividers, and soft rectangular 6–8px corners.
- Preserve the approved sidebar system: role-scoped links, active item clearly marked, profile only in the footer, icon-only collapse control inside the sidebar header, solid red Sign out button, and no top-right profile.
- Use synthetic content only. Keep requester-provided dates labeled as requested.

## Mobbin interaction references

- [Zendesk Agent view flow](https://mobbin.com/flows/55da343c-a551-4127-b724-a6dbef6932fc) informed the queue-to-record work surface.
- [Zoho CRM lead detail](https://mobbin.com/screens/63d66f6d-354a-4dd8-a64d-14209a9955e5) informed the placement of contact identity and related details.

The references inform interaction patterns; Dynamic Solvents terminology, permissions, and visual identity remain authoritative. Product UI implementation is still deferred until all required pages and states have been approved.
