# Auth email templates

Supabase sends these emails, so the HTML lives in the Supabase dashboard, not in the app.
Copy each file into **Authentication → Emails → Templates** for the project.

| File | Template | Subject |
|---|---|---|
| `reset-password.html` | Reset password | Reset your Dynamic Solvents password |

## Why the link goes to `/auth/confirm`

The button points to `/auth/confirm?token_hash=…&type=recovery`, not to `{{ .ConfirmationURL }}`.

- `/auth/confirm` shows a page with a **Continue** button. The token is only used when the person presses it.
- Mail scanners that open links ahead of the reader therefore cannot use up the one-time link.
- The same route already handles staff invitations (`type=invite`).

## Limits

- Supabase does not give templates the person's name or the exact expiry time, so the copy says "one hour after it was sent".
- Email clients ignore web fonts and `<style>` blocks, so every style is inline and fonts fall back to Arial.
- Design reference: `docs/design/tideline/screens/auth/email.jpg`.
