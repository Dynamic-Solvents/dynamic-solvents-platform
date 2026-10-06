# Source row rejection — network retry draft

Status: Approved and locked on 2026-09-26 after the user approved both views. The desktop and mobile concept files are retained here; approved copies and binding visual rules are in [the lock record](../approved/workspace-source-row-rejection-retry-lock.md). Product UI implementation remains deferred until every required view and state is approved.

## Draft references

- [Desktop draft](workspace-source-row-rejection-retry-desktop-draft-v1.png)
- [Mobile draft](workspace-source-row-rejection-retry-mobile-draft-v1.png)

## Purpose and behavior

Show a settled save failure when the rejection request did not reach the server. Make it clear that no rejection was recorded, the incoming row remains in conflict, the existing match remains current, and the entered reason is retained so the user can retry without re-entering it. The retry action is available after the failed request settles. This state does not cover a version conflict or an ambiguous response after a server-side commit; those need a separate refresh-and-review state.

The example reason `Values differ from the current match.` is synthetic placeholder text used only to show preserved input. It is not prescribed product copy. Keep the report `Review`, scan clean, and one conflict; preserve the original scanned PDF and mark raw report values unverified.

## Mobbin research and applied patterns

- [Threads — Retry after an error](https://mobbin.com/flows/93b54f64-e46c-41fa-a462-658e2af39d68): give the user a direct retry action when an operation fails.
- [QuickBooks — Uploading a document](https://mobbin.com/flows/014f9d54-addd-41be-8190-723d3c288764): keep the larger form context visible when an attachment operation reports an error, so the user can recover without losing their work.
- [Coda — Submitting a form](https://mobbin.com/flows/0b0a5b51-13f1-4355-aa74-fd5db3eaf85d): preserve form context through submission and provide a distinct completion state.

These references inform recovery patterns only. Dynamic Solvents terminology, source-review rules, role permissions, and visual identity take precedence.

## Review focus

The approved design keeps the settled network failure distinct from the red rejection decision itself. The row remains in `Conflict`, the old match stays linked, the reason remains visible, and `Retry rejection` is available with `Return to conflict review` as the safe exit. A version conflict does not use this screen; it must refresh the record and require a fresh review.
