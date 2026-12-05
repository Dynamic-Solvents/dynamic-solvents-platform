# Board D build evidence

Each image shows the approved Board D design (left) beside the built page (right), at desktop 1440 px (`*-desktop.jpg`) and mobile 390 px (`*-mobile.jpg`). Built pages were captured from the production Worker build (`npm run start`) with reduced motion on.

Decision record: PR #62 (Board D approved, Industries option B).

## Checks

| Check | Result |
|---|---|
| Copy, links and form fields (`tests/public-pages.test.ts`) | Original baseline hashes unchanged for every route |
| Approved exceptions | Breadcrumb and "On this page" / contents menus (marked `data-copy-exception`, kinds limited to `breadcrumb` and `on-this-page`); Industries sentence shown once below the five cards, verified by rebuilding the old placement and matching the original hash |
| Copy diff against `main` | Only `/industries` main text differs (the approved option B change) |
| Horizontal overflow at 1440 and 390 | None on any of the 10 page types |
| Keyboard | Every focusable element shows a focus ring; FAQ questions open with Enter |
| Reduced motion | No running animations under `prefers-reduced-motion: reduce` |
| Routes, logo, forms | Unchanged: same routes, header and footer, `EnquiryForm` fields, validation and endpoint |

## Differences from the board, and why

- "Start an enquiry" keeps no arrow: an existing rule (`tests/public-refinements.test.mjs`) removes decorative arrows from that button.
- The FAQ photo has no "Start an enquiry" button and the Services contents menu has no "Request a quote" button: both would be new copy beyond the approved labels. The hero already carries the enquiry button.
- The legal draft notice has a warning icon instead of a "Draft" word, for the same reason.
- Resources and FAQ numbers (01, 02…) are CSS counters, so they are decoration, not new copy.
- The footer is the existing site footer (unchanged by Board D's rules).
