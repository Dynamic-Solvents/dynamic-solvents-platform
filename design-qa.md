# Public website release design QA — 3 October 2026

final result: passed

This result covers the rendered public presentation and the preserved sign-in layout. It does not certify legal compliance, full live intake/access acceptance or the separate operations pilot.

The approved Regional Chapters references and the revised written opening-only viewport, spacing and motion specifications govern this release. Genuine branding, route-owned photographs and the later sign-in/access behavior are retained. The intentional legal expansion and withheld Team navigation supersede older copy/screens.

Evidence is in `docs/release/qa-public-site-2026-10-03/`. Production Worker pages were inspected in Playwright Chromium at matching viewport/state. Source and rendered captures were combined and opened together, including full opening and focused header, form, footer and legal-reading comparisons.

| Fidelity surface | Evidence and result |
| --- | --- |
| Typography | Home and Reefer desktop/mobile opening comparisons retain Archivo/Inter Tight, weights, line breaks and hierarchy. Legal reading is at least 16px with 1.5 line height. Sign-in retains the newer access copy/layout and its stable form. |
| Spacing | 232 responsive checks across 29 destinations found no overflow or inherited body-section minimum heights. Openings fill the viewport with safe content growth. Following sections remain sized to content. 28 destinations pass actual Chrome 200% zoom. |
| Colours | Matched opening, transparent navigation, ivory service/legal surfaces and navy footer inspected together. Legible dark/light hero labels and action treatments retained. Focus and error states remain distinct. |
| Image fidelity | Home/Reefer comparisons retain the approved crops, truck DS decals and image proportions. Media tests verify all 20 master hashes, route ownership, native-size limits and AVIF/WebP delivery budgets. |
| Content | Full server text, six policies/45 sections, official forms and contents anchors verified. Contact/Quote contracts and legacy values pass. Team is withheld; no placeholder vacancy/portrait is published. Restricted profile access uses a working request action. |

P2 corrections: sign-in's shared header/footer was outside the public CSS scope and its opening did not consistently fill the viewport; it now uses the scoped frame and viewport sizing while preserving access behavior. The restricted profile's broken primary action was replaced with an email request. The mobile cookie inventory uses readable stacked descriptions instead of dense small table cells. A lingering Home Team link was removed consistently with the deferral.

After these corrections, the application was rebuilt and recaptured. The responsive matrix has zero findings/page errors; genuine 200% zoom passes; keyboard/menu reversal, contents links and legal reading pass 30 cases. Forms pass four isolated scenarios, motion passes ten cases and consent/loading passes eighteen checks. No P0/P1/P2 presentation discrepancy remains open.

The old prototype reserves screen height for body sections; that spacing is superseded by PLAN-REVISION.md. Native form controls, the specified shorter field/section spacing, richer legal text and deferred Team links are deliberate differences. Full and focused comparisons in `qa/` retain those contexts.

Remaining factual, operational and dependency exceptions are recorded separately in `docs/release/public-site-incorporation-result-2026-10-03.md` and `FINAL-VALIDATION.json`; this visual pass does not turn them into production-acceptance results.

Final hosted-cookie disclosure follow-up: the observed essential Cloudflare security cookie is documented. Typecheck and all nine rendered tests (including a fresh build) pass again; focused 320/390/1440px cookie layouts pass with zero overflow/page errors and their screenshots were inspected. No P0/P1/P2 presentation discrepancy remains.
