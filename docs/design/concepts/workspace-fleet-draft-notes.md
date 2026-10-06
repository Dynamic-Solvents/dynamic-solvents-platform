# Fleet visibility — draft

Status: Draft references for later batch review. No fleet UI has been implemented.

## Draft references

- Operations Controller fleet overview with a disabled-tracker empty map and unavailable locations: [desktop](workspace-fleet-overview-desktop-draft-v1.png), [mobile](workspace-fleet-overview-mobile-draft-v1.png).

## Mobbin comparison

- [Felt — selected map record](https://mobbin.com/screens/58a17ddb-ae85-48cf-96d8-aa8c632517d7): use a clear selected-record panel and status legend so the map is secondary to the vehicle record. Dynamic Solvents shows no pins while the Ezitrack adapter is disabled, and does not expose a position as proof of delivery.
- [AirOps — review inbox](https://mobbin.com/screens/f93ab7e5-6eff-4952-b5af-fc16246ec34e): the focused row plus explicit review action pattern also informs the alerts workstream; vehicle rows remain scannable without adding risk scores.

## Verified fleet data and role boundaries

- Staff can read organization-scoped fleet observations. The response includes vehicle reference, tracker identifier, active flag, observed/received timestamps, optional coordinates, movement/assignment references, freshness, adapter state, and last sync.
- Live Ezitrack access is currently disabled. With that control off, the endpoint marks all observation freshness unavailable; the draft therefore shows no live markers, coordinates, or movement association.
- Tracker positions are internal observations, not proof of driver identity, pickup, delivery, or job completion. Keep that boundary adjacent to the location view.
- Vehicle registration is Administrator / Portal Administrator AAL2 only. Its input contract is vehicle reference and tracker identifier; this route has no user-edit action for assignment or dispatch.
- No verified vehicle-availability field is present in this endpoint or screen. Do not label vehicles available/out-of-service, claim spare capacity, or show an assignment-conflict cause without a confirmed source. Treat availability conflicts as an open product/data question.
- A stale observation can be shown only when the provider is enabled and the returned freshness is `stale`; it must remain explicitly historical. The current workspace's provider gate is disabled, so only the unavailable state is drafted here. A stale-state reference is pending.

## Still to draft

- Administrator vehicle registration form and saved/validation/conflict states.
- Provider-enabled stale observation, with the last-reported time visually separated from a live position.
- Assignment-conflict resolution only after its actual vehicle-availability rules are confirmed.
- Fleet empty/loading/error and refresh-retry states.
