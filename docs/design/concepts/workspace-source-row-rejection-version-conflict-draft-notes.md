# Source row rejection — changed-record recovery draft

Status: Approved and locked on 2026-09-26. The approved desktop and mobile references and interaction rules are in [the lock file](../approved/workspace-source-row-rejection-version-conflict-lock.md). The rejection form, saved outcome, and known network-retry state are separately approved and locked. Do not implement this screen until all in-scope views and states are locked.

## Draft references

- [Desktop draft](workspace-source-row-rejection-version-conflict-desktop-draft-v1.png)
- [Mobile draft](workspace-source-row-rejection-version-conflict-mobile-draft-v1.png)

## Purpose and behavior

Handle a row that changed after the reviewer opened it but before the rejection was recorded. Clearly state that no rejection was recorded. Show the previously loaded report and row values as a stale snapshot, keep the entered reason as an unsubmitted draft, and provide `Refresh and review latest status` plus `Return to source report`. Do not offer rejection or retry on this screen. After refresh, the reviewer must inspect the latest status and values; only if the row still permits a decision should a fresh review be available.

The newest row status is intentionally unknown in this draft. Report statuses, conflict count, current match, linked job and raw values shown are all last-loaded context, not claims about current server state. Raw markers remain unverified. The example reason `Values differ from the current match.` is illustrative only and must not become fixed product copy.

## Mobbin research and applied patterns

- [ChatGPT — Show changes](https://mobbin.com/flows/1d773ee4-a281-4da9-af47-0ec31b715a27): make additions and removals legible before users apply a changed version.
- [Mistral AI — Restoring a version](https://mobbin.com/flows/cece9907-b624-4889-8622-45ae451b8d30): label when a user is viewing an earlier version and make the next action explicit.
- [Supabase — Updating a row](https://mobbin.com/flows/42ba2cc9-697f-4aa6-b389-4488f572689b): keep a record's edit state connected to its row and distinct Save/Discard actions.
- [Sketch — Refreshing a document](https://mobbin.com/flows/9b936853-4d68-4e72-a9ef-b542500a8b26): retain document context while updating the visible version.

These references inform stale-state recovery only. Dynamic Solvents terminology, source-review rules, role permissions, and visual identity take precedence.

## Review focus

Confirm that the stale snapshot is unmistakably labeled on desktop and mobile; the latest decision is not guessed; the retained reason is marked unsubmitted; no rejection action is present; and the refresh action leads to a new review before any decision. A materially different role, state, or viewport needs its own reference.
