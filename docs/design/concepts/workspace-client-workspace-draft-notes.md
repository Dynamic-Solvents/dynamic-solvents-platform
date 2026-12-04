# Client workspace and request states — draft

Status: Draft for the user's later batch review. No client UI changes have been implemented.

## Draft references

- Client portal home: [desktop](workspace-client-home-desktop-draft-v1.png), [mobile](workspace-client-home-mobile-draft-v1.png).
- New transport request: [desktop](workspace-client-request-form-desktop-draft-v1.png), [mobile](workspace-client-request-form-mobile-draft-v1.png).
- Request submitted: [desktop](workspace-client-request-submitted-desktop-draft-v1.png), [mobile](workspace-client-request-submitted-mobile-draft-v1.png).
- Request under review: [desktop](workspace-client-request-under-review-desktop-draft-v1.png), [mobile](workspace-client-request-under-review-mobile-draft-v1.png).
- Request accepted with linked job: [desktop](workspace-client-request-accepted-desktop-draft-v1.png), [mobile](workspace-client-request-accepted-mobile-draft-v1.png).
- Request declined: [desktop](workspace-client-request-declined-desktop-draft-v1.png), [mobile](workspace-client-request-declined-mobile-draft-v1.png).
- Accepted job detail: [desktop](workspace-client-job-detail-desktop-draft-v1.png), [mobile](workspace-client-job-detail-mobile-draft-v1.png).

## Mobbin comparison

- [Jobber — client requests list](https://mobbin.com/flows/cfcc456d-dd20-462a-8e5f-f7b05b778933): use a visible request list and clear empty state.
- [Jobber — create client request](https://mobbin.com/flows/13bc2f40-c708-4405-89a3-3a6e72376e07): preserve a short form, submit confirmation, then return to a status-bearing request card. Omit its date availability, address, photos, and service fields because Dynamic Solvents does not collect those in this form.
- [Upwork — project timeline](https://mobbin.com/screens/37f10379-cfbe-45ad-842d-5ff2f3d746ca): group client-visible milestones chronologically when an occurrence time is actually present.
- [Jobber — service job detail](https://mobbin.com/screens/c45b60a9-acac-4ecc-b6ed-0539637d2e39): keep job summary, progress updates, and related documents as distinct sections. Dynamic Solvents must only show its own client-safe projection.

## Current data contract

- Client request fields are `reference` (1–120 characters) and `details` (10–2,000 characters). The form has no dates, locations, uploads, prices, or availability selection.
- Request statuses are `submitted`, `under_review`, `accepted`, and `declined`. `accepted` may include `job_id`; the client can then open that linked job. There is no clarification-request state, reply field, decline reason, or status-history table. Do not invent a clarification thread, decline explanation, or timestamped progress step. These are product/API gaps if desired later.
- Client request creation currently returns to the portal by reloading. A dedicated saved state and status detail page would need a client-side flow or a new route; preserve values after network failure and prevent duplicate submission.
- Client job projection contains job reference, optional customer reference, service, direction, status, and created time. The job detail endpoint separately returns staff-published update labels and optional occurrence/confirmed-ETA timestamps, plus active document-share display names. It does not expose movement details, drivers, charges, internal notes, or exact location.
- Only show an occurrence date when `occurred_at` exists. Only show an ETA with the exact label “Staff-confirmed ETA” when the staff-confirmed field is present. The draft detail intentionally shows a published label, confirmed ETA, and shared file name only.
- The client home and detail pages currently limit results to 100 and do not have designed pagination, loading, empty, or failure states yet. Preserve organization scoping on every view and action.

## Content and role boundaries

- The client has only Client portal, Settings, and Account security destinations. Do not show staff navigation or administrative actions.
- Client-visible jobs must remain under the signed-in client's organization. Show only explicitly published milestones and explicitly shared, verified documents. Hide internal documents and all staff-only operational data.
- Request references are supplied by the client; label them as references, not generated ticket numbers. Use the blue “Open linked job” action when a request is accepted and linked.
