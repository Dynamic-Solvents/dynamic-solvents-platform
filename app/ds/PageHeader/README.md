# PageHeader

The title row at the top of a page, with:
- an optional breadcrumb (for example `Jobs /`)
- the page `h1`
- optional meta, such as a status pill or a count
- action buttons on the right

- **`titleId`:** makes the `h1` focusable from code (`tabIndex=-1`). That's where focus goes after a successful retry when the retry control has gone (D-016).
- **760 px or narrower:** the header stacks, and the action buttons become full width (PLAN §4).
- **One primary action per header.**
