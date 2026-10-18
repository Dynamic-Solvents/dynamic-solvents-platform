# Outsourcing offer and execution batch

Status: local source implementation, not activated or published. No real email was sent.

## Supported flow

1. Administrator or Coordinator prepares a proposal with a verified partner and clean reviewed quotation linked to the shipment.
2. Only a Director approves the exact proposal revision.
3. Administrator or Coordinator explicitly queues a formal offer. Its response deadline is at most seven days (UI defaults to 48 hours). The offer freezes the scope, cost, revision and named partner contact.
4. A durable worker emails that contact. Provider acceptance is recorded separately from partner acceptance; it is not a delivery receipt.
5. The recipient opens the private commercial link and explicitly accepts or declines, supplying a name. Acceptance requires confirmation of authority, scope and cost. A partner receives no platform role.
6. Operations verifies existing readiness requirements and marks the movement ready.
7. Administrator or Coordinator supplies the vehicle, instructions and operations contact, and queues a distinct execution link (at most seven days; UI defaults to 24 hours).
8. The reporting link uses the existing one-time redemption, offline outbox, proof scanning and staff-review workflow. It omits prices and client/staff internal data. Staff explicitly publishes client updates separately.
9. Existing dispatch commands now additionally require a current accepted appointment, valid execution grant and verified readiness when outsourcing applies.

Client receivables and partner payables remain separate. This batch introduces no payments, deductions or automatic accounting.

## Revocation and recovery

- Proposal revisions revoke its offers and execution sessions transactionally. Prior approval snapshots remain immutable.
- Current partner/contact and quotation validity are rechecked at acceptance, execution issuance, reporting and dispatch boundaries. Evidence is share-locked at command gates to serialize withdrawal.
- A live formal partner appointment prevents a competing internal-driver assignment. Revoke the appointment before switching the movement back to the internal fleet.
- Staff can revoke appointment access before dispatch. Dispatched work must first be resolved through the operational movement flow; this UI does not silently cancel a live delivery.
- A commercial credential cannot open an execution task. Capability responses bind the displayed offer ID, so opening another offer in a second tab cannot silently redirect an acceptance.
- Both staff commands and partner responses retain durable idempotency receipts. Uncertain UI requests expose an explicit retry of the frozen original payload, including its original version; refreshing records does not rewrite that request. Queue intent, offer, audit and command receipt commit together.
- Emails use one immutable body and a stable provider idempotency key per delivery. Leases are fenced. At most five messages are claimed per 2-minute lease pass, each with a 15-second provider timeout.
- Retries stop at eight attempts or 23 hours from first attempt, before the provider’s 24-hour deduplication window. Uncertain outcomes require staff/provider reconciliation before reissue. Crashed exhausted leases become review items.
- A changed link-signing key fails the pending-token hash check; it never emails a different credential. Keep the key stable while deliveries are pending; revoke/reissue affected offers after an intentional rotation. Delivered tokens are validated against stored hashes until their ordinary expiry/revocation.

## Configuration and activation — still pending

Review any active legacy partner task links before cutover. The migration aborts rather than infer an approved appointment for those links. Resolve their work and revoke/expire those grants through the operational flow before applying the new lifecycle; historical rows remain intact.

Apply the local canonical-role migrations in documented order, followed by `20261017200000_outsourcing_proposals.sql` and `20261017200100_outsourcing_offer_lifecycle.sql`. The latter was generated using Supabase CLI and ordered after its existing, unpublished timestamp dependency.

Provision a cryptographically random 32-byte lowercase hex `OUTSOURCING_LINK_SECRET` through the approved secrets manager, identically in the Site server and trusted worker. It must never use a `NEXT_PUBLIC_` name. Both server and worker require the canonical HTTPS `NEXT_PUBLIC_PORTAL_URL`. The worker also requires verified `EMAIL_FROM`, `EMAIL_PROVIDER_API_KEY` and Supabase service credentials. Sender validation matches the existing verified Dynamic Solvents sender domains.

Two equivalent worker entrypoints are supplied:

- Local/trusted runner: `npm run send:outsourcing-notifications`. `-- --help` performs no sends.
- Supabase Edge: `process-outsourcing-notifications`, using the existing `WORKER_INVOKE_SECRET` gate and `x-worker-secret` header. Auth is checked before creating a privileged client. `verify_jwt=false` is paired with this explicit secret gate; do not expose the gate secret to clients.

After release authorization, deploy the Edge function and configure a trusted scheduler (typically once per minute). This task does not deploy the function, create or enable a schedule, write runtime secrets or run a sending pass. No browser-triggered worker endpoint is exposed.

## Verification and remaining rollout checks

Run `npm run test:outsourcing-lifecycle`, `npm run test:workspace-architecture`, `npm run test:domain`, `npm run test:ui`, `npm run typecheck` and `npm run build` as appropriate. Database checks execute the migration chain in isolated PGlite; worker tests intercept all provider requests.

Real PostgreSQL concurrency, Supabase Edge bundling/runtime, provider-domain configuration, inbox delivery and hosted/browser/device verification remain release gates. Browser-control tooling is unavailable in the current task. Formal-offer and acceptance UI follow the existing approved workspace typography, spacing, surfaces and responsive form rules; no pixel-fidelity pass is claimed.

## Partner contact controls

Apply `20261017203847_partner_contact_controls.sql` after the offer lifecycle. Administrator alone can verify the exact displayed contact version, edit a contact, deactivate or reactivate it. Changes require a reason and version. Every change clears verification, increments affected proposal revisions, records immutable history and revokes offers, execution credentials, redeemed sessions and pending deliveries in the same transaction. Re-verification/reactivation cannot revive old approvals or credentials. Coordinators can add a proposed contact for verification; they cannot change an already recorded contact. Directors retain appointment approval authority.

Contact changes are blocked while the partner has accepted, dispatched work. Resolve that movement using operations before changing the recipient. The control does not silently interrupt a delivery. Inactive contacts remain visible to staff as history and are excluded from new appointment selection. Administrator reactivation returns the record for independent contact verification.

The proposal/contact UI now freezes uncertain submissions and exposes an explicit retry of the original version and payload; a refresh never rewrites that request.

Verification: 17 lifecycle checks passed; 8 contact/input checks passed; 30 combined architecture checks passed. Independent read-only review found no new blockers. Integrated type/build/domain/UI results follow in the workspace notifications release note. Real PostgreSQL concurrent transactions and hosted/provider/device checks remain unverified.

## Current release summary

All five role source experiences, inbox navigation and role-update email intentions are now implemented locally. Latest checks, exact nine-file migration order, missing configuration, source-review snapshot and remaining browser/activation gates are in `docs/workspace-release-candidate.md`. No push/publication, hosted migration, worker schedule or real email send occurred.
