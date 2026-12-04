# Staff access — draft

Status: Draft references for later batch review. No UI has been implemented.

## References

- Staff access roster: [desktop](workspace-staff-access-list-desktop-draft-v1.png), [mobile](workspace-staff-access-list-mobile-draft-v1.png).
- Invite a staff member: [desktop](workspace-staff-invite-desktop-draft-v1.png), [mobile](workspace-staff-invite-mobile-draft-v1.png); invitation queued: [desktop](workspace-staff-invitation-queued-desktop-draft-v1.png), [mobile](workspace-staff-invitation-queued-mobile-draft-v1.png).
- Review a role change: [desktop](workspace-staff-role-review-desktop-draft-v1.png), [mobile](workspace-staff-role-review-mobile-draft-v1.png); saved: [desktop](workspace-staff-role-updated-desktop-draft-v1.png), [mobile](workspace-staff-role-updated-mobile-draft-v1.png).
- Review workspace-access revocation: [desktop](workspace-staff-revoke-review-desktop-draft-v1.png), [mobile](workspace-staff-revoke-review-mobile-draft-v1.png); revoked: [desktop](workspace-staff-revoked-desktop-draft-v1.png), [mobile](workspace-staff-revoked-mobile-draft-v1.png).
- Last-active-administrator safeguard: [desktop](workspace-staff-last-admin-desktop-draft-v1.png), [mobile](workspace-staff-last-admin-mobile-draft-v1.png).
- Administrator MFA gate: [desktop](workspace-staff-mfa-required-desktop-draft-v1.png), [mobile](workspace-staff-mfa-required-mobile-draft-v1.png).

## Mobbin comparison

- [Jobber — deactivate a team member](https://mobbin.com/flows/b5372408-f181-4a69-b373-e47eb69cc254): inspected the member roster, confirmation dialog with the consequence called out, and the updated deactivated status. Adapt the explicit review and visible result; Dynamic Solvents revokes only workspace membership and keeps the person's account and past work.
- [WorkOS — add a user](https://mobbin.com/flows/83a96065-f868-4874-8fd0-6ed9186039ca): use a focused invite step with a clear role selection and pending-invitation status.
- [Linear — invite a guest](https://mobbin.com/flows/33b82696-2a33-44e4-9059-4e8d5c5170bb): retain a concise invite form and make the granted scope visible. Dynamic Solvents uses its existing four assignable workspace roles.

## Verified permission and state rules

- Staff Access is a section inside Operational tools, visible only to Administrator and Portal Administrator accounts. These actions require the authenticated administrator check at AAL2; when it fails, the access list and controls stay hidden and the user is directed to Account security to verify the authenticator.
- Current assignable choices are Operations Controller, Coordinator, Director / manager, and Administrator. Legacy `staff` and `portal_admin` values are not offered as new choices. Navigation visibility follows the approved [role-aware workspace requirements](../workspace-navigation-design-requirements.md).
- Staff invitations can be pending, expired, revoked, or active. A pending invitation is not active access. The response can report an active account and a queued notification, or a pending invitation. Do not claim an email was delivered; show the returned access state and keep resend available for pending/expired records.
- Role changes update workspace permissions and preserve work records. The reviewed example makes newly available and unavailable destinations explicit; navigation changes only after the role update succeeds.
- Revoke review identifies the member and role, says workspace access will end while past records remain, and uses a labelled page rather than the current browser confirmation. A saved state says access is revoked; it must not imply account deletion.
- The database protects the last active Administrator. The route returns the exact conflict text `Keep at least one active administrator.`; show that no changes were made and keep the target active. Do not offer an override.
- Current list query is organization-scoped and capped at 500. Empty, loading, list failure, invitation retry and mutation/network recovery still need visual references. A failed command must preserve form input and allow retry; busy actions cannot submit twice.

## Open implementation questions for later

- Add explicit review and conflict recovery around role change, since the current page changes a role directly from its select-and-save form.
- Replace `window.confirm` for revocation with an accessible, labelled review state and prevent duplicate submission while saving.
- Preserve a return location through AAL2 verification if the auth flow supports a validated return path. The current Staff Access link only navigates to `/account-security`.
- Decide whether the user-facing destination label is “Staff access” while preserving the existing section label “Portal administration.”
