# Design QA — login and sign-in MFA refinement

Date: 17 October 2026

## Screen direction

- Keep the branded port-truck image on the right on desktop and at the top on narrow layouts.
- Keep the logo at the viewport's top-left across aspect ratios, with a responsive 20–32 px left inset. Use the public header's dimensions: 84 px on standard desktop screens and 64 px on compact or short screens.
- Remove the “Private operations portal” eyebrow and the in-page back control from both screens. Browser history handles returning to the prior page.
- Increase the gap after the login intro before the email field: 52 px on desktop, 34 px on narrow screens, with smaller values on short screens to preserve the no-scroll layout.
- Keep the sign-in MFA's six visual code slots and existing verification behavior.

## Design references

The approved replacement mockups were selected before implementation:

- [Login](docs/design/auth-login-mfa-2026-10-17/screens/login.png)
- [Sign-in MFA](docs/design/auth-login-mfa-2026-10-17/screens/mfa.png)

## Implemented in the workspace

- The shared authentication shell applies the public header logo scale and horizontal alignment and no longer renders the eyebrow or a custom return button.
- Login uses a dedicated layout variant for the larger intro-to-email gap. Compact and short-landscape breakpoints reduce that gap to keep the full form visible.
- Sign-in MFA uses a dedicated layout variant with a smaller title, an explicit title-to-instruction gap, and additional separation from the brand mark. Short and landscape viewports use compact sizing.
- The approved MFA layout keeps recovery guidance available to assistive technology without adding it to the visual stack.
- Login and sign-in MFA omit the public navigation, hero copy, and footer.
- Public login links use the normal `/login` route, leaving back navigation to browser history.
- The protected workspace destination remains separate and preserved through password sign-in and MFA.
- Sign-in MFA uses six visual slots backed by one accessible numeric one-time-code input. Paste, autofill, leading zeroes, single-submit protection, retry errors, and automatic continuation after successful verification remain.
- Authenticator enrollment and account-security management keep their existing flows.

## Automated verification

- `npm test`: passed. Domain tests: 151 passed and one PostgreSQL concurrency test skipped because no isolated PostgreSQL container was configured; driver tests: 7 passed; UI contract tests passed; production build succeeded; rendered-page checks: 13 passed.
- `npm run typecheck`: passed.
- `npm run lint`: passed with 9 warnings and no errors. The warnings are the existing authenticator QR `<img>` warning and design-prototype lint warnings.

## Visual QA status

A connected browser screenshot and viewport comparison are unavailable in this session. The responsive layout remains visually unverified at desktop, tablet, mobile, short-landscape, keyboard, and zoom states. Automated checks and build output do not replace that comparison.

The live site was version 24 before the login and MFA refinement. That implementation was published in version 25, its QA record in version 26, and the top-left logo positioning update in version 27.

final result: login and MFA published in version 25; logo position updated in version 27; visual QA unverified
