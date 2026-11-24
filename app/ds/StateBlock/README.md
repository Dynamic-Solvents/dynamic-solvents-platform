# StateBlock

What a list or panel shows when it isn't showing data.

| Kind | Role | Queue copy (existing, kept word for word) |
|---|---|---|
| `loading` | `role="status"`, polite | "Loading jobs…" |
| `empty` | none | "No open jobs" / "No jobs recorded yet" / "No jobs match these filters", followed by the existing guidance |
| `error` | `role="alert"` | The existing error text, plus a `Button` with "Retry loading jobs" |

- **Spinner:** decorative, and it stops moving when the user prefers reduced motion.
- **The wording always comes from the screen.** This component never invents copy.
- **Focus after a retry** follows D-016:
  - leave focus where it is if the user has moved elsewhere
  - otherwise keep it on the retry control if that is still on the page
  - otherwise move it to the queue heading
