# Retired membership retention, not staff conversion

This stacked checkpoint follows [the guarded archived enquiry bridge (#67)](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/pull/67) and uses the same [strict archive invocation](ARCHIVED-ENQUIRY-BRIDGE.md#repeat-this-proof). It runs synthetic PGlite only; no production data, migration ledger, app route or issuer changes. Both strict tests passed (2 passed, 0 skipped).

## Handle inactive history and stop on unresolved active inputs

| Input | Decision |
| --- | --- |
| Old active administrator, director, coordinator | Retain old staff authority, role and scope unchanged. This slice does not retype or reissue them. |
| Driver | Retain existing dedicated authority; no staff mapping. |
| Inactive finance-only | Preserve exact retired label and membership identity. No new access. |
| Inactive subcontractor | Preserve exact external-history identity. No new staff or external access. |
| Inactive generic staff, portal admin, director manager or operations controller | Preserve exact old role for history; mark review required, never guess a replacement. |
| Any active unresolved or retired role | Refuse before generating a disposition or DDL, with SQLSTATE `23514`. Original archive also prevents updating these inactive rows to active. Never remove the CHECK or relabel the row to get past the stop. |

The scratch continuation writes owner-only disposition annotations keyed to **the original organization and membership ID**. There is no target-role field, grant, reactivation, data cleanup, or copy of a credential. The referenced source row is retained, with the same audit actor, enquiry history actor, and old revoked invitation/requested-role links. Existing scope still governs history: no new access from being in the disposition list. Anonymous, authenticated and worker roles get no annotation/decision access. The old staff, driver, and client authority is not changed.

The strict fixture preserved six inactive records and all three history families across the real enquiry bridge and disposition step, comparing row digests and twenty-two role/MFA perspectives. Six attempted active transitions were refused by the original archival CHECK, and the owner-only guard also refused the corresponding proposed activations and an unseen active label in synthetic evidence without modifying any memberships. Full rollback removed annotations and restored the starting catalogue. This proves retention, not a way to delete the old enum or to accept real active unmapped history.

## Smallest next independent typed object (documented, not changed)

Start with **one** direct typed object, `public.escalation_policies`'s `escalation_policy_operations_read`. Today's archived policy is authenticated SELECT only and calls `private.has_org_role(organization_id, ARRAY['administrator','director','coordinator']::public.portal_role[])`. Only move this read predicate to an explicitly typed-independent helper scoped to the **same old authority**; don't modify the shared role helper, any other policy, the menu, policy definitions, scheduler, escalation writes, or any issuer. Both active and retained historical policy definitions are visible to the same eligible team today. The replacement must preserve that, including not inventing an `is_active` filter.

| Scope case | Observed original/retention result | Required result after the future one-policy switch |
| --- | --- | --- |
| Same organization, active administrator/director, AAL2 | Own current **and** retained policy definitions | Same two definitions, no other org |
| Same organization, active administrator/director, AAL1 | No rows | No rows |
| Same organization, active coordinator with normal session | Own current and retained definitions | Same, no privileged access beyond this read |
| Other operator's authorized admin | Their own definition only | Same, no other org |
| Driver, inactive, retired finance, external or unmapped staff | No rows | No rows |

Prove exact parity against isolated sessions if that next change is approved: one dependency removed (not the other 35), unchanged grants/issuer bodies, scope, row values and rollback. Nothing in this branch implements the next switch. The older WP-2 still stops before the archival role conversion; later policies and enum/queue consumers, real auth/storage restore and operator acceptance remain **NO-GO**. Do not use the scratch SQL to update an applied migration or ledger.
