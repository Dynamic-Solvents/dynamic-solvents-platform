# Mobile performance release — 6 October 2026

The public site now avoids downloading authentication and decorative animation code before visitors need it. Invitation and recovery links still clear credentials from the URL immediately and retain the existing session verification, redirects and recovery options. Decorative motion loads on scroll intent or subsequent public navigation, respects reduced-motion/data-saving preferences and cleans up on navigation.

Approved artwork retains its original masters and route ownership. Smaller AVIF/WebP exports include a correctly sized 768px portrait hero for common 412px mobile screens, tighter non-hero image sizes and a smaller lossless WebP logo. Initial body text uses one variable Inter Tight font across the same 400–700 weight range, with the same character sets. The two fonts used above the fold are preloaded. Tailwind scans application source instead of design prototypes and documentation. The 404 logo avoids loading the image component library, and public forms no longer load the legacy client navigation module. Numbered steps use the existing navy palette for sufficient contrast.

## Measurements

These are Lighthouse simulated-mobile tests against the locally built production Worker. They are laboratory results, not live PageSpeed Insights, real-user Core Web Vitals or search rankings. Benchmarks ran without concurrent builds or browser QA. The final audit has no run warnings.

| Page | Performance | FCP | LCP | Blocking time | Layout shift |
| --- | ---: | ---: | ---: | ---: | ---: |
| Homepage before this pass | 69 | 3.86s | 5.02s | 118ms | 0 |
| Homepage final | 88 | 2.10s | 3.44s | 121ms | 0 |
| Containerised final | 89 | 2.08s | 3.08s | 190ms | 0 |
| Contact final | 87 | 2.30s | 3.22s | 206ms | 0 |

The final homepage scores 100 for SEO, accessibility and best practices. Three repeat tests immediately before the final hero-size/form refinement each scored 88 for homepage performance. Intermediate service/contact scores of 75/73 exposed the legacy form dependency; those are not original before-release baselines. Detailed measurements are recorded in `2026-10-06-performance-results.json`.

The 95–100 performance target has not been reached. Further gains should target critical CSS delivery, initial HTML/hydration work and font timing while preserving public navigation and private authentication. The currently measured LCP remains above the 2.5-second good threshold. These improvements can be pursued now; traffic is needed only for representative real-user measurements and useful query/enquiry comparisons. TBT is a lab diagnostic, not real-user INP.

## Verification

- Cloudflare build, bundle isolation, all 13 rendered-page checks, all 44 interface/contracts, and TypeScript pass.
- Lint: zero errors, nine existing warnings outside this change. Diff whitespace checks pass.
- Twelve Chromium scenarios cover 390px/1440px public pages/navigation, deferred motion, reduced-motion/data-saving preferences, ordinary anchors, invitation/recovery/expired links, interrupted requests, blocked-session recovery and failed code loading. Contact and quote validation/submissions use intercepted API responses and do not create real enquiries.
- Approved master hashes, route ownership and responsive image dimensions pass; mobile screenshots preserve layout and artwork.
- Publication preserves Worker runtime/bindings and the retained site's public audience/runtime configuration. Deployment receipts and live verification accompany this release.

## Indexing and local discovery

A valid IndexNow key and an accepted notification confirm submission, not indexing. Google sitemap processing and engine crawling do not require more visitor activity. Submit changed public URLs after publication, check actual receipts, and leave the already registered sitemap in place. Bing indexing visibility still requires the owner's Bing Webmaster API key in GSC Wizard.

`2026-10-06-local-discovery.md` contains ready business details, listing copy and the next local-search actions. Publishing a Google Business Profile or customer-facing address still requires confirming the existing profile, owner access and whether customers visit a staffed location or the company serves them at their premises.

References: [Core Web Vitals](https://web.dev/articles/vitals), [Lighthouse performance scoring](https://developer.chrome.com/docs/lighthouse/performance/performance-scoring), [IndexNow](https://www.indexnow.org/documentation).

## Published receipts

Cloudflare Worker version 9 is live at 100% traffic, retaining all seven bindings, compatibility settings and observability. Retained Sites version 21 published successfully with runtime environment revision 3 unchanged. All 26 live public pages, four preview checks and twelve live Chromium scenarios passed. HTTP apex redirects to HTTPS.

IndexNow accepted all 26 changed URLs with HTTP 200 and key validation complete; this confirms received notifications, not indexing. Google still reports the existing sitemap pending with zero warnings/errors. Full identifiers and responses are recorded in `2026-10-06-performance-deployment.json` and `2026-10-06-performance-live-verification.json`.
