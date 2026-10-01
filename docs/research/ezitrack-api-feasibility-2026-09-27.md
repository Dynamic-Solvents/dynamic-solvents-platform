# Ezitrack vehicle tracking integration readiness

Research date: 27 September 2026. Scope: connect Dynamic Solvents' existing GPS-Server Mobile / Ezitrack Server 4.34 vehicle tracker to the internal workspace. Public vendor documentation and local source inspection only. No provider account was accessed or changed, no API key was created, and no external service was contacted.

## Decision

The workspace has the internal fleet page, organisation-scoped observation storage, a database command that validates and records observations, and a `TrackerAdapter` interface. The Ezitrack adapter and live polling are intentionally disabled. An actual connector cannot be implemented safely from the public documentation alone: GPS-Server says the API specifications are downloaded inside the account's Control Panel, so the deployed API contract, account entitlement, and response shape are not publicly established.

Proceed with a server-side, read-only connector after the account owner supplies the API documentation and confirms the account gates below. Do not embed the provider's hosted map. Keep coordinates in the existing staff-only fleet view; do not expose them to clients or drivers or treat them as evidence of driver identity, pickup, delivery, or temperature.

## Verified vendor facts

- GPS-Server provides account-level API keys and supports restricting a key to an allowed IP address. Its Control Panel's **Manage Server → Server** section provides downloads for the API and webhook documentation. [API settings](https://docs.gps-server.net/control_panel/api.html), [server settings](https://docs.gps-server.net/control_panel/server.html), and [FAQ](https://docs.gps-server.net/FAQ/FAQ.html).
- API use is a configurable user privilege. The provider's privilege documentation describes API-call and webhook daily limits, with a default of 100 per day in that configuration; this does not establish the limit or remaining quota on Dynamic Solvents' account. [Privileges](https://docs.gps-server.net/control_panel/privileges.html), [account usage](https://docs.gps-server.net/top_panel/my_account.html).
- The provider says its GPS-Server-hosted map must not be shown on another website because of traffic and connection load. This rules out embedding that map; it does not by itself establish permission to redistribute coordinate data or use another map. Confirm internal display and data-use rights with the account owner/provider before live use. [FAQ](https://docs.gps-server.net/FAQ/FAQ.html).
- The provider directs users to their logged-in Control Panel for the API documentation. Public pages do not define the endpoint, authentication parameters, supported bulk operations, history fields, pagination, or a supported polling interval for this account. [FAQ](https://docs.gps-server.net/FAQ/FAQ.html).

## Existing workspace support

- `lib/phase4/fleet.ts` defines `TrackerAdapter` and `TrackerObservation`; `disabledEzitrackAdapter` throws while the provider gate is closed.
- `app/api/operations/fleet/route.ts` reads latest observations and provider health within the signed-in staff member's organisation. Vehicle registration is administrator-only.
- `20260922140000_phase_four.sql` stores provider observations with a source timestamp and content hash, rejects unknown trackers and implausible coordinates/times, handles exact replay idempotently, and associates the observation with the movement assignment valid at that time.
- `app/operations/fleet/FleetPanel.tsx` shows unavailable/fresh/stale state and internal coordinates. With polling disabled, the UI correctly reports location as unavailable.
- `docs/product/phase-four-implementation.md` already requires account entitlement, API specification, vehicle identifiers, internal display rights, rate limits, and device cadence to be verified before implementing polling.

## Required account confirmation

Before enabling code or configuring a worker, confirm from the existing Ezitrack account:

1. The account plan and user have API access enabled, and the owner permits this internal workspace integration.
2. A redacted API specification and a redacted sample response for current vehicle positions and, if supported, observation history. Remove API keys, passwords, account IDs, and personal data before sharing.
3. How API authentication works, whether the key can be limited to a dedicated integration user, the configured daily quota and current usage, and any IP allowlist requirement.
4. Stable tracker/object identifiers and which registered vehicles they map to. Do not use driver identity fields unless separately reviewed and needed.
5. Provider-supported request cadence, bulk-fetch/history behavior, timestamp timezone/precision, coordinate units, and how missing/offline objects are represented.
6. Written confirmation of internal coordinate display, retention, and any restrictions on storage or map rendering. If IP allowlisting is mandatory, confirm the Sites runtime can satisfy it before selecting it as the worker location.

These are documentation/permission checks; this plan creates no new paid service or account and makes no pricing assumptions.

## Implementation sequence after the gate

1. Implement the exact documented read-only API contract behind `TrackerAdapter`, using a least-privilege server-side secret. Never call GPS-Server from a browser or put the API key in client-visible configuration.
2. Validate payload size, schema, identifier, coordinates, and timestamp. Preserve source observation time and stable source ID; do not guess at timezone or synthesize observations for offline devices. Keep records scoped to the configured organization and registered trackers.
3. Schedule sync no more frequently than the confirmed device update cadence and provider quota allow. Persist attempt/success/error health, prevent overlapping runs, bound history windows and retries, and fail closed on malformed or ambiguous data.
4. Keep the existing internal list/map view and assignment-at-observation-time relationship. If a separate map renderer is chosen, review its source, terms, and cost first; no map provider has been selected in this change.
5. Validate with a redacted provider sample in contract tests, then perform one controlled, read-only account test. Check stale/offline behavior, duplicates, late observations, revoked trackers, organisation isolation, API limits, worker interruption, and recovery before enabling production polling.

## Sources

- [GPS-Server API settings](https://docs.gps-server.net/control_panel/api.html)
- [GPS-Server server settings](https://docs.gps-server.net/control_panel/server.html)
- [GPS-Server privileges](https://docs.gps-server.net/control_panel/privileges.html)
- [GPS-Server account usage](https://docs.gps-server.net/top_panel/my_account.html)
- [GPS-Server FAQ](https://docs.gps-server.net/FAQ/FAQ.html)
