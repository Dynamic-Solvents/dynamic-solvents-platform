# Revised design QA — 7 September 2026

The report below is archived evidence for the previous design, not the current redesign. Its passing findings do not apply to the new target.

Current selected visual: `C:\Users\DellUser\.codex\generated_images\019f511d-adcf-7570-8aae-298a6ab3c4d2\exec-927847e6-21c9-4740-b341-a58bd383c15e.png` (864 × 1821 full-page desktop concept). Intended checks: 1440 × 1000 desktop and 390 × 844 mobile, 1× density, normal/reduced-motion states.

Current blockers:

- [P1] The page still uses repeated provisional imagery, not the selected port/reefer/bulk/people/Cape Town imagery. The user-operated Gemini workflow begins with `docs/media/01-hero-keyframe.md`; no final hero film is supplied.
- Copy: unsupported office/network claims were removed; images are illustrative and legal pages are labelled drafts. Final factual copy awaits the client information pack.

Post-fix implementation evidence:

- Desktop: `C:\Users\DellUser\Documents\Codex\dynamic_solvents\site\output\playwright\home-desktop-full.png`, 1440 × 4440 pixels from a 1440 × 1000 CSS viewport at 1× density.
- Mobile menu: `C:\Users\DellUser\Documents\Codex\dynamic_solvents\site\output\playwright\home-mobile-menu.png`, 390 × 844 pixels from the same CSS viewport and 1× density.
- Normalised full-view comparison: `C:\Users\DellUser\Documents\Codex\dynamic_solvents\site\output\playwright\editorial-comparison.png`; source and implementation were each normalised to 864 pixels wide and placed side by side on a 1728 × 2664 canvas. The source ends at 1821 pixels because the implementation adds the approved milestone and portal-development sections.

The matched comparison confirms the Archivo/Inter Tight editorial hierarchy, white-space rhythm, light palette, compact controls, isolated header/footer logos and asymmetric section flow. The implementation deliberately uses original, provisional copy rather than replicating unsupported mock claims. Browser checks found no horizontal overflow at either viewport, all images loaded after direct delivery, the complete mobile menu opened, reduced-motion left zero hidden reveal sections, and the console reported zero errors/warnings in the fresh session.

Comparison history: the first capture showed a development overlay caused by a stale optimiser URL and did not qualify. The Worker now returns a safe no-store 404 when its optional asset binding is absent, while every app image renders a direct static URL. A fresh browser session then loaded every image without the overlay. Final QA remains blocked only by the P1 production-media gap above; repeat the same comparison after approved Gemini assets replace the provisional images.

## Archived previous-design evidence

**Source and evidence**

- Source visual truth: `C:\Users\DellUser\.codex\generated_images\019f511d-adcf-7570-8aae-298a6ab3c4d2\exec-a090efb5-d2e9-464c-8e5b-c99a037b1891.png`
- Desktop implementation: `C:\Users\DellUser\Documents\Codex\dynamic_solvents\site\qa-home-desktop-top.png`
- Mobile implementation: `C:\Users\DellUser\Documents\Codex\dynamic_solvents\site\qa-home-mobile.png`
- Full-view comparison: `C:\Users\DellUser\Documents\Codex\dynamic_solvents\site\qa-comparison-top.png`
- Focused proof/coverage comparison: `C:\Users\DellUser\Documents\Codex\dynamic_solvents\site\qa-comparison-lower.png`
- Desktop viewport: 1440 x 1000, homepage opening state.
- Mobile viewport: 390 x 844, homepage opening state.

**Findings**

- No remaining P0, P1 or P2 visual issues.
- Typography: final headings use an 800 optical weight with controlled wrapping and a compact line height, restoring the strong hierarchy of option 3. Body copy remains readable at 16px with restrained small labels.
- Spacing and layout: the split hero, capability rail, editorial services, four-step process, proof section, coverage list and quote CTA retain the source hierarchy. The responsive layout collapses cleanly at mobile width with no horizontal overflow.
- Colors and tokens: the source's orange/navy accents were intentionally replaced by the user-specified `#56AEFF` and `#000000`. White and cool neutral surfaces provide accessible contrast.
- Image quality: supplied logo artwork is used directly. Hero, container-yard and compliance photography are real raster assets generated for their measured slots; no placeholder art, CSS drawings or substitute logo is present.
- Copy and content: claims are limited to discovery-backed capabilities. Unconfirmed phone and email details are explicitly marked pending rather than invented.
- Browser console: no warning or error messages in the final desktop capture.

**Comparison history**

- Iteration 1: [P1] Homepage headings rendered too lightly compared with option 3. Fix: applied a consistent 800 weight to display headings. Post-fix evidence: `qa-home-desktop-top.png` and `qa-comparison-top.png`.
- Iteration 1: [P2] Earlier generated mockup contained unverified contact details. Fix: replaced them with explicit pending-confirmation messaging and kept the working contact form as the safe action.
- Post-fix comparison: no actionable P0/P1/P2 differences remain. Brand-color differences are intentional user overrides.

**Primary interactions tested**

- Mobile menu opens and exposes the complete navigation.
- Quote form fields accept text, email, phone, service, route, date and consent input.
- Quote form submits to the designed confirmation state.
- All nine routes return successfully.
- Desktop and mobile layouts were browser-rendered and checked for overflow.

**Follow-up polish**

- Replace pending phone/email text when the client supplies final contact routing.
- Connect quote and contact submissions to the approved email, CRM or database before public launch.

Previous design result: passed (superseded; not valid for the current implementation).

final result: blocked
