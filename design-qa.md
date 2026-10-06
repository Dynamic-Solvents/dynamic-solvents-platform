# Dynamic Solvents loader, Home action and Team withholding QA — 4 October 2026

final result: passed

The scoped approved plan governs this pass. Product Design image-to-code/design-QA guidance was applied to the existing Site. The existing SVG truck and genuine mark are explicitly retained by the user; no new imagery or runtime replacement was needed.

## Comparison evidence

Source visual truth: `docs/release/qa-public-site-loader-cta-team-plan-2026-10-04/` contains published version-17 Home/loader and Home/About join captures. Implementation: `docs/release/qa-public-site-loader-cta-team-2026-10-04/`, captured from the freshly built Worker at `http://127.0.0.1:4192/`.

Eight full-view source/render comparisons and four focused comparisons were assembled together and opened. Source is left, implementation right. Both inputs match 390 × 844 or 1440 × 900 CSS pixels, device scale factor 1 and matching PNG dimensions. Phone composites are 804 × 844; desktop composites are 2904 × 900, including a 24px gutter. Viewer resizing of large composites is supplemented by focused 1:1 crops; neither source nor implementation is enlarged independently.

Evidence in `comparisons/`: `home-{390,1440}.png`, `loader-{390,1440}.png`, `home-join-{390,1440}.png`, `about-join-{390,1440}.png`, `cta-{390,1440}.png` and `loader-focus-{390,1440}.png`. States are settled Home, genuine pending loading at approximately the first quarter lap, and settled Home/About joins. Four recorded quarter-lap frames establish continued clockwise orbit; minor frame-phase differences are expected.

Keyboard captures: `home-focus-{390,1440}.png`. `home-actual-200-percent.png` uses native surface capture at verified Chrome tab zoom 2, CSS zoom 1 and visual viewport scale 1. This avoids Playwright's CSS-sized screenshot clipping at real browser zoom.

## Findings and comparison history

The inspected version-17 baseline showed the three approved corrections: a transparent Home action, oversized loader artwork/visible caption, and lingering Home/About people teasers. The code now uses opaque ivory/navy for the action, centred 128px/160px wordless loading artwork, and data-level teaser omission. Combined post-change comparisons were inspected without discovering additional application fixes. No actionable P0/P1/P2 finding remains; no P3 follow-up is required. Those intentional departures are governed by the approved plan.

| Required fidelity surface | Observed result |
| --- | --- |
| Fonts/typography | Archivo and Inter Tight hierarchy, weights and natural wrapping retained. Secondary action stays 16px/700. Visible loader caption removed; one clipped polite status retained. |
| Spacing/layout | Hero, primary action and crop preserved. Secondary action height matches the primary despite its thicker border. Small artwork is centred in the full-screen surface without caption space. Home process joins Resources and About region joins its quote band using ordinary padding; no empty teaser or spacer remains. |
| Colours/tokens | Ivory `#F6F5F0` and navy `#143650` give approximately 11.50:1 label contrast. Default, hover, active and focus remain readable, with a clear navy outline and ivory separation. Navy/sky loader theme retained. |
| Imagery | Same genuine logo, photographs, route ownership, responsive formats, decals and crops. Circle, logo and truck shrink proportionally. Only the truck orbits; ring/logo stay stationary. |
| Copy/content | “Explore services” and its destination retained. No visible loading caption. Team source and six null profiles retained, explicit release flag false; both teasers absent from server-rendered content. Legal particulars, Careers and other business content unchanged. |

## Verification

41 browser checks pass: eight Home viewport combinations; five genuine-pending loading sizes/states; 27 public destinations including Login; Team direct access/indexing. Reflow includes 320, 360, 390, 768, 1024 and 1440px, 844 × 390 landscape and a short 390 × 320 window. No horizontal overflow or page errors.

Seven destinations pass actual Chrome 200% tab zoom. All 23 retained consent/loading regression cases pass on this build: real fast/long/overlapping navigation, Back, preferences, hidden-tab pause, immediate release and focus/inert/scroll cleanup, five-second cookie timing, settings, storage failure, cross-tab behavior, stable form validation and no-JavaScript policy access.

Complete synthetic profiles cannot bypass the false Team release flag. Server-rendered checks cover absent teaser markup/links, retained neighbouring sections, Team 404 and sitemap omission. Typecheck passes; lint has zero errors and eleven unchanged prototype warnings, with zero findings in changed files/new QA scripts. UI 44/44; domain 67/67; rendered tests and fresh build 9/9.

This pass covers presentation/interaction in Chromium; physical Safari and the existing separate production mail-delivery, staff-MFA acceptance and company-domain tracks are not newly certified.

## Published verification

The same checked source is live as public Sites version 18. All 41 focused browser checks pass again on the public origin. Four clean unstubbed navigations have no console/page errors or failed assets. Publication and live evidence are in the scoped release directory. No application code changed after the local pass.

## Subsequent compact-header amendment — 4 October 2026

The user's subsequent request supersedes the retained Quote button in collapsed header states. Only the shared collapse media rule changes: hide `.ps-header-quote` and move `.ps-mobile-menu` to the right with an automatic left margin. Expanded desktop navigation, hero quote actions and the Quote link inside the compact menu remain available.

Source/render evidence: `qa-public-site-loader-cta-team-2026-10-04/live/home-390.png` and `qa-public-site-compact-header-2026-10-04/header-390x844.png`, combined at 804 × 844 pixels in `comparison-mobile.png` and opened together. Both inputs use 390 × 844 CSS pixels, density 1. The latest image intentionally removes the header Quote action; typography, photography, logo, hero composition and the readable secondary button match. Desktop 1440 × 900 and landscape 844 × 390 captures were also opened. No new image assets or font/colour changes; no P0/P1/P2 findings.

Eleven browser cases pass, covering 320/360/390/768/1024 widths, both 1099/1100 width boundary states, 1440 × 500/501 height boundary states, ordinary desktop and landscape. Hidden header action is skipped in keyboard focus; the menu Quote link and Escape close remain functional; no overflow/page errors. UI 44/44 and rendered tests/fresh build 9/9 pass. Final result remains passed for the revised header.
