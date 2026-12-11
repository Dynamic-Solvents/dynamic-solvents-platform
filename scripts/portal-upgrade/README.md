# Archived portal transition, offline planner

**No-go by design.** This is an entrypoint for reviewing the next integration slice, not an upgrade or rollback runner. It includes no database driver, network client, app caller, SQL execution, migration-ledger update, or approval path. It opens one bounded, regular local JSON file read-only. URI/DSN arguments, connector environment variables and extra flags are refused; errors never print the supplied path or credentials. No output authorizes any action.

## Run

```sh
node --test scripts/portal-upgrade/archived-staff-transition.test.mjs
node scripts/portal-upgrade/archived-staff-transition.mjs \
  --evidence scripts/portal-upgrade/fixtures/historical-pre-d034.json
```

- **Exit 3:** exact reviewed synthetic source and catalog match. The report is still `NO_GO`. The two known fixtures distinguish a clean precursor from the extended historic precursor; they do not attest to a current, post-upgrade, or deployed database.
- **Exit 2:** invalid evidence/connection intent, unrecognised lineage, or drift. Drift means at least one reviewed source or catalog fingerprint remains recognisable but another pin differs. Fully unrecognised inputs are unknown. Both stop at pinning; no lower gate is evaluated.
- **Exit 0:** `--help` only. Do not turn exit 3 into a release-success signal.

## Where the evidence comes from

Pinned app base: [`7832c4099b5243193028f132ae541bf174cce9f7`](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/commit/7832c4099b5243193028f132ae541bf174cce9f7). The 11-test strict offline evidence lives in [draft #64 at `0e56c56be44440620a334ae1daad965c5b500600`](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/blob/0e56c56be44440620a334ae1daad965c5b500600/docs/release/portal-compatibility/RELEASE-RUNBOOK.md). Catalog fields are the five [fixture fingerprints](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/blob/0e56c56be44440620a334ae1daad965c5b500600/docs/release/portal-compatibility/synthetic-reference.json) for roles, directly typed columns, ACL snapshots (`aclFingerprint`), policies and routines. The rehearsal labels this same digest `access`; it fingerprints public ACL structure, not a key or credential. The example packets and pins are compact references only; no archived SQL or probe code is copied into this branch.

The clean source digest is SHA-256 of the lexically ordered lines `<git-blob-sha><two spaces><repository-relative migration path><LF>` for the 17 reviewed pre-D034 files of the pinned main tree (same October scheduler exclusions as #64). The historic digest hashes the exact bytes of the 61-entry [reviewed schema-only hash list](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/blob/0e56c56be44440620a334ae1daad965c5b500600/docs/release/portal-compatibility/historical-sql.json). Both record the separate shares-bridge blob. These are synthetic input identities, not deployment-ledger fingerprints, database exports, signs of authorisation, or evidence that any hosted upgrade is safe. Do not generate a new pin from an unreviewed target to make it match.

## Next handoff

Codex's database engineer owns the next guarded archive transition. The original archived D034 fails at SQLSTATE 42704 before a later corrective migration would run. Design an explicit reviewed forward bridge that preserves the existing history and aborts on unknown catalog, unresolved mappings, non-empty retired tables, or unsettled leases/receipts. Rehearse on real isolated Postgres/Auth/Storage with an independent restore and sender sink. Only then can the Auth/app lane design and verify canonical session/readiness routing and a single staff writer, independently of the older driver and client writers. Capture business pilot and explicit operator release approval last. This slice implements none of those state changes and does not contact staging or production.
