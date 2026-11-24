# Alert

An inline message with an icon, an optional title, body text and an optional action.

| Tone | Role | Use |
|---|---|---|
| `err` | `role="alert"` | Failed save, failed load, connection failed |
| `warn` | `role="status"` | Unconfirmed save ("The result is not confirmed yet…"), stale data |
| `ok` | `role="status"` | A server-confirmed result only |
| `info` | `role="status"` | Neutral guidance |

- **The text and colour carry the meaning.** The icon is decorative.
- **The create-job recovery copy and the "Start a new submission" action stay exactly as they are** (D-016).
- **Never use `ok` before the server confirms** (brand book §2.6).
