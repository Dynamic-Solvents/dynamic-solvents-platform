# Public site motion and scroll stability

Built screenshots (1440 and 390 wide, scrolled first so every reveal has fired): `services`, `legal-privacy`, `faqs`, each `-desktop.jpg` / `-mobile.jpg`.

## What changed
- **"On this page" menu removed** from /services and /legal/*. Content is one full-width column; legal reading text keeps a 68-character measure. Section `id`s kept.
- **Legal "Other policies"** now sits at the foot of each document as a links block, marked `data-copy-exception="other-policies"` (only links to other `/legal/*` pages). Copy baseline hashes are unchanged.
- **Scroll jumping:** the only scroll-dependent element was the sticky contents menu (gone). `.ip-faq-photo` is no longer sticky. The page header is the only remaining sticky element. `main` clips horizontal overflow so sideways reveals can never widen the page.
- **Reveals (`data-reveal`, server-rendered, no new JS):** section heads `up`; alternating cards and photo/text pairs `left` / `right`; photos, bands and bento tiles `zoom` (bento staggered with `--reveal-i`); FAQ items `up` staggered; final call to action `up`; home page below the fold only. None on the hero, navigation, forms, breadcrumb or errors.

## Checks
- `npm run test:scroll` (`tests/scroll-stability-browser.mjs`): 1024x1366 and 820x1180 on /services, /legal/privacy, /faqs, /about. Scroll never decreases, bottom reached, layout shift after load 0.
- `node tests/motion-evidence-browser.mjs`: no horizontal overflow on 17 public pages at 1440 and 390; reduced motion and no-JavaScript runs both show all 59 `[data-reveal]` elements at computed opacity 1.
- Known, unchanged: a web-font swap at first paint shifts the hero text (CLS about 0.13 on /about and /faqs). It happens before scrolling and is not counted by the scroll test.
