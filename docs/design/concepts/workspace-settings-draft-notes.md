# Workspace settings and account security drafts

Status: Drafts for review only; none is locked. Product UI implementation remains deferred.

## Mobbin references and adaptations

- [Lyssna — Settings](https://mobbin.com/flows/52dd4a03-cb37-4c89-8dda-de05eeb0ba88): separate account, organization, team and security destinations so users can find nested settings without mixing them into the work queue.
- [PandaDoc — Users](https://mobbin.com/flows/a53a9b45-119d-4a86-ac0d-e4f1848400fb): keep invitations and role-controlled access visible only in authorized admin workflows; a user's own settings must remain focused on their profile.
- [Linktree — Setting up two-factor authentication](https://mobbin.com/flows/067f7a4b-c1b8-4ae4-843e-06e83664a324) and [beehiiv — Setting up two-factor authentication](https://mobbin.com/flows/b1669e11-e7af-4f0c-aef3-fd6a18f4f032): show enrollment as an explicit scan-and-confirm flow, then show a clear enabled state.
- [Record Club — Changing an email](https://mobbin.com/flows/677c8381-4cde-4231-9fa5-fbcf97b7ab1d) and [Mobbin — Updating email address](https://mobbin.com/flows/de36975c-9dff-48e4-a696-7baa2f976b38): distinguish requesting an address change from confirming the new address.

## Verified product behavior and content limits

- Staff, clients, drivers and subcontractors share the Settings route but must get identity-specific navigation. Staff destinations must be role-gated; a Client sees Client portal, and an assignment user sees Assignments.
- Profile edits support full name and optional E.164 mobile phone. Email is read-only in Profile and managed in Account security. Organization and role are administrator-managed.
- The visible navigation preference is the expanded/collapsed sidebar choice saved locally per user on the device. On mobile, the menu opens from the blue menu button; there is no separate display preference.
- Account security includes TOTP enrollment, challenge/confirmation, factor removal subject to role safeguards, and verified-email change by confirmation link. Privileged staff roles (Administrator, Portal Administrator and Director manager) must complete MFA before sensitive access. Keep sign-in verification/setup first and do not show email maintenance during a sign-in challenge.
- A privileged user cannot remove their last authenticator; they must enroll and confirm a replacement first. If the authenticator is lost, email/password recovery does not reset MFA; the person must contact an administrator for identity-checked recovery.
- Do not invent recovery codes, passkeys, notification preferences, display density or admin-managed password rules. Password reset is reached from sign-in recovery; account setup/reset requires a verified email link.
- Use synthetic people and `.example` email addresses only. Keep profile/avatar once in the sidebar footer and never duplicate a profile in the top-right header.

## Profile references drafted

| Identity | Desktop | Mobile |
| --- | --- | --- |
| Operations Controller | [Draft](workspace-settings-staff-profile-desktop-draft-v1.png) | [Draft](workspace-settings-staff-profile-mobile-draft-v1.png) |
| Client | [Draft](workspace-settings-client-profile-desktop-draft-v1.png) | [Draft](workspace-settings-client-profile-mobile-draft-v1.png) |
| Driver / subcontractor account | [Draft](workspace-settings-driver-profile-desktop-draft-v1.png) | [Draft](workspace-settings-driver-profile-mobile-draft-v1.png) |

The same identity-specific Settings frame can host Profile, Security and Preferences tabs; each nested tab still needs its own references and states before implementation.

## Remaining screens and states

Still to draft in desktop and mobile: staff roles beyond Operations Controller, subcontractor profile, workspace-access section, Preferences with persisted sidebar choice and mobile drawer guidance, profile save success/validation/network failure, Settings and Account security load failure, unauthenticated redirect, authenticator status/list, sign-in challenge and invalid code, mandatory setup, QR/manual-key enrollment and code rejection, authenticator added/removal review/result and last-factor guard, lost-authenticator recovery, email-change form/queued confirmation/new-address confirmation/error, reset request and invalid/expired link, account setup/password set, password reset form/result, session-cookie error, return-path continuation, membership denial and pending-access recovery. These are gaps, not inferred features.

