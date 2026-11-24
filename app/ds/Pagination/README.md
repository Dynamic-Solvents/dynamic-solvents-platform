# Pagination

**Previous · Page X of Y · Next**, built as links inside a `<nav>`.

- **First and last page:** the end link that has nowhere to go gets `aria-disabled="true"` and `tabIndex=-1`. This matches the existing queue.
- **760 px or narrower:** the three parts sit on one row, laid out as `minmax(0,1fr) auto minmax(0,1fr)` (D-016). Each link is at least 44 px tall.
- **`hrefFor(page)`:** must keep the current filters and `returnTo`. The queue uses its existing `pageHref`.
