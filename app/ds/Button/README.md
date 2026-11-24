# Button

A native `<button>` with four Studio variants.

| Variant | Use |
|---|---|
| `primary` | The **one** main action in a view (D-019), for example "New job" or "Create job". Near-black fill |
| `secondary` | Everything else: Refresh, Apply filters, Retry |
| `ghost` | Low-emphasis actions inside panels, such as Cancel or Close form |
| `danger` | Destructive actions, such as Cancel job or Revoke. It must always open a review dialog first |

## Props

- **`size`:** `"md"` (36 px) or `"sm"` (30 px). On screens 760 px wide or narrower, every button is at least 44 px tall.
- **`pending` + `pendingLabel`:** keeps the rest colours, swaps the label (for example "Creating…"), sets `aria-busy` and ignores repeat clicks.
- **`icon`:** a decorative Phosphor icon, hidden from screen readers. The button must always have a text label.

## States

All eight states come from `--ds-state-button-*`. See the brand book, §2.5.

## Keyboard

Native button behaviour applies: Enter and Space activate it. The focus ring is the 2 px action outline.

## Don't

- Use a button for navigation. Use a link instead, for example `TextLink` for "Open job".
- Disable a button to explain a rule. Keep it enabled and explain the rule in the response.
- Put two primary buttons in one view.
