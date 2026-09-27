# External accounts — draft

Status: Draft desktop/mobile references for later batch review. No UI has been implemented.

## References

- Manager list, invitation form and active movement access: [desktop](workspace-external-accounts-desktop-draft-v1.png), [mobile v2](workspace-external-accounts-mobile-draft-v2.png).
- Invitation queued result: [desktop v2](workspace-external-invitation-queued-desktop-draft-v2.png), [mobile v2](workspace-external-invitation-queued-mobile-draft-v2.png).
- Review one movement-account link: [desktop](workspace-external-link-review-desktop-draft-v1.png), [mobile](workspace-external-link-review-mobile-draft-v1.png); linked result: [desktop](workspace-external-link-saved-desktop-draft-v1.png), [mobile](workspace-external-link-saved-mobile-draft-v1.png).
- Revoke review: [desktop v2](workspace-external-revoke-review-desktop-draft-v2.png), [mobile](workspace-external-revoke-review-mobile-draft-v1.png); saved result: [desktop v2](workspace-external-revoked-desktop-draft-v2.png), [mobile](workspace-external-revoked-mobile-draft-v1.png).

## Mobbin patterns

- [Customer.io — invite a team member](https://mobbin.com/flows/b9a3df57-713b-49a4-8a48-ff447a311cdd): review identity, role and workspace scope separately; adapt the focused user-details step and clear pending status, while using only Dynamic Solvents' Driver and Subcontractor choices.
- [Eventbrite — invite a user](https://mobbin.com/flows/afa107f7-5d02-4e4b-8c04-35d73d19de86): show the invited person in the roster after the action and distinguish pending from joined.
- [Height — invite a guest](https://mobbin.com/flows/04f7ae38-6037-4034-b356-f84041938e57): keep the granted scope visible. Dynamic Solvents' grant is limited to one movement with a fixed end date.
- [Perplexity — invite a contributor](https://mobbin.com/flows/8b84e08b-1501-4110-9f03-5a37c9e147e6): show the invite/access result in context instead of making delivery claims.

## Verified permission and access rules

- Manager page access is Administrator, Portal Administrator or Director/manager, scoped to the authenticated organization.
- Invitable roles are Driver and Subcontractor contact. The invitation action can return an active account or pending setup with delivery status queued. Queued does not mean delivered.
- GET returns only active membership flags, plus non-revoked, non-expired movement grants. An inactive membership is ambiguous between pending and revoked, so use a neutral `Inactive` treatment unless a response supplies the distinct state.
- A movement grant is organization-scoped and specific to one movement. Linking requires an active account with the same role; drivers must match the grant's driver membership. Review the exact account, role, movement and fixed expiry before linking.
- Expiry is read-only in this interface; the current command contract does not edit it. A grant's linked user can be changed only within its type restrictions.
- Revoking an external membership makes it inactive, marks its invitation revoked, and revokes every active movement grant linked to it. Past work and audit records stay in the workspace. The GET list omits revoked grants; do not create a revoked-history list from this endpoint.
- Inactive status should be neutral, not red. A linked live grant requires an active membership; keep synthetic example data consistent across views.

## Remaining states

Initial loading, empty members/grants, load error/retry, invitation validation and network retry, invitation already queued/busy, link eligibility empty, link version conflict/network retry, revoke permission denial and network retry remain to design. Show the selected values after recoverable failures and disable duplicate submission while saving.
