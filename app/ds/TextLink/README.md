# TextLink

A wrapper around `next/link`, styled with the action accent (`--ds-state-link-*`).

- **Running text:** underlined.
- **`standalone`:** for actions in their own cell, such as "Open job". There is no underline at rest, the label is medium weight, and the underline appears on hover. Always give these an `aria-label` that names the record, for example `Open DS-24118`.
- **`disabled`:** only for the two ends of pagination. It sets `aria-disabled="true"` and `tabIndex=-1`, which matches the current queue behaviour.

## Don't

- Style a link to look like a primary button.
- Use a link to start an action. Use `Button` instead.
