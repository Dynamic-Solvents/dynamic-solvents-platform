# Design QA — login and sign-in MFA refinement

Date: 17 October 2026

## Screen direction

- Keep the branded port-truck image on the right on desktop and at the top on narrow layouts.
- Match the public header logo's dimensions: 84 px on standard desktop screens, 64 px on compact or short screens, aligned to the same page gutter.
- Remove the “Private operations portal” eyebrow and the in-page back control from both screens. Browser history handles returning to the prior page.
- Increase the gap after the login intro before the email field: 52 px on desktop, 34 px on narrow screens, with smaller values on short screens to preserve the no-scroll layout.
- Keep the sign-in MFA's six visual code slots and existing verification behavior.

## Design references

The replacement mockups were created before implementing this refinement:

- [Login](docs/design/auth-login-mfa-2026-10-17/screens/login.png)
- [Sign-in MFA](docs/design/auth-login-mfa-2026-10-17/screens/mfa.png)

## Implemented in the workspace

- The shared authentication shell applies the public header logo scale and horizontal alignment and no longer renders the eyebrow or a custom return button.
- Login uses a dedicated layout variant for the larger intro-to-email gap. Compact and short-landscape breakpoints reduce that gap to keep the full form visible.
- Login and sign-in MFA omit the public navigation, hero copy, and footer.
- Public login links use the normal `/login` route, leaving back navigation to browser history.
- The protected workspace destination remains separate and preserved through password sign-in and MFA.
- Sign-in MFA uses six visual slots backed by one accessible numeric one-time-code input. Paste, autofill, leading zeroes, single-submit protection, retry errors, and automatic continuation after successful verification remain.
- Authenticator enrollment and account-security management keep their existing flows.

## Automated verification

- `npm run test:domain`: 151 passed; 1 PostgreSQL concurrency test skipped because no isolated PostgreSQL container was configured.
- `npm run test:driver`: 7 passed.
- `npm run test:ui`: 54 passed.
- `npm run test:rendered`: production build succeeded and all 13 rendered-page checks passed.
- `npm run typecheck`: passed.
- `npm run lint`: passed with 9 warnings in untouched image/documentation files.

## Visual QA status

A connected browser screenshot and viewport comparison were unavailable in this session. The responsive layout remains visually unverified at desktop, tablet, mobile, short-landscape, keyboard, and zoom states. Automated checks and build output do not replace that comparison.

The live site was version 23 before this refinement.

final result: implementation verified; visual QA unverified
