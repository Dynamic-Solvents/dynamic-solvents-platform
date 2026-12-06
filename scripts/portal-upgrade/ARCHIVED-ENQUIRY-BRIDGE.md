# Archived enquiry scope: first executable bridge, not a release migration

This is an **offline PGlite scratch test** stacked on [the read-only lineage planner (#66)](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/pull/66). It exercises the actual historic `public.enquiries` scope policy in a controlled transaction, not a duplicate shadow table. It never patches or replays the ledger, alters the archived role values, or introduces a staged application route. The earlier [strict #64 rehearsal](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/blob/0e56c56be44440620a334ae1daad965c5b500600/docs/release/portal-compatibility/RELEASE-RUNBOOK.md) supplies pinned evidence. No connector or deployed instance is used.

## Repeat this proof

Use an isolated checkout of this draft and the repository's locked Node dependencies. Supply reviewed **local schema-only** files and the three evidence files from exact #64 commit `0e56c56be44440620a334ae1daad965c5b500600`:

```sh
DS_ARCHIVE_BRIDGE_STRICT=1 \
DS_HISTORICAL_SQL_DIR=/absolute/path/to/reviewed/archived/supabase/migrations \
DS_PORTAL_REHEARSAL_DIR=/absolute/path/to/pinned/docs/release/portal-compatibility \
node --test scripts/portal-upgrade/enquiry-scope-pre-d034.test.mjs
```

The loader verifies all 61 archived SQL files, the #64 platform shim and inventory/hash list, and the exact existing D034 and shares files before using them. No credentials or DSNs. Without both directories strict mode fails instead of reporting success from a skip. The SQL artifact checks for the expected WASM PGlite fixture and pinned transaction marker before any DDL. Each attempted phase rolls back, including on failure. Do not copy this SQL into a deployment workflow.

## What actually changed inside the fixture

- The archive has `enquiries_scoped_read`, not `enquiries_staff_read`. The bridge alters that **actual** policy to use an explicit enum-independent scope helper. It does not create a dummy alias or install main's different permissive rule. The existing parent-linked enquiry history policy remains unchanged.
- It retains active same-organization membership, AAL2 for legacy administrator/director, and assignment or current cover for a legacy coordinator. A driver, inactive user, or historical unmatched label is not automatically mapped to a staff capability. Only authenticated policy evaluation can invoke the helper; no worker or anonymous grant. No role value, table, queue or issuer changes during policy conversion.
- The scratch gate refuses catalogue/predicate drift, unresolved active roles, pending staff invitation or unresolved sender/generator. A completed invitation remains the legacy issuer's responsibility. Local claiming, simulated sink receipt, verification and acceptance preserved the existing one-audit/retry contract after the policy change; no provider was called.

## Verified and still no-go

The strict archived integration fixture passed: fourteen expected enquiry/history contexts before, after and after rollback, plus cover expiry. The old enquiry policy's **one direct enum dependency** was removed (37 → 36 across both enums and their arrays). The remaining catalogue inventory, roles and issuer bodies/ACLs were otherwise identical; failure cases rolled back and the pre-bridge ledger was never written.

**Do not run original WP‑2 or a hosted migration from this.** Even with the first policy decoupled, original WP‑2 still expects the absent object (SQLSTATE `42704`) on the initial reviewed archive; with retained finance rows it first stops at `23514`. A restricted old-enum removal independently refuses the remaining dependencies (`2BP01`). The next reviewed bridge must carry explicit role-lifecycle/provenance and disposition for the other 36 direct/array objects plus transitive runtime consumers and shared invitation authority. It must coexist with an agreed ledger/forward transition, or stop. Real isolated Postgres/Auth/Storage, concurrency and recovery and the app/Auth switch remain outstanding. Nothing is ready for deployment.
