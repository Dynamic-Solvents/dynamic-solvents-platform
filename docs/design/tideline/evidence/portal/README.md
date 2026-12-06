# Portal evidence: Work queue, Shipments, Sign out

Screenshots at 1440 px and 390 px (2× scale), rendered from **synthetic data only**: no database, no sign-in,
no hosted environment. Reproduce with `node --import tsx tests/portal-evidence-capture.ts`
(fixture: `tests/fixtures/portal-evidence.tsx`; API responses are stubbed inside the capture script).

| File | Shows |
|---|---|
| `work-queue-1440.png`, `work-queue-390.png` | `/operations`: Action board and New shipment only. No shipment table. |
| `shipments-1440.png`, `shipments-390.png` | `/operations/shipments`: every shipment, search (job, client, booking, reference), status filter, sort (latest update by default), Open record per row. No Action board. |
| `sign-out-popover-1440.png`, `sign-out-popover-390.png` | Sign out confirm growing from the sidebar button (desktop) and the drawer button (phone). |

## Why it is built this way
- **Two pages, two jobs.** The Work queue answers "what needs doing now"; Shipments answers "find any record". Before, both were the same page with a different heading.
- **Filters live in the URL** (plain GET form), so a filtered list can be bookmarked and a record's Back link returns to it. Old `/operations?view=all` links redirect to `/operations/shipments` with their filters.
- **Sign out confirms in place** instead of a separate page, then returns to the public home page. It runs the same clean-up as before; if driver reports on the device have not reached operations, it stops and says so first.
- **Motion is quiet.** Action board items and Shipments rows use `data-reveal="quiet"` with a stagger capped at 8 (MOTION.md). Reduced motion shows everything immediately. Screenshots force the revealed state.
