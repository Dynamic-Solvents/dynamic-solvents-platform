# Board D build evidence

Each image shows the approved Board D design (left) beside the built page (right), at desktop 1440 px (`*-desktop.jpg`) and mobile 390 px (`*-mobile.jpg`). Built pages were captured from the production Worker build (`npm run start`) with reduced motion on.

**Careers** is captured in the approved empty state ("No public vacancies are listed right now." with Contact the team). The local Worker read vacancies from a throwaway local fake of the `published_career_vacancies` view on `127.0.0.1:54321`, with synthetic data only. No application code or real vacancy data was involved.

Decision record: PR #62 (Board D approved, Industries option B).

## Checks

| Check | Result |
|---|---|
| Copy, links and form fields (`tests/public-pages.test.ts`) | Original baseline hashes unchanged for every route |
| Approved exceptions | Breadcrumb and the "Other policies" links on /legal/* (marked `data-copy-exception`, kinds limited to `breadcrumb` and `other-policies`; the "On this page" menu was removed); Industries sentence shown once below the five cards, verified by rebuilding the old placement and matching the original hash |
| Copy diff against `main` | Only `/industries` main text differs (the approved option B change) |
| Horizontal overflow at 1440 and 390 | None on any of the 10 page types |
| Keyboard | Every focusable element shows a focus ring; FAQ questions open with Enter |
| Reduced motion | No running animations under `prefers-reduced-motion: reduce` |
| Careers states (synthetic fake) | Empty: heading and Contact the team link shown. Populated (two synthetic vacancies): "Current opportunities" lists both, and `/careers/<id>` returns 200 with the vacancy. Unavailable (fake returns 500): "Vacancies are temporarily unavailable." |
| About mobile hero | Same image (`ABT-01-portrait`) and alt text, reframed on `/about` only (`object-position: 50% 38%` under 900 px) so the walking team and trucks show |
| Careers mobile hero | Same image (`CAR-01-portrait`) and alt text, reframed on `/careers` only (`object-position: 50% 25%` under 900 px) so the driver's head and the cab show |
| Resources card 02 | The decorative counter now sits in the text area below the photo, as on the board |
| Routes, logo, forms | Unchanged: same routes, header and footer, `EnquiryForm` fields, validation and endpoint |

## Differences from the board, and why

- "Start an enquiry" keeps no arrow: an existing rule (`tests/public-refinements.test.mjs`) removes decorative arrows from that button.
- The FAQ photo has no "Start an enquiry" button and the Services contents menu has no "Request a quote" button: both would be new copy beyond the approved labels. The hero already carries the enquiry button.
- The legal draft notice has a warning icon instead of a "Draft" word, for the same reason.
- Resources and FAQ numbers (01, 02…) are CSS counters, so they are decoration, not new copy.
- The footer is the existing site footer (unchanged by Board D's rules).
