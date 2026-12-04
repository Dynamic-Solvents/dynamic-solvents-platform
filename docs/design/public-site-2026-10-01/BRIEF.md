# Dynamic Solvents public-site design brief

Status: visual design approved on 2026-10-02. The step-by-step IMPLEMENTATION-PLAN.md is ready for Luna Max; application implementation starts after Implement Plan.
Design owner: this chat. Intended implementation model: Luna Max.
Source checkout: /workspace/dynamic-solvents-platform, branch work, baseline commit 5661d612552712002c25053413d85ddbe263d487.
Review scope: the future MAIN public website. The separate coming-soon site and operational portals are outside this redesign.

## User requirements

- Improve the existing main website's structure and design.
- Ground the visual concepts explicitly in inspected Mobbin references.
- Create complete header-to-footer review images before implementation. Final review screens are whole pages, not section crops.
- Use a transparent top navbar on every page, retaining readable links across light and dark imagery. No white navbar strip.
- Expand Services and Resources dropdowns with useful destinations; design those destination pages too.
- Create every photographic asset for this design; a photo belongs to ONE public route and must not appear on any other route.
- Keep the DS brand and genuine logo.
- Brand every visible truck cab door/side panel with the genuine DS logo at realistic decal scale, following the user's supplied port-truck reference. Preserve perspective, panel seams and lighting; leave containers plain. The logo is an intentional shared brand asset, not a reused photograph.
- Present DS as built for South Africa and sub-Saharan Africa broadly. Do not invent priority countries, offices, routes or network reach.
- Add Meet the Team. All member names, roles, biographies and portrait spaces are placeholders pending the user's real content.
- Design each page section deliberately, then show the complete page.
- Include appropriate motion graphics AFTER image approval.
- Deliver a deterministic, section-by-section implementation handoff for Luna Max.

## Workflow and approval

This folder is the design deliverable, not an implemented website.
Complete assets, desktop pages, key mobile layouts, section specifications and motion states.
Then collect the user's visual feedback and revise affected images/specifications.
The image-confirmation gate is fulfilled: the user approved the complete set on 2026-10-02. Application implementation starts when the user chooses Implement Plan after switching to Luna Max.
When implementation is authorised, follow IMPLEMENTATION-PLAN.md in order, use IMPLEMENTATION.md and the exact source files in this folder; do not re-ideate, regenerate approved assets or select another style.
Do not replace the live coming-soon site or deploy the main website unless separately authorised.

## Source authority

Use docs/release/client-information-pack.md, particularly "Response reconciliation — 8 September 2026", for business facts.
Confirmed public facts:
- Dynamic Solvents (Pty) Ltd; established in 2021; registration 2021/480980/07.
- Cape Town, South Africa; no public street address.
- Telephone 021 873 9008; tel:+27218739008.
- General email info@dynamicsolvents.co.za.
- WhatsApp and urgent after-hours enquiries 064 228 8544; https://wa.me/27642288544.
- Monday to Saturday, 08:00–17:00, SAST.
- South Africa and sub-Saharan Africa, subject to cargo, route and operational review.
- General break-bulk/consolidation, containerised, reefer, dangerous and bonded goods.
- Flat-deck trailers, skeletal triaxles and heavy-duty trucks.
- Company vehicles have tracking monitored around the clock. This does not authorise a public live-tracking feature.
- Approved profile URL: https://drive.google.com/file/d/1K3IZPls4PVwFxZejKd3itLHNHa8EHQLq/view.
Do not invent fleet counts, success rates, customer logos, testimonials, certification marks, exact countries/corridors, employee identities, office addresses or public vacancies.
Generated people/equipment are illustrative; write alt text accordingly. They are not identified as DS employees or owned equipment.
Legal documents keep their existing draft/review status and wording.

## Information architecture

Primary header: Company, Services, Coverage, Resources, Contact; Login utility; Request a quote CTA.
Use these dropdown destinations, preserving every existing route:
- Company: About /about; Meet the team /meet-the-team; Careers /careers; Company profile /company-profile.
- Services: overview /services; Containerised deliveries /services/containerised; Break-bulk & consolidation /services/break-bulk; Reefer containers /services/reefer; Bonded & non-bonded cargo /services/bonded; Import & export coordination /services/import-export; Dangerous goods /services/dangerous-goods; Who we help /industries; Safety & compliance /safety-compliance.
- Coverage: /coverage, a new dedicated page.
- Resources: overview /resources; Cargo planning guide /resources/cargo-planning-guide; Quote checklist /resources/quote-checklist; FAQs /faqs; Company profile /company-profile; PAIA guidance /legal/paia.
- Contact: /contact.
- Request a quote: /request-a-quote.
- Login: retain /login as the existing access gateway.

Desktop dropdowns use native details/summary disclosures with aria-controls, so they work before JavaScript loads. Each Services/Resources menu's first link is its overview. Open on click, Enter or Space; JavaScript adds Escape, outside-click and focus-leave closing. Keyboard Tab reaches every link. Do not require hover or use ARIA menubar roles.
Compact navigation below1100px: logo left, compact Request a quote link and menu summary right. Full-width menu below the header; native accordions for Company, Services and Resources. Close on route selection or Escape; Escape returns focus to the summary. Use a scrolling, non-modal disclosure without a focus trap. Content breakpoints are separate:900px desktop,600px tablet.
Header is 88px desktop /72px mobile, positioned transparently over the hero. Hero imagery extends to the page's top edge. Readability comes from the hero's graduated light or dark tint, never a white rectangular navbar. Light heroes use navy links; dark heroes use white links. Plain ivory heroes retain the same continuous surface behind navigation and title. After 48px of scrolling, the sticky header uses translucent navy with white links, preserving adequate contrast. This scrolled treatment is distinct from the transparent initial state. Expanded dropdown panels may have opaque ivory surfaces for legibility.
Footer has Company, Explore, Resources and Contact groups, genuine logo, public contact facts and all six existing legal destinations.
No staff-development messaging appears in marketing content.

## Visual system

Chosen direction: Trade, with clarity.
- White #FFFFFF; warm ivory #F6F5F0; navy #143650; action blue #2870A3; accent sky #54ACFF; muted #596A78; rules #DCE3E8.
- Existing Archivo 700/800 for headings; Inter Tight 400/600/700 for body. No new fonts.
- Desktop shell max1280px, horizontal padding80px at1440px. Tablet32px, mobile20px.
- Grid gap24px desktop,20px tablet,16px mobile.
- Section vertical spacing88px desktop,64px tablet,48px mobile.
- H1: clamp(40px,4.5vw,64px), line-height1.04, letter-spacing-0.045em, sentence case.
- H2: clamp(30px,3vw,42px), line-height1.10, letter-spacing-0.035em.
- H3:24px desktop,22px mobile; body16px/1.6, lead18px/1.55.
- Eyebrows12px/1.3, weight700, uppercase, letter-spacing0.12em.
- Primary control min48px high,24px horizontal padding,6px radius, navy background, white text. Hover #0D2C44. Visible 3px action-blue focus ring,3px offset.
- Secondary controls use a navy thin outline or an underlined text link with a small arrow.
- Inputs min48px high, white background,1px#7C8C99 control border,6px radius,16px text. Decorative rules use#DCE3E8. Labels always visible.
- Use flat editorial sections and thin separators. No nested cards, floating dashboard, invented badges, heavy shadows, autoplay audio or parallax backgrounds.
- Photography occupies deliberate rectangular frames. Ratios and crops are assigned in the asset manifest. Never stretch a bitmap.
- Generated screenshots are visual targets; COPY.md and section specifications are the authority for exact text. Do not transcribe invented/garbled text from a mock.

## Page and image scope

Twenty-three desktop design templates:
Home; About; Services; Who we help (existing /industries); Coverage; Safety & compliance; Meet the team; Resources; FAQs; Company profile; Careers; Vacancy/application; Contact; Quote; Legal reading template.
Additional service pages: Containerised; Break-bulk; Reefer; Bonded; Import/export; Dangerous goods.
Additional resources: Cargo planning guide; Quote checklist.
The legal reading template covers /legal/privacy, /legal/terms, /legal/popia, /legal/cookies, /legal/accessibility and /legal/paia without rewriting legal copy. All six receive their own full-page review image:23templates plus five additional legal variants produce28desktop images.
Three full-page mobile reviews: Home, Meet the team, Quote.
Two full-page Home variants show Services and Resources dropdowns open; their pictures remain Home-owned. These are interaction reviews, not extra routes.
Section breakdowns are documented internally; final page images show the entire continuous page. Earlier white-header section drafts are superseded and excluded from approval.
A separate motion storyboard records the signature cargo-planning sequence.
Nineteen original photographic masters, each with exactly one owning route. The Services overview has its own port photograph; each service detail has its own separate photograph. Guides use original HTML/SVG diagrams instead of duplicating photographs. Header/footer logos and small functional line icons are shared brand/UI elements. Responsive variants of a photo stay on its owning route.
Meet the Team uses CSS placeholder portrait frames, no generated faces.

## Mobbin references inspected

These references inform composition, not copied branding or business claims:
- Aurora freight hero: https://mobbin.com/sites/sections/43de95a4-138b-4228-bcd0-4b4a871f4a89 — complete truck, low horizon, generous sky.
- United Carriers freight hero: https://mobbin.com/sites/sections/37385ce8-62bc-44ac-8235-cdf2a9c8c5ca — strong photographic scale and clear headline hierarchy.
- YLLW service section: https://mobbin.com/sites/sections/c838e6c7-2e50-40c5-8b29-f61445fd5bc0 — an editorial image and useful service detail in a controlled split.
- Ragged Edge team grid: https://mobbin.com/sites/sections/48506d87-4d32-42f0-aa0a-ad334b3fbb86 — consistent portrait ratios, generous gaps, names/roles below.
- Customer.io location section: https://mobbin.com/sites/sections/52f3bc49-60b8-4ba8-8a09-c5fe40301b13 — geographical scope made clear; DS does not inherit its office map.
- V7 resources: https://mobbin.com/sites/sections/0a32937d-7a87-4746-a2cf-88c20fb046f7 — restrained, purposeful resource grouping.
- Vercel contact form: https://mobbin.com/sites/sections/aefcd862-f64f-4192-a113-3566ab661425 — visible labels, restrained two-column fields, clear submit.
- Fiasco contact section: https://mobbin.com/sites/sections/95a27e82-73ff-4704-b843-682d1281753b — contact methods alongside an enquiry form.
- Cartesia careers: https://mobbin.com/sites/sections/54cc01de-da80-4b24-8ebc-6c7017229d9f — people-led recruitment introduction.
- United Carriers service structure: https://mobbin.com/sites/sections/4987af31-2f8f-4b7a-ae54-884e327e7f1f — explain distinct services beneath an integrated logistics proposition. DS only includes confirmed service categories.
- United Carriers service editorial: https://mobbin.com/sites/sections/8eb18f6d-e341-4f28-8152-70b4496dabde — an image followed by a substantial statement and practical explanation.
- Codecademy open Resources menu: https://mobbin.com/screens/76766809-7f8e-48a1-9fe7-a7992b64c580 — visible category labels, descriptions and a clear overview destination. DS uses a much smaller two-column menu without the reference's internal tabs.
- Fiverr open category menu: https://mobbin.com/screens/42bfc6fa-31e3-481c-979d-1b72f8acecc3 — named groups help visitors scan multiple destinations. DS uses two compact service groups, not Fiverr's large dense matrix.
- Hers open menu: https://mobbin.com/screens/39a7b0cf-7909-478c-b837-e6131c5b364b — separate overview and specific options. DS omits its product promotion tile and imagery.
- Dropbox Paper planning section: https://mobbin.com/sites/sections/d8c4e230-739a-429f-b60f-b5ee87f10366 — planning content is grouped into short practical steps and examples.

## Motion sources and adaptation

User-supplied:
https://x.com/ulyssexbt/status/2105682565352816902
https://x.com/charliejhills/status/2103893708550914076
https://x.com/charliejhills/status/2104859117471105244

All three public post texts were read. Charlie Hills' public motion board linked from the second post was inspected at four points in its eight-second loop:
https://charliehills.substack.com/p/opus-55-motion-graphics
Observed examples include flowing paths, masked type, image reveal, UI state morphs and focus transitions.
Use their principles of explicit states, visual continuity and focused movement. Do not copy their artwork, demos, figures, software/model recommendations or promotional claims.
The detailed Substack walkthrough is subscriber gated; the linked X article is unsupported by the retrieval tool. Neither is claimed as fully reviewed.
MOTION.md is a DS-specific specification based on the accessible public references and independent motion-design judgment.
