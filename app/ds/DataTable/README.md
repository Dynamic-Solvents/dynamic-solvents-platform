# DataTable

A real `<table>` with hairline borders between rows. It follows PLAN §4 and D-016.

- **Wide screens:** fixed column widths (`width`, for example `"32%"`), 16 px cell padding and 1 px `line` borders between rows. There is no zebra striping.
- **760 px or narrower** (including 200% zoom): the same table is restyled into stacked rows. Each cell shows its `data-label` (from `mobileLabel`, or the header text) beside its value. Screen readers still see a table.
- **Text wraps** (`overflow-wrap: anywhere`). Nothing is clipped, and the table never scrolls sideways.
- **Rows can't be clicked.** Put a link in a cell, such as the job link or "Open job" (PLAN §4).
- **`busy`:** sets `aria-busy` on the table area while a refresh for the same query is running. The rows stay visible (D-016 R1).
- **`caption`:** required. It is hidden by default, because the page heading already shows it.
- **`headerHidden`:** for action columns such as "Open record". The header text stays available to screen readers.

## Don't

- Make a whole row clickable.
- Shorten a "Next action" to save space.
