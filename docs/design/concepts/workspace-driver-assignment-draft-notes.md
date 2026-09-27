# Driver and subcontractor workspace drafts

Status: Drafts for user review. Image generation does not lock a view. The approved staff navigation and report-review references remain unchanged.

## Research and interaction choices

Mobbin references reviewed:

- [Uber Eats — Ongoing delivery](https://mobbin.com/flows/6d5e4e48-3fe9-4633-a293-5a9dd86f588b): keep the active task and its next recorded step prominent.
- [Instacart — Proof of delivery](https://mobbin.com/flows/4585a752-6c5f-4c21-b9df-6776c05fdcb9): make evidence requirements explicit at the point of submission.
- [DoorDash — Current dash](https://mobbin.com/screens/5859ffb5-02a0-45ee-9065-2ea87eaf43fa) and [Grab — Driver home](https://mobbin.com/screens/bde9cd75-e090-4056-a7f4-266cd1a28c59): keep current work and connection state easy to scan.
- [Airtasker — My tasks](https://mobbin.com/screens/6fd405f8-7297-4f85-8886-006105dd30ec): use a clean assigned-work list with a distinct empty state.

These patterns are adapted to Dynamic Solvents' terminology and PWA behavior. No live map, tracking, ETA, deadline, inferred progress, or unverified availability is shown. The desktop layout uses a detail-and-report split; mobile keeps the same ordered task context above the current report form.

## Verified product behavior used by these drafts

- The signed-in assignment list shows only movements assigned to that account. The separate `/driver` PWA presents the single movement granted by its scoped access link.
- Movement detail contains the assigned vehicle, ordered stops, recorded instructions, and operations contact. It does not provide live GPS.
- `Arrived` and `Cargo collected` require an eligible stop; cargo collection is limited to pickup stops. Completion requires a delivery stop and a photo/document. Problem reports require a note. Reefer checks require a numeric temperature and C/F unit.
- Optional attachments accept JPEG, PNG, or PDF up to 2 MB. Notes are capped at 1,000 characters.
- Reports are first stored on the device, then sync when connected. Receipt by operations is separate from staff review and does not complete the stop, movement, or job.
- Pending reports can be retried or exported. Exports contain private work evidence; do not share them through an unapproved channel or clear local browser data while reports remain pending. Urgent problems should be reported by calling operations.
- A scoped-link unavailable screen deliberately does not disclose whether access expired, was revoked, or was reassigned.

## Current visual references

| View | Desktop | Mobile |
| --- | --- | --- |
| Assigned movement list | [Draft](workspace-driver-assignment-list-desktop-draft-v1.png) | [Draft](workspace-driver-assignment-list-mobile-draft-v1.png) |
| No current assignments | [Draft](workspace-driver-assignment-empty-desktop-draft-v1.png) | [Draft](workspace-driver-assignment-empty-mobile-draft-v1.png) |
| Movement detail and acknowledgement | [Draft](workspace-driver-movement-detail-desktop-draft-v1.png) | [Draft](workspace-driver-movement-detail-mobile-draft-v1.png) |
| Arrival report | [Draft](workspace-driver-arrival-report-desktop-draft-v1.png) | [Draft](workspace-driver-arrival-report-mobile-draft-v1.png) |
| Cargo collected report | [Draft](workspace-driver-cargo-collected-desktop-draft-v1.png) | [Draft](workspace-driver-cargo-collected-mobile-draft-v1.png) |
| Completion proof | [Draft](workspace-driver-completion-proof-desktop-draft-v1.png) | [Draft](workspace-driver-completion-proof-mobile-draft-v1.png) |
| Problem report | [Draft](workspace-driver-problem-report-desktop-draft-v1.png) | [Draft](workspace-driver-problem-report-mobile-draft-v1.png) |
| Reefer check | [Draft](workspace-driver-reefer-check-desktop-draft-v1.png) | [Draft](workspace-driver-reefer-check-mobile-draft-v1.png) |
| Offline pending reports | [Draft](workspace-driver-offline-pending-desktop-draft-v1.png) | [Draft](workspace-driver-offline-pending-mobile-draft-v1.png) |
| Retry after sync failure | To draft | [Draft](workspace-driver-sync-retry-failed-mobile-draft-v1.png) |
| Reports received by operations, pending staff review | [Draft v2](workspace-driver-report-sync-status-desktop-draft-v2.png) | [Draft v2](workspace-driver-report-sync-status-mobile-draft-v2.png) |
| Subcontractor access link unavailable | To draft | [Draft](workspace-subcontractor-link-unavailable-mobile-draft-v1.png) |

The movement-detail PWA view also represents a subcontractor's active, single-movement grant. The requester must still review whether the visible copy and actions sufficiently distinguish the external recipient from a signed-in driver.

## Remaining driver-workspace states

Still to draft in desktop and mobile where applicable: driver and subcontractor load failures; invalid-link and revoked/reassigned recovery variants; assignment expiration/revocation while open; validation feedback; local-save failure; sync retry failure at desktop width; sign-out/clear-device confirmation and protection while unsynced reports exist; empty stop/report history; and account settings/security for driver and subcontractor identities. These are design gaps, not implied product capabilities.

