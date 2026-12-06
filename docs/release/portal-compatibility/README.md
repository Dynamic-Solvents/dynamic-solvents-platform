# Private portal release: existing-schema compatibility

**Candidate:** [main 7832c409](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/commit/7832c4099b5243193028f132ae541bf174cce9f7). **Disposition: NO-GO for a live portal cutover.** This note does not approve the public website or any infrastructure change.

## What the current evidence buys

| Gate | Evidence | Still required |
| --- | --- | --- |
| Clean candidate database | [Exact-commit GitHub checks](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/actions/runs/47478348945) include two local Supabase resets and database contracts. | A reset is not an existing-schema upgrade. |
| Existing installation | On the extended synthetic historical schema, the untouched D-034 migration stops at SQLSTATE 42704: `enquiries_staff_read` does not exist. The extended policy is `enquiries_scoped_read`, with organization, assignment, cover and privileged MFA semantics. | Separate, versioned transition; never skip the missing policy or repair its ledger ID by name. |
| Frozen shipment model | [#54](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/pull/54) refuses nonempty retired tables and checks client publication and audit. | Operator evidence of the freeze, no subsequent writes, and recoverable backup before a live retirement. No live rows checked by this release review. |
| Recovery and invitations | [#60](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/pull/60) reports synthetic end-to-end setup, reset/replay, MFA, client invite and sign-in against its branch. [#59](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/pull/59) checks projections, revocation, structured requests, named confirmed ETAs. | Exact release candidate on isolated staging: intended recipient, allowed URL/origin, current reset template, used/expired link, cross-company visibility, actual private document bytes. No real inbox is required for local tests. |
| Driver, escalation and mail | Local browser offline proof/reload/once-only replay in #60; local command, clock and outbox tests. | Isolated mobile-device pilot: lost signal, offline reload, reconnect twice, one accepted proof. Simulate provider failure in a sink, show unresolved task and independent backup/director alert, one receipt/audit; never count provider acceptance as acknowledgement. |
| Backup | Earlier fixture export/import preserved records and sample bytes. | Fresh compatible isolated physical/logical database restore plus Auth and private Storage recovery, policy/role isolation, object digests, pending invitations and audit parity. Record elapsed recovery time and maximum replayable write gap; no live RPO/RTO claim. |

## Why a separate pending-delivery gate matters

The older rehearsal checks a live *generation* lease. It separately checks that a delivery's organization, email, recipient and requested role match an invitation. An otherwise valid delivery can still be **processing at the sender** while both checks look clear. Switching workers then risks a duplicate message, lost credential handoff or wrong terminal status. An expired delivery lease does **not** prove the external send failed. Pause claimers, preserve rows and reconcile their receipts; do not resend or discard on lease expiry.

The local preflight classified two independent, synthetic pre-WP2 catalogues: canonical (extended queue absent), and extended (zero unresolved fixture deliveries, ready for the *next local test* only). It compares reviewed catalogue structure, policies and role-bearing helpers; it does not return addresses, role records, credentials, token values or mail content. Neither result certifies the deployed database. Unknown or drifted catalogues must stop.

## Non-destructive transition (not a deployment recipe)

1. Compare the historical **and** clean lineages. Pin reviewed policy predicates, helper definitions, actual execution grants, enum consumers and the invitation-generation/delivery contract. Unknown dependencies or unreviewed role mappings are blockers. Do not broaden a collapsed D-034 role, use `CASCADE`, edit applied migrations, or fast-forward a ledger.
2. Explicitly preserve capability provenance by tenant, member and user. Existing administrator/director enquiry reads still require MFA; coordinator reads still require assignment or current cover. Generic staff, a former portal admin, finance or an external partner must not silently inherit coordinator or privileged access. Changing/revoking identity or role must invalidate provenance; reactivation must not revive it without an audited grant.
3. Prepare shadow mappings and audited command adapters without changing the active issuer. On a quiescent **isolated** clone, bind pending grants to the existing tenant, subject, role, invitation and generation request. Preserve actor/receipt/audit linkage. Keep driver movement credentials and partner access separate. Do not copy a credential into a new queue or queue another email.
4. Stop onboarding claims on the clone. Do not conflate them with the separate driver/workspace-notification queue. Check active **and ambiguous expired** generator/delivery leases, unmatched or duplicate deliveries, unsupported pending roles, and inconsistent lease states. Keep the old issuer off until approved disposition is recorded; do not treat one preflight snapshot as a lock. Recheck in one locked, bounded transaction immediately before transition.
5. Rehearse migration, role matrices, invitation acceptance/revocation/replay, once-only audit, queue parity and the compatible app + database rollback in the isolated environment. Preserve an immutable pre-change backup; restore to a *different* environment and reconcile later writes instead of overwriting them. Only a separately approved operator release with that evidence can advance production.

## Authority and boundaries

[Architecture](../../architecture/ARCHITECTURE.md) governs access, tenant isolation and audit. See [release checklist](../deployment-checklist.md) and [WP-3C rollback](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/pull/54). A no-write/empty fixture, automated CI or a successful prior staging email does not substitute for the cutover or business pilot. No production connection, DDL, DNS, real mail, account or secret change is part of this document.

## Run the two offline contracts

From a checkout of this branch with the repository's locked Node dependencies installed:

```sh
node --test docs/release/portal-compatibility/rehearse.test.mjs
DS_HISTORICAL_SQL_DIR=/path/to/archived/schema-only-migrations node --test docs/release/portal-compatibility/rehearse.test.mjs
```

Without the archive, the clean-history test runs and the extended test is explicitly **skipped**, not passed. The second command requires the reviewed 61 historical SQL files, not an exported database or data directory. It checks every listed SHA-256 before executing any archived SQL. Both tests create a new, disposable in-memory PGlite; supply no DSN or keys. The local platform SQL only models the required interfaces; it does not run Auth, Storage, cron, or email. The clean-shape slice excludes the provider-specific October cron series; the historical slice omits the unavailable worker-observability migration and adapts one duplicated historical fixture column in memory. Exact reference hashes are for PGlite 0.5.8, not hosted catalogues; do not replace them with hashes derived from an unreviewed target.

**Observed on 6 December:** both tests passed, zero skipped, using the archived synthetic schema. All 34 migration blobs in the local repository matched the tree at 7832c409. Five catalogue changes were detected (policy predicate, policy removal, role-bearing column, RLS setting and helper search path). A valid pending delivery initially passed; seven adverse states stopped the next local step: live and expired processing, residual lease on failed delivery, cross-company mismatch, revoked invitation, simultaneous deliveries, and an unsettled generator. The probe runs with a repeatable-read, read-only snapshot and returns hashes and aggregate counts. It neither drains mail nor proves successful migration. The fingerprint covers **selected** enquiry/invitation paths only, not arbitrary schema or permissions.

## Phase A: additive transition rehearsal

`phase-a-additive.sql` is an executable **first phase**, not a migration or an installer. The test runs it only inside a rollback-only transaction on the hash-pinned extended fixture. In order:

1. Apply exact main WP-2 to the disposable starting fixture and check that it refuses at the missing policy. Verify rollback kept both selected catalogue fingerprints and all three queue digests unchanged.
2. Under table locks, add a PostgreSQL **restrictive** SELECT policy. This always intersects with the legacy scoped policy; it cannot make a denied row visible. The additional predicate names no legacy enum literals and preserves same-organization membership, active status, AAL2 for admin/director, and assignment or current cover for coordinators. History still uses its original policy. Phase A deliberately keeps checking legacy role labels while the old application remains authoritative.
3. Reconcile each pending invitation into one owner-only, read-only **plan view**, never a second queue or issuer. Bind organization, invitation, generation/receipt request, recipient, pending membership, and prior requested role. Return only IDs, reviewed destination role and lane; no addresses, hashes, send IDs, tokens or invitation content. Driver is a movement-only lane, not staff onboarding. A processing delivery (even with an expired lease), an unsettled generation or an unmatched binding aborts the transaction. The catalogue preflight in this directory remains a prerequisite; Phase A substitutes for neither a worker pause nor receipt reconciliation.
4. Keep the original service-role issue/accept/revoke commands, execution grants, audit behavior, and all queue rows untouched by Phase A. In the fixture, the identity provider's verified-recipient result is simulated before acceptance. The old confirmation path accepts once, replay is a no-op and a revoked invite stays revoked. A live view entry disappears when its old invitation resolves; it cannot issue, consume or requeue a link.
5. Roll back the entire rehearsal. Queue rows, guarded objects, scoped access and the same selected catalogue fingerprint are compared back to the baseline.

**Additional evidence on 6 December:** all three offline tests passed with no skips. The phase-A suite verified ten enquiry/history access cases before, during and after the transaction, then cover expiry and the distinction between a pending, accepted-and-assigned, and revoked coordinator. Two guard failures tested atomic refusal; one acceptance and one revocation each wrote the original audit event. No worker/provider ran. The tests performed no hosted Auth or extended-role cutover. Driver separation is covered by the plan rule; a real driver and external partner transition remains unproven.

### Still needed for the next phase

- Preserve original capability provenance after a real many-to-one role conversion. The current guard would not recognize a coordinator whose database value has been changed to `staff`. Its old checks must be replaced **together** with a scoped authority and audited lifecycle, not removed first or replaced with unconditional `staff` eligibility. Cover configuration and inherited history scope must continue to agree. Do not grant enquiry access merely because an invitation maps to a new role.
- Transition all four typed columns, the typed generation/finalize/grant/manage signatures and their reviewed grants; a preflight plan view does not replace these routines. Reconcile paused delivery with already-accepted provider receipts and rebind (if needed) without duplicate or replayable links. Exercise authenticated web callbacks with the exact candidate on an isolated stack, not a direct call as service role.
- Independently cover canonical client roles and request fingerprints, movement-only driver onboarding/redeem, partner approval boundaries, application runtime callers, unassigned and imported historical rows, and complete PostgreSQL/Auth/Storage restore. The previous 27 catalogue dependencies and the other legacy role references require explicit treatment; no command or cross-scope grant has been silently replaced.
