# Design QA — login and sign-in MFA redesign

Date: 17 October 2026

## Selected references

- Login: `/workspace/generated_images/exec-45e37f2d-899c-4338-9c0b-76b1fe2d19f6.png`
- MFA: `/workspace/generated_images/exec-d28c8daa-7665-4553-89f3-e4461eb7d679.png`

## Implemented in the workspace

- Shared full-screen authentication layout with the approved logo and branded port-truck photo.
- Login and sign-in MFA omit the public site header, hero copy, and footer.
- The icon-only back link returns to the sanitized public page that initiated login; direct entry falls back to `/`.
- The protected workspace destination is preserved separately through password sign-in and the MFA challenge.
- Sign-in MFA uses six visual slots backed by one accessible numeric one-time-code input. Paste, autofill, leading zeroes, single-submit protection, retry errors, and automatic continuation after successful verification are retained.
- Authenticator enrollment and account-security management keep their existing flows.

## Automated verification

- `npm test`: passed; one optional PostgreSQL-container concurrency test was skipped because `SUBMISSION_POSTGRES_CONTAINER` was not configured.
- `npm run typecheck`: passed.
- `npm run lint`: passed with existing warnings in the account-security QR image and archived design prototype files.
- TOTP interaction test: passed for six slots, pasted codes, leading zeroes, duplicate-submit protection, and retry focus.
- Rendered login assertion: passed for the branded image and accessible back control, and for the absence of public navigation and footer.
- No live Supabase authenticator challenge was performed; provider verification tests use the repository's test provider.

## Visual QA blocker

No local prototype screenshot, connected-browser interaction, viewport fit check, or side-by-side visual comparison was captured. Browser control is unavailable in this session. The Sites workflow says to skip preview when its Browser control tool is unavailable; the Product Design image-to-code gate requires visual QA and says to stop if prototype capture or comparison is blocked. The responsive layout therefore has not been visually verified at the requested desktop, tablet, mobile, short-landscape, keyboard, or zoom states.

The published Site remains on version 22. Deployment is held until the required visual QA can be completed.

final result: blocked
