# Operations queue mobile, filters, and search — draft notes

Status: design drafts; awaiting user review. These are references only, not implementation specifications until approved.

## Mobbin observations

- [Plain Support flow](https://mobbin.com/flows/545716f1-f46d-4026-8633-3cbe983fbea6): the inbox separates personal work, assigned work, and unassigned work, while an empty state is contained in the main work area. This suggests keeping open work distinct from all jobs and making owner clear on each item.
- [Zoho CRM Workqueue flow](https://mobbin.com/flows/2d9afba7-69f0-4157-892d-93cf3de859bc): persistent workqueue context sits beside a dense task or lead table. Borrow the stable queue context and scannable row structure, not the CRM-specific density or terminology.
- [Jobber Visits screen](https://mobbin.com/screens/7b0579b2-4f76-41d9-a57a-01402ca970f1): filters and visible result totals precede a table with clear record columns and pagination. Keep result count and paging visible as the queue grows.
- [incident.io Incidents screen](https://mobbin.com/screens/a2eb3dab-4a52-42bc-bb4a-44882caad726): active criteria appear as removable chips next to search and filter controls. The filtered Dynamic Solvents references use removable filter chips and a visible result count.
- [Programa Procurement screen](https://mobbin.com/screens/3140bd98-b2bb-4e2a-b4bf-b7a2caa807e3): records are grouped by useful time context, with status kept close to the record. Dynamic Solvents should only group or label by verified job state, not invented urgency.
- [Felt selected-item screen](https://mobbin.com/screens/58a17ddb-ae85-48cf-96d8-aa8c632517d7): a selected item opens its details while preserving map/list context. For Dynamic Solvents, a direct “Open job” action should take the user to the dedicated job page rather than hiding important record information in a map popover.

## Dynamic Solvents decisions represented

- Default to **Open work**; keep **All jobs** as the adjacent way to include completed work.
- Show job number, client, status, primary owner, and a state-derived next action in every row/card. Keep the existing detail page as the record destination.
- Search accepts job number or client. Show removable active filters and the filtered result count.
- Owner choices include the current owners plus **Unassigned**. The current queue query supports one status and one owner value, so both desktop controls are represented as single-value selects. The latest desktop select treatment is [draft v3](workspace-queue-filter-desktop-draft-v3.png); earlier versions are superseded.
- Mobile filter controls open as a bottom sheet with an explicit close, clear and apply actions. Use the approved compact mobile page header and existing blue navigation drawer treatment.
- Retain pagination, keyboard-visible focus, sufficient touch targets, and no top-right profile. Never add a fabricated deadline, risk score, or readiness claim.

## Draft files

- [Mobile queue](workspace-queue-mobile-draft-v1.png)
- [Desktop filter](workspace-queue-filter-desktop-draft-v3.png)
- [Mobile filter sheet](workspace-queue-filter-mobile-draft-v2.png)
- [Desktop search result](workspace-queue-filtered-search-desktop-draft-v1.png)
- [Mobile search result](workspace-queue-filtered-search-mobile-draft-v2.png)
- [Empty queue desktop/mobile](workspace-queue-empty-desktop-draft-v1.png), [search-no-match desktop/mobile](workspace-queue-no-search-desktop-draft-v1.png)
- [Loading desktop/mobile](workspace-queue-loading-desktop-draft-v1.png), [load-failure and retry desktop/mobile](workspace-queue-error-desktop-draft-v1.png)
