# Staff client access and publication — draft

Status: Draft. These views are for batch review and remain unlocked; do not implement until approved.

## Draft references

- Administrator/Portal Administrator client organisations and member roster: [desktop](workspace-client-access-admin-desktop-draft-v2.png), [mobile](workspace-client-access-admin-mobile-draft-v2.png).
- Client-member invitation sent: [desktop](workspace-client-invitation-saved-desktop-draft-v2.png), [mobile](workspace-client-invitation-saved-mobile-draft-v2.png).
- Create client organisation: [desktop](workspace-client-organisation-create-desktop-draft-v1.png), [mobile](workspace-client-organisation-create-mobile-draft-v1.png).
- Organisation created, no members yet: [desktop](workspace-client-organisation-created-desktop-draft-v1.png), [mobile](workspace-client-organisation-created-mobile-draft-v1.png).
- Revoke active member review: [desktop](workspace-client-access-revoke-review-desktop-draft-v2.png), [mobile](workspace-client-access-revoke-review-mobile-draft-v2.png).
- Member access revoked: [desktop](workspace-client-access-revoked-desktop-draft-v1.png), [mobile](workspace-client-access-revoked-mobile-draft-v1.png).

## Role boundaries verified against routes and policy

- Operations Controller, coordinator, and other active staff can link an accepted job to an active client organization and publish milestones or share/revoke a verified, clean document on a linked job.
- Creating a client organization, inviting a client member, and revoking a client membership require portal-administrator permission and AAL2 MFA: Administrator or Portal Administrator only.
- Director/Manager has the External accounts and Director overview navigation, but current `requirePortalAdmin` / `canInviteStaff` does not grant client-member administration to `director_manager`. The current `ClientOperationsPanel` uses a broader `isDirector` flag and renders those actions to Director/Manager; this design follows the server permission boundary and records the front-end mismatch for later implementation alignment.
- The current staff client GET returns active organizations and recent requests but does not return client membership or active-share lists. The revoke-member screen therefore needs a scoped member roster query before implementation; it must never ask staff to enter an opaque membership UUID.

## Mobbin comparison

- [WorkOS — adding a user to an organization](https://mobbin.com/flows/83a96065-f868-4874-8fd0-6ed9186039ca): use an organization-scoped member table and selected-user invitation, not an unscoped email-only action.
- [Linear — inviting a guest](https://mobbin.com/flows/33b82696-2a33-44e4-9059-4e8d5c5170bb): make invitee scope and access role explicit, then show a pending invitation in the member list.
- [Microsoft Loop — sharing settings](https://mobbin.com/screens/d8cf4563-0457-42e9-8834-0ac7edf89661): make audience scope explicit before applying access.
- [Chronicle — sharing access list](https://mobbin.com/screens/0f8ddeb2-051d-4435-a487-0be045481556): keep who-can-access context beside the scope control; Dynamic Solvents still shares only an explicitly chosen verified document and linked job.

Do not expose staff-only client publication controls to a client. A client sees only accepted linked jobs, approved milestones, confirmed ETA when present, and explicitly shared verified documents. Exclude internal notes, charges, driver details, and exact GPS.

See [client request, milestone and document-publication drafts](workspace-client-publication-draft-notes.md) for the Mobbin comparison, screen references, and the remaining staff API read dependencies.
