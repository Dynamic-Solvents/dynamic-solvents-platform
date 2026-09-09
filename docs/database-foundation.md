# Shipment-control database foundation

The initial migration establishes the private portal's canonical storage model. It is intentionally not connected to the public marketing website and has not been applied to a remote database.

## Trust boundaries

- Browser clients receive scoped `SELECT` access only. Shipment transitions, membership changes, readiness verification, alert acknowledgement, token issuance and all other writes must go through authenticated server endpoints.
- `ready_for_action` and `closed` are deliberately disabled by a database trigger. They are not available through direct SQL, REST or a browser client until the transactional commands and escalation worker described below are implemented and independently tested.
- The server uses a secret server-only credential, authorises the caller against `organization_memberships`, validates an input schema, performs the transaction, and appends an `audit_events` row. Never put this credential in a `NEXT_PUBLIC_` environment variable.
- Approved inbound-email webhook payloads first become idempotent `inbox_events`. Extracted document values remain untrusted until a permitted human verifies them.
- Driver links store only a cryptographic hash. Tokens are short-lived, assignment-scoped, revocable and never logged.
- Notification payloads and provider errors remain server-only. A worker claims outbox records with `FOR UPDATE SKIP LOCKED`, records every delivery attempt, and exposes only a safe status projection through application APIs.

## Canonical model

The operator organization is the internal security boundary. The external-access migration adds separate client organisations, read-only shipment projections, explicitly shared documents, phone-only driver contacts and assignment-bound access tokens. External users are never added to internal memberships or granted access to base shipment tables.

Passwordless invitation endpoints must normalise and allowlist the recipient email before asking Supabase Auth to create or sign in a user. The callback must compare the mailbox-verified session email with the pending invitation and create the client membership, mark the invitation accepted and append an audit event in one server transaction. Client document downloads must verify an active shipment grant and clean, verified document share before producing a short-lived URL.

The migration deliberately separates terminal storage, carrier demurrage, detention and last-free clocks. Cost rates are data, never a hard-coded R5,000 assumption. Critical-alert acknowledgement is fixed at exactly fifteen minutes; per-policy relaxation is not permitted. Driver tokens can only target active drivers assigned to an open task.

## Intentionally incomplete commands and worker

This foundation does **not** implement a ready-transition RPC, closure RPC, notification worker, or escalation scheduler. It therefore makes those two status transitions fail closed instead of creating partial task, alert, outbox or audit records.

Before enabling readiness, implement and test one privileged, version-checked database command that locks the shipment and atomically verifies the human-verified source and active last-free clock; assigns distinct active primary and backup owners; creates the required task; creates a critical alert with a fifteen-minute acknowledgement deadline; writes idempotent initial notification-outbox rows for every configured channel and recipient; changes the shipment status; and appends an audit event. The command must reject arbitrary policy durations and must not be bypassable by ordinary table updates.

Before enabling closure, implement and test a separate privileged, version-checked command that locks the shipment; rejects unfinished tasks; requires the supplied closure evidence to be a `verified` `source_documents` record linked to a completed task on that same shipment (not merely a document from the organization); permits a no-evidence override only for an active director/administrator with a reason; changes the status; and appends an audit event.

The durable worker remains a deployment requirement, not a database capability supplied here. It must claim outbox work with `FOR UPDATE SKIP LOCKED`, persist attempts, retry safely with idempotency keys, recover abandoned locks, and create the next escalation level whenever a critical alert remains unacknowledged at each fifteen-minute deadline. It must be monitored and exercised in a sandbox before either transition is enabled.

## File storage

`shipment-documents` is a private 25 MB bucket limited to PDF and common raster image formats. There is deliberately no browser/driver `INSERT` policy: direct driver upload is disabled until a server-side, task-scoped signed-upload service exists. That service must validate the driver's active assignment and task, issue an opaque one-time object key, quarantine and scan the object, record a source-document hash and metadata, and only then mark the record `verified` through the human-verification workflow.

Every source document starts `quarantined`; only a scanner service may set `scan_status` to `clean`, and a document cannot become `verified` unless it is scanner-clean. Staff storage reads are restricted to objects with a scanner-clean, `verified` `source_documents` record that is linked to a shipment through its verified source, work order, milestone, deadline, or task-completion evidence. Quarantine, unregistered and rejected objects remain unreadable to staff. Use random object identifiers, preserve the original filename only in `source_documents`, verify file signatures independently of browser MIME types, and create signed download URLs with the shortest practical lifetime. Object deletion and replacement must use the Storage API, never direct SQL against the `storage` schema.

## Applying and verifying locally

Install a current Supabase CLI, then inspect its help before using it. Create a disposable local project and apply the migration through the supported migration workflow. Run:

```bash
supabase db reset
psql "$LOCAL_DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/portal_foundation_contract.sql
supabase db lint --level error
```

Also run Supabase database/security advisors before proposing a production deployment. No remote database should be linked or modified until the data-processing agreements, environment and rollback plan are approved.
