# Boards A, B and C: account, design audit, errors and documents

Date: 5 December 2026. Status: **proposal, awaiting owner approval. Nothing here is built yet.**

- Board A: [`boards/A-auth-flow.jpg`](boards/A-auth-flow.jpg). Single screens are in [`screens/auth/`](screens/auth/), each at desktop (1440 × 900) and phone (390 px) size.
- Board B: [`boards/B-design-audit.jpg`](boards/B-design-audit.jpg).
- Source: [`source/auth-screens.html`](source/auth-screens.html) holds the exact spacing, colours and copy for the build. Open it with `?s=<screen>&m=0|1`.

## How these boards get built (owner instruction, 5 Dec 2026)

1. Every screen is designed first, as images at desktop (1440) and phone (390) size.
2. Nothing is built until the owner approves the images.
3. Once approved, Claude builds the front end to match the images exactly. The backend (server actions, database functions, data loaders) is kept. Each screen's front end is rebuilt from its image rather than patched.
4. Boards only show data the backend already provides, or mark it **Proposed**.

## Board A: sign-in, recovery and first-time setup

Board A extends the approved CAccount board: a split layout with the blue panel, a port photo and a white form panel. All people and addresses on it are fictional (D-031).

| # | Screen | Route | Key decision |
| --- | --- | --- | --- |
| 1 | Sign in | `/login` | A small grey "Forgot your password?" link sits on the Password label row. The site header and footer are removed; only "Back to website" remains. |
| 1e | Wrong email or password | `/login` | One alert at the top that never says which field was wrong, and a warning before sign-in pauses. |
| 2 | Forgot password | `/login/forgot` (new) | A page of its own with one field. The email typed at sign-in is carried over. |
| 3 | Check your email | `/login/forgot` (sent state) | The same message whether or not the account exists (OWASP). It names the email subject and the 1-hour expiry, with a timed resend and "try a different email". |
| 4 | Reset email | Supabase template | One button, the exact expiry time, and a "Didn't ask for this?" line. |
| 5 | Choose a new password | `/login/reset` | New password and confirmation, each with Show. Live checks against the existing rule (at least 12 characters). |
| 6 | Password updated | `/login/reset` (done state) | Signs out every session, then asks the person to sign in again (the 6-digit check follows where the role needs it). A confirmation email is sent. Today it redirects straight to `/operations`. |
| ! | Link expired or used | `/login/forgot?expired=1` | Email prefilled, one button sends a new link. Replaces today's one-line alert on `/login`. |
| MFA | Enter 6-digit code | `/login/mfa` | Six boxes that accept a pasted code and submit by themselves. Includes "Not you? Sign out". |
| Set-up | Link your authenticator | `/login/mfa` (enrol) | Step 2 of 2: a QR code, a key to type instead, and one code. This screen was never designed before. |
| Invite | Staff: set password | `/login/reset` from an invitation | Shows the role and who sent the invitation. The email field is locked. |
| Client | Client invitation | `/portal/invitation` | The same shell with client-portal wording and the yard photo. |

Research: Mobbin's web flows for "Resetting password" and "Forgot password", the SaaSFrame password-reset pattern library, the OWASP Forgot Password Cheat Sheet and the Untitled UI reset flow on Dribbble. The pattern they share is:

1. A quiet "Forgot password" link on the sign-in page.
2. A separate request page.
3. A neutral "check your email" page with resend.
4. Setting a new password with confirmation.
5. Returning to sign in.

Owner decisions needed:

1. Approve Board A as drawn.
2. Approve the change to sign out every session after a password reset.
3. Confirm the email sender address and that the Supabase reset-email template can be changed.

## Board B: built screens compared with their boards

| Rating | Screens |
| --- | --- |
| Far from design | `/login` (replaced by Board A), `/staff/intake`, `/staff/jobs`, `/staff/deadlines` |
| Partly matches | `/staff/today`, `/staff/dispatch`, `/staff/enquiries`, `/staff/director`, `/operations/people`, `/portal/request` |
| Close to design | `/portal`, `/portal/shipments/:id`, `/portal/team`, `/request-a-quote`, `/` |

Areas built with no design:

- 404 and error pages.
- The legacy `/operations/*` screens.
- The legacy `/driver/` app.
- Full-page boards for the public inner pages.
- The client Documents tab.
- Authentication, now covered by Board A.

## Board C: error pages and client Documents

Board: [`boards/C-errors-documents.jpg`](boards/C-errors-documents.jpg). Single screens are in [`screens/states/`](screens/states/); the source is [`source/states-screens.html`](source/states-screens.html).

| Screen | Route | Key decision |
| --- | --- | --- |
| Page not found | any unknown URL (`app/not-found.tsx`) | Keeps the site header and footer. A broken route line shows "off the route". Four quick links: services, quote, contact, login. |
| Something went wrong | `app/error.tsx` (new) | Says it isn't the visitor's fault and that an enquiry was not sent. Offers Try again, a reference code and urgent contact numbers. |
| Documents | `/portal/documents` (new) | Shared files grouped by shipment, newest first, with search and Download. Uses only `client_document_share_projection` (name, shipment, date shared). Category filters and file sizes were left out because the backend doesn't store them. |
| Documents, empty | `/portal/documents` | Explains when files appear. |
