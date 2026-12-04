# WP-01 visual evidence

The [implementation draft](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/pull/45) starts from architecture commit `9970606a8ec7178b73ec794a4629ec74b8879f15`. These are full-page captures of the local build at 1440 and 390 CSS pixels after image decode, with reduced motion enabled for stable review. Both career detail examples use fictional records. No staging site or production was used.

| Page | 1440 px | 390 px |
| --- | --- | --- |
| Home | [Desktop](final/home-1440.jpg) | [Mobile](final/home-390.jpg) |
| About | [Desktop](final/about-1440.jpg) | [Mobile](final/about-390.jpg) |
| Services | [Desktop](final/services-1440.jpg) | [Mobile](final/services-390.jpg) |
| Industries | [Desktop](final/industries-1440.jpg) | [Mobile](final/industries-390.jpg) |
| Careers | [Desktop](final/careers-1440.jpg) | [Mobile](final/careers-390.jpg) |
| Career detail and application (fixture) | [Desktop](final/careers-00000000-0000-4000-8000-000000000001-1440.jpg) | [Mobile](final/careers-00000000-0000-4000-8000-000000000001-390.jpg) |
| Closed vacancy (fixture) | [Desktop](final/careers-00000000-0000-4000-8000-000000000002-1440.jpg) | [Mobile](final/careers-00000000-0000-4000-8000-000000000002-390.jpg) |
| Contact | [Desktop](final/contact-1440.jpg) | [Mobile](final/contact-390.jpg) |
| Request a quote | [Desktop](final/request-a-quote-1440.jpg) | [Mobile](final/request-a-quote-390.jpg) |
| FAQs | [Desktop](final/faqs-1440.jpg) | [Mobile](final/faqs-390.jpg) |
| Resources | [Desktop](final/resources-1440.jpg) | [Mobile](final/resources-390.jpg) |
| Safety & compliance | [Desktop](final/safety-compliance-1440.jpg) | [Mobile](final/safety-compliance-390.jpg) |
| Company profile | [Desktop](final/company-profile-1440.jpg) | [Mobile](final/company-profile-390.jpg) |
| Legal: privacy | [Desktop](final/legal-privacy-1440.jpg) | [Mobile](final/legal-privacy-390.jpg) |
| Legal: terms | [Desktop](final/legal-terms-1440.jpg) | [Mobile](final/legal-terms-390.jpg) |
| Legal: popia | [Desktop](final/legal-popia-1440.jpg) | [Mobile](final/legal-popia-390.jpg) |
| Legal: cookies | [Desktop](final/legal-cookies-1440.jpg) | [Mobile](final/legal-cookies-390.jpg) |
| Legal: accessibility | [Desktop](final/legal-accessibility-1440.jpg) | [Mobile](final/legal-accessibility-390.jpg) |
| Legal: paia | [Desktop](final/legal-paia-1440.jpg) | [Mobile](final/legal-paia-390.jpg) |

## Verification

- [Copy baseline fingerprints](source-copy-hashes.json) were captured before the restyle. The app PR's automated check verifies the rendered title, text, navigation and link order, and control attributes. Browser baseline and final snapshots also matched across all 19 views.
- Local Home Lighthouse 13.7.0: mobile performance 94, accessibility 100; desktop performance 95, accessibility 100. No remote page was audited. Home screenshots were unchanged by the final quote-only contrast fix.
- Desktop and mobile keyboard traversal and mobile menu Escape/focus return passed. A targeted WCAG A/AA axe run at 390 px reported no violations across all 19 views; this is automated coverage, not a conformance certification.
- Contact, quote and the synthetic career application were exercised with local mocked endpoint responses. No messages, uploads or enquiries were sent to a live backend.
