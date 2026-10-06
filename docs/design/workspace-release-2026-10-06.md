# Workspace release, 6 October 2026

The implementation follows the selected Action desk direction and the recorded workspace journey, role navigation, typography and motion research. The deployed v20 source is merged with the local public-email delivery history before applying this redesign; neither source is silently replaced. The subsequent v21 public mobile-performance release is also merged, retaining its responsive assets and invitation handoff.

## Design and behavior

- White navigation, self-hosted Inter, consistent Phosphor icons and restrained blue actions. Desktop queues use ruled rows; mobile uses labelled cards.
- Collapsed navigation reveals on pointer hover or keyboard focus without moving the work area or saving a preference. Explicit navigation controls save the per-user choice. Mobile navigation traps focus, closes with Escape and restores scrolling. Reduced motion removes transitions.
- Job links preserve validated queue filters. Selected movements have separate status, next action, requirements and current evidence. Rejected scans, revoked facts and superseded source rows cannot appear as current readiness evidence.
- Named documents, clients and access records replace manually typed identifiers in handover. Clients see their own requests, published milestones and explicitly shared files; internal charges and source extraction remain private.
- Settings sections have stable URLs, real navigation preferences and explicit dirty/save/discard behavior. Failed reads do not masquerade as empty records.
- Six MFA slots share an accessible native input for paste/autofill and leading zeroes. Verification establishes actual AAL2 before navigating through the central membership resolver. Either verified authenticator is supported; this does not require two consecutive challenges.

## Reliability

New submission receipts cover job creation, monetary charges, client requests and client publication. The receipt, business change and audit commit together. A key is scoped to the user, organization and operation; changed input receives a conflict. Concurrent retries wait for the same transaction. Retrying a revoked publication never regrants access.

Forms keep the original attempt after an uncertain response. Successful writes are distinguished from failed refreshes. Invitation and careers controls release busy state after connection failures and require reconciliation before repeating an uncertain command.

## Dependency audit decision

Sharp is updated to 0.35.5 throughout the dependency tree and source-map-js to 1.2.2. The production dependency audit has no vulnerabilities. Eight development-tool findings trace to the same unpatched braces stack-exhaustion advisory, [GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm), through trusted build/lint glob arguments. The registry's newest braces remains 3.0.3. Downgrading the current framework and deployment stack to old versions is not a compatible fix. CI blocks high/critical production findings and separately reports the full development audit. Recheck this exception when a compatible upstream fix is released.

## Verification scope

Domain and database tests exercise scoped authorization, receipts, rollback, source evidence and monetary precision. An isolated PostgreSQL 17 test uses two actual connections for commit/rollback contention. Chromium component tests exercise MFA, sidebar behavior and injected network failures. Production HTML and browser smoke tests check routes, assets and hydration.

The browser workspace screenshots use explicitly synthetic jobs, not customer data. Actual production MFA requires an account's authenticator device and is not represented by the local fixture. Local Safari execution requires operating-system libraries absent from this environment; CI installs browser dependencies and retains Safari and Edge device checks. Third-party ingestion controls remain subject to the project's existing provider permissions and trusted-scanning requirements.

## Invitation delivery

Dedicated staff/client invitation delivery is deployed and scheduled every two minutes, independently of operational notifications. Its credential stays inside database Vault; unauthenticated invocation returns 401. Both historical invitation queues were empty before activation. Pending client account setup cannot expose workspace projections. Queue health includes client invitation dead letters and stale leases.
