# Board D: public inner pages

Status: **approved by the owner: Board D with Industries option B.** Built in draft PR #63 (not merged or deployed). This PR stays design-only.

Board: [`boards/D-inner-pages.jpg`](boards/D-inner-pages.jpg). Single screens (desktop 1440 px and mobile 390 px) are in [`screens/inner/`](screens/inner/). Source: [`source/inner-screens.html`](source/inner-screens.html) (`?s=<page>&m=1` for mobile, `&v=b` for Industries option B).

## Why

The home page follows the C + B direction (D-032): photo bands, bento grids, one navy block, a route line. The inner pages share the hero but below it they are uneven: short pages look empty, and each page uses a different card style. Board B listed them as "built with no design".

## Rules kept

- **Wording unchanged (D-029).** Every sentence on the board is the page's current copy. The only additions are navigation labels: the breadcrumb ("Home / page") and "On this page", which the approved Services board already used.
- Same routes, forms and links. Existing photography only (`public/media`).
- Tokens from [DIRECTION.md](DIRECTION.md). Buttons: blue `#56AEFF` with ink text, black pill, or white pill on photos.

## Page by page

| Page | Layout |
|---|---|
| About | Hero → full-width truck photo band with the commitment text and a glass checklist → three portrait photo cards joined by the route line (01 Reliability, 02 Safety, 03 Professionalism) → quote call to action |
| Services | Hero → sticky "On this page" menu beside six alternating photo + colour cards (white, blue, navy) with the three checks and "Quote this service" → regional road photo band → quote call to action |
| Industries | Hero → photo bento, Importers large, four smaller tiles, headings only → navy strip with the shared sentence once and "Discuss your requirements" (option B, approved) |
| Safety & compliance | Hero → three photo cards (dangerous goods, bonded, documentation) → photo + navy "Prepare the right review" checklist → navy "Four checks" route with photos → quote call to action |
| Resources | Hero → three cards: FAQs (blue), Company profile (white with photo), Insights (navy, faded photos, "Coming soon") |
| Careers | Hero (no enquiry button) → photo beside the "No public vacancies" card |
| Contact | Hero → three coloured contact tiles → hours strip → navy "How can we help?" beside the form |
| FAQs | Hero → numbered questions, first two open, beside a sticky photo with "Start an enquiry" |
| Company profile | Hero → navy profile card with "View company profile" beside a photo → Transport capability (blue) and Visibility and safety (white) |
| Legal (7 pages) | Short blue header → contents menu with links to the other policies → amber draft notice and a reading column of about 68 characters |

## Decision (made)

1. Board D: **approved** as drawn.
2. **Industries copy.** Today the same sentence ("Transport requirements are reviewed with your team before cargo, equipment and routing are confirmed.") sits under all five industry cards. Both options are on [`boards/D-industries-options.jpg`](boards/D-industries-options.jpg):
   - ~~**Option A (default):** keep the sentence under every card, as live. This keeps the current copy exactly.~~ **Superseded:** no longer the default.
   - **Option B: approved by the owner.** Show the sentence once, in the closing navy strip. This is the approved copy change under D-029, and the only one besides the navigation labels.

## After approval

- Build in a separate implementation PR, page by page against these images, with matching 1440 and 390 px built-vs-design evidence.
- Routes, form behaviour and the logo stay unchanged.
- Keep the copy baseline in `tests/public-pages.test.ts` intact. Isolate the approved navigation labels and option B as named exceptions rather than re-baselining whole pages.
