# DS staff access setup

The staff access screen manages `staff` and `portal_admin` memberships for the current DS organisation. It does not manage client accounts or legacy operational roles.

Before use in an environment:

1. Apply `20260923030000_staff_access_management.sql` through the reviewed Supabase migration process. Do not apply it to production until staging checks pass.
2. Configure `NEXT_PUBLIC_SITE_URL`, `EMAIL_PROVIDER_API_KEY`, and `EMAIL_FROM` for that environment. Verify the sender with Resend. Invitation links use `/auth/confirm`, where the recipient explicitly accepts the link before setting a password.
3. Set Supabase Auth's email OTP expiration to **one hour** to match the pending invitation expiry in the migration. Keep email confirmation enabled. Disable public new-user signup for the invite-only workspace.
4. Enable TOTP enrollment and verification. An existing active administrator must enroll and verify a TOTP factor at `/login/mfa` before managing staff.

New accounts remain inactive until they accept the invite and set a password. Confirmed existing accounts become active when granted access. Revocation disables the DS membership immediately; the Auth account and other memberships remain. Failed email delivery leaves a pending record that the administrator can resend from the portal.

In staging, use synthetic addresses to verify new account acceptance, existing account grant, expired invite resend, role changes, last-admin protection, cross-organisation rejection, and direct URL/API denial after revocation. Inspect the audit records for each grant, acceptance, role change, and revocation.
