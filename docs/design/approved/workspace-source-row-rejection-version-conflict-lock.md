# Source row rejection — changed-record recovery

Status: Approved and locked on 2026-09-26 after the user approved the desktop and mobile references.

## Approved references

- [Desktop](workspace-source-row-rejection-version-conflict-desktop-v1.png)
- [Mobile](workspace-source-row-rejection-version-conflict-mobile-v1.png)

## Locked purpose and behavior

Handle a source row that changed after a Director/manager reviewer opened it but before the rejection was recorded. State plainly that no rejection was recorded. Show the last-loaded report and row values as a stale snapshot; retain the entered reason only as an unsubmitted draft. Provide `Refresh and review latest status` and `Return to source report`. Do not offer rejection or retry on this screen. After refresh, the reviewer must inspect the latest status and values; only if the row still permits a decision should a fresh review be available.

The newest row status is unknown until refresh. Report status, conflict count, current match, linked job and raw values shown are last-loaded context, not claims about current server state. Raw markers remain unverified. The example reason `Values differ from the current match.` is illustrative only and must not become fixed product copy.

## Mobbin-derived interaction rules

- [ChatGPT — Show changes](https://mobbin.com/flows/1d773ee4-a281-4da9-af47-0ec31b715a27): make changes legible before a user applies a version.
- [Mistral AI — Restoring a version](https://mobbin.com/flows/cece9907-b624-4889-8622-45ae451b8d30): label when a user is viewing an earlier version and make the next action explicit.
- [Supabase — Updating a row](https://mobbin.com/flows/42ba2cc9-697f-4aa6-b389-4488f572689b): keep edit state attached to the record and distinguish save from discard.
- [Sketch — Refreshing a document](https://mobbin.com/flows/9b936853-4d68-4e72-a9ef-b542500a8b26): retain record context while refreshing its visible version.

These references inform stale-state recovery only. Dynamic Solvents terminology, permissions and visual identity take precedence.

## Strict visual rule

Match the approved images: use the role-aware workspace shell, Sources active state, no top-right profile, soft rectangular controls and clear stale-snapshot labels. Main content writing is black or near-black; blue is reserved for navigation and interaction accents, with semantic status colors retained. The retained reason must read as unsubmitted, and the primary action refreshes the record for a new review. Any materially different role, state or viewport needs its own approved reference before implementation.

Product UI implementation remains deferred until every required page and state has been approved.
