# Source-row refresh-failure drafts

Status: Desktop and mobile designs are drafts awaiting the user's batch review. They extend the approved changed-record recovery state and do not alter its locked behavior.

## References

- [Desktop](workspace-source-refresh-failed-desktop-draft-v1.png)
- [Mobile](workspace-source-refresh-failed-mobile-draft-v1.png)

## Behavior

The latest source state could not be loaded after a row changed during review. The view labels all data as a stale snapshot and states that current row status is unknown. The existing correction/rejection reason remains visible only as an unsubmitted draft. No row rejection, correction, or source-fact action can be submitted from this screen. The user can refresh and review the latest status or return to the source report. These are the same role and synthetic example values used in the locked Director/manager conflict flow.

## Mobbin patterns

- [ChatGPT — Show changes](https://mobbin.com/flows/1d773ee4-a281-4da9-af47-0ec31b715a27) and [Mistral AI — Restoring a version](https://mobbin.com/flows/cece9907-b624-4889-8622-45ae451b8d30): visibly identify the version being reviewed and keep the safe next action clear.
- [Supabase — Updating a row](https://mobbin.com/flows/42ba2cc9-697f-4aa6-b389-4488f572689b) and [Sketch — Refreshing a document](https://mobbin.com/flows/9b936853-4d68-4e72-a9ef-b542500a8b26): preserve record context while separating unsubmitted edits from a refreshed record.

Dynamic Solvents permissions, record states and the existing approved conflict-recovery behavior take precedence.
