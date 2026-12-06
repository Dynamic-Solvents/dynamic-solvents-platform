# Shared notification inbox and email delivery

Status: inbox UI, role-specific bell navigation, scoped API/read state and transactional email delivery source implemented locally. Not activated or published. Critical alerts remain a separate staff destination from inbox reading. Latest release status supersedes historical tooling notes below; see `docs/workspace-release-candidate.md`.

## Contract

- Staff: current canonical staff membership, tenant scope and existing MFA rules. Directors receive submitted/revised proposal events; Administrators/Coordinators receive decisions and booking-state events. Staff receive partner response/contact-change events. Only fixed, safe event titles are projected from audit records; raw audit metadata, rates, documents and credentials are never returned.
- Client: current accepted access is resolved by the server, with active company/membership rechecked by the database. Company users see the same published milestones, currently shared clean verified documents and their company's booking states. Personal read state remains separate per user. A withdrawn share, changed client association or revoked membership removes access on the next request.
- Driver: active membership plus a current, unrevoked/unexpired assignment explicitly linked to that same driver account. Other drivers' assignments are excluded. Terminal movements and revoked/expired tasks disappear.
- No partner platform role or partner inbox is introduced.

The feed is a projection of durable authoritative records, not a second queue that can fall behind a successful command. Events cover the last 90 days. Pages contain at most 100 items with stable `(occurredAt,key)` pagination and a real unread count over the whole visible 90-day window. `hasMore` advertises another page. Mark-read is naturally idempotent and checks visibility again; it never acknowledges a critical alert, approves a proposal, confirms a delivery or changes shipment state. No unread counts have been added to the UI.

## Interfaces and activation

Local migration: `20261017204112_workspace_notification_inbox.sql`, after the partner-contact migration. Private read-state table uses RLS and no direct browser/service table grants. Public RPCs are callable by the service role alone. Identity and tenant parameters are constructed by the server; browsers select only staff/client/driver workspace. Direct authenticated/anonymous RPC calls remain denied.

- `GET /api/workspace/notifications?workspace=staff|client|driver&unread=true|false` returns items, unreadCount, hasMore and windowDays.
- Optional `before` and `beforeKey` must be supplied together, using the last returned item's timestamp/key.
- `PATCH` to the same workspace URL accepts `{ "key": "returned event key" }`. Same-origin and bounded JSON checks apply; responses are private/no-store.

No live migration, scheduled job, email, source push or publication was performed. This feed does not add transactional email for every role; the reviewed outsourcing mail worker and existing alert/invitation delivery remain separate.

## Design and release gates

The required 12ui branch attempt from `/workspace/designs/dynamic-solvents-role-screens/coordinator-pc.png` failed: sign-in service unreachable; alternate Codex engine unavailable without its valid model cache. The user's link code is pending. The inbox screen and bell integration were not approximated as a substitute. Complete the approved-design extension, then implement and check loading/empty/error/unread/pagination states across the documented viewport matrix.

Browser-control tools remain unavailable. No actual browser/device, hosted Supabase, real PostgreSQL parallel-transaction or provider/inbox check is claimed. Read-state migrations are forward-compatible source work only until release is explicitly authorized.

## Verification

Focused tests exercise staff role/tenant boundaries, personal read receipts, company sharing/isolation and withdrawal, active driver assignment visibility, direct-RPC denial and equal-timestamp pagination. Fresh integrated results:

- `npm run test:domain`: 187 passed, zero failed, one skipped. The skipped test needs an isolated real PostgreSQL Docker container for concurrent transactions.
- `npm run test:ui`: 54 passed, zero failed.
- `npm run typecheck`: passed.
- `npm run build`: passed; existing Vinext route-classification/config warnings remain.
- Scoped ESLint over the changed partner and notification source/tests: passed.
- `git diff --check`: passed.
- Focused inbox database checks: 4 passed. Focused partner/input checks: 8 passed. Offer lifecycle: 17 passed.

Independent read-only reviews found no new blockers in partner controls or notification scope/read-state/pagination. These results establish local source/database behavior only. The pending screen, responsive visual QA, real PostgreSQL concurrency, Edge runtime/provider checks and hosted rollout remain unverified.

## 12ui tooling recovery

At the user's instruction, ran `npx -y @12ui/design skill install` successfully and read the installed skill. The installer pinned CLI 0.2.130 and installed the local Codex plugin. Retried the approved-image Branch workflow. Node networking required `NODE_USE_ENV_PROXY=1`; with that process-scoped setting the hosted sign-in service is reachable and issues an authorization link. Hosted account authorization remains pending. The local Codex engine connectivity check reported a signed-out/stale authentication session and has no valid model cache, so it cannot currently replace hosted generation. No credentials, generated design or new application screen were written.

## Connection retry result

12ui authentication is now verified. The saved Branch run `crt-4d764b0dcae8523f27dc58920b34ec0e3254f81a` generated one inbox reference image at `/workspace/designs/dynamic-solvents-notifications/branch/screens/a.png`; it was visually inspected. It is a generated draft, not a new user approval or a rendered application screenshot. The image adds a sidebar item and search control that must not override the locked primary navigation or introduce a nonfunctional search. Preserve access via the existing bell when integrating.

Both HTML page conversions were rejected with “Too many conversions are already in progress. Please try again shortly.” The CLI marks the Branch terminal-failed, refuses resume as already completed, and `12ui next` confirms zero converted pages. No additional image or new conversion run was purchased to work around this failure. No converted code, inbox UI integration or new visual QA pass is claimed. Account authorization is resolved; conversion-service capacity is the remaining tool blocker.

## Release completion

`/notifications/staff`, `/notifications/client` and `/notifications/driver` are integrated in the existing shell. The server selects user/tenant scope; staff MFA remains enforced. The UI implements loading, empty/error, unread filtering, current counts, idempotent mark-read and keyset Load more. Cursor timestamps retain microseconds. No new primary sidebar item or fake search was added.

`20261017211900_workspace_update_email_delivery.sql` adds transactional intentions, current-recipient/resource checks, body-hash binding, fenced two-minute leases, five-message batches, eight-attempt and23-hour review cutoffs. Client notices cover published milestones, shared documents and booking states. Staff notices cover booking submissions, proposal decisions, partner responses and driver incidents/completion requiring review. Driver notices require an explicitly linked current account assignment. Messages contain authenticated inbox links and exclude cargo/commercial/private facts. Withdrawing a source link revokes its client share and pending notice access. Staff can view counts/review items through the existing critical-alert tools without exposing recipients or credentials.

`process-workspace-updates` is a trusted worker with the existing secret gate; `npm run send:workspace-updates -- --help` is non-sending help. No schedule was enabled and no provider request was sent outside intercepted tests. See the release candidate for configuration/authorization and current verification. Browser/device QA and actual delivery remain unverified.
