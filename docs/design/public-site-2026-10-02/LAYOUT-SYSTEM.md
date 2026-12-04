# Responsive layout contract

Status: revised written measurements in Plan Mode, awaiting plan finalization. [PLAN-REVISION.md](PLAN-REVISION.md) records the latest user correction. Only openings have a viewport minimum. All following sections fit their content. Earlier prototype/capture heights are superseded and have not been rebuilt.

## Viewport opening

Every public route begins with a semantic hero or opening section. Its border box has a minimum block size of the visible viewport: `100vh` fallback, then `100svh` where supported, then `100dvh` where supported. Use `min-block-size`, never a fixed height. Include padding in that size with border-box sizing. Do not subtract header height: the transparent header overlays the opening section.

Full viewport is a minimum, not a cropping constraint. At 320px width, short landscape heights, 200% zoom, long vacancy titles or large text, allow the hero to become taller. Text, actions, availability caveats and the DS decal must remain visible and reachable. Never shrink text, hide an intro, force a heading to one line or clip overflow to preserve an exact screen height.

Use viewport-dependent space around a normal-flow content grid; no absolute-positioned marketing copy. Header exclusion is 88px desktop / 72px compact, plus safe-area inset and at least 24px breathing room. Hero lower padding is at least 32px plus bottom safe-area inset. A single understated `Explore this page` anchor at the lower edge may point to the first content section. It has a 44px hit area and is omitted where the hero already has a specific on-page action.

At initial load and resize, the opening covers the actual visible viewport. Browser-toolbar changes may resize the hero; never animate its height. Reserve all media dimensions. Native page scrolling stays under browser control.

## Breakpoints and typography

Retain Archivo for headings and Inter Tight for body. No new font download.

| Range | Shell and header | Content |
| --- | --- | --- |
| >=1100px and height>500px | max1280px shell, 80px side space at1440px; 88px header | desktop navigation; split hero where appropriate |
| 900–1099px | 32px shell, 72px compact header | three-line menu; 2-column narrative layouts |
| 600–899px | 32px shell, 72px compact header | 2-column layouts only where copy/media fit |
| <600px | 20px shell, 72px compact header | single column, full-width stacked CTAs |
| <360px | 16px shell, 72px compact header | retain16px body and48px primary targets |
| short landscape <=500px height | compact header, normal-flow content | use two columns when >=700px wide; allow content growth |

H1 scale: desktop `clamp(44px,4.6vw,72px)` / compact `clamp(34px,5.4vw,56px)` / phone `clamp(34px,9.7vw,40px)`. Line-height1.04–1.08; letter spacing-0.035em. Long legal/vacancy titles wrap naturally. H2 32–44px desktop /28–34px phone; selected Home planning title may reach72px desktop/40px phone where copy fits. Other large editorial titles use `clamp(44px,4.4vw,64px)` desktop/34px phone. Larger type never implies extra section height. Body16px/1.6, lead18px/1.55, eyebrows12px with0.10em spacing. Long-form text measure62–68ch. Natural wrapping takes precedence over old screenshot line breaks.

Retain #143650 navy, #2870A3 action blue, #54ACFF accent sky, #F6F5F0 ivory, #FFFFFF white, #596A78 muted text and #DCE3E8 decorative rules. Use a contrast-tested text color instead of reducing text opacity over a bright photo. Focus ring3px with3px offset. Interactive target48px preferred,44px minimum.

## Hero families

1. **Landscape photograph:** Home, Services, Coverage, Who We Help, Company Profile. Image starts at the top edge and uses the owning route's safe composition. A directional graduated tint backs text and transparent navigation. The light tint must not resemble an opaque white navbar. Existing Home's separate portrait master remains the phone source.
2. **Split photograph:** About, Safety, Resources, Careers and six service detail routes. The hero itself fills the viewport, with a substantial text area and a naturally proportioned photograph. Desktop uses roughly52/48 text/media; phone stacks text and media. Preserve entire faces/hands/decals; use a contain frame instead of destructive cover when the source requires it.
3. **Action introduction:** Contact and Quote. Move the route's existing photograph into the opening rather than reusing it lower down. Contact shows Cape Town context and direct contact actions; Quote shows its approved container-detail photograph and an anchored `Start your cargo brief` action. Their actual forms begin below the hero and retain stable natural height. The former photo section/sidebar becomes text/context without another copy of the photograph.
4. **Ivory information:** Team, FAQs, Cargo Planning Guide, Quote Checklist, each legal document and unmapped vacancy roles. Use a real full-viewport editorial composition, not a short title band padded with meaningless decoration. Include a useful intro, contents/actions and a quiet route-specific linework motif. Team has no generated portraits. No claims of certifications or real geographic coverage are drawn into motifs.
5. **Access and boundaries:** Login and public not-found/unavailable openings are full-viewport, calm and readable. Login's working form can sit within the opening if it fits; otherwise the opening grows. Portal routes keep their existing shell and access behavior.

## Content-sized following sections

ROUTE-DESIGNS uses H for openings, N for narrative content, F for reading/forms/live content and C for compact bands. N, F and C all have no viewport minimum, fixed block size or reserved Replay row. The72 former I allocations become N. All124 original following section IDs remain.

| Section use | Vertical padding per edge: desktop /phone | Internal rhythm |
| --- | --- | --- |
| Standard narrative, services, requirements, process | 48px /32px | heading to content24px /20px; groups24–32px |
| Photo or original graphic with explanatory copy | up to64px /40px | gaps24–40px; media uses its own aspect ratio |
| Reading, forms, live careers | 48px /32px | readable measure; stable validation/status areas |
| Fact strip, resource index, CTA band, compact notice | 32px /24px | no large editorial gaps |
| Footer | 48px /32px | complete groups; natural height |

Tablet uses desktop padding until content stacks, then phone padding. Typography/media wrapping may make a section taller; viewport height cannot. Grid items align start. Keep margins contained in the section. Remove inherited100vh/100svh/100dvh/min-height, empty spacer divs, oversized centering tracks and replay-control gap rules from every following section. A diagram gets room for its actual drawing and HTML captions, not a blank screen. No scroll snap, section pinning, spacer tricks or animated hero/page height.

## Shared lower-page composition

Maintain the current complete footer: company identity/summary, Company, Explore, Resources, Contact and all six legal links. Add a real `Cookie settings` action beside Cookie policy. Desktop group columns align with1280px shell; compact layouts use two columns then one at phone widths. Footer has natural height and48px actionable rows. Optional subtle footer entry belongs to the motion review, while its content is always visible in server HTML.

Service details keep `#understand`, `#requirements`, `#review`, `#steps`, `#resources` and `#cta`. Resource-guide/checklist anchors and legacy service anchors remain valid even if neighboring sections share one visual chapter. Header-aware scroll margin prevents anchors being hidden under the sticky navigation.

## Image fidelity

The 2026-10-01 asset manifest remains the source of ownership, safe composition and hashes. Background full-screen does not authorize enlargement, altering the logo or cropping off a decal. Responsive exports remain local AVIF/WebP; use source dimensions and reserved aspect ratios. No public-page photograph is repurposed for the loader or a legal background.

For Contact, `contact-cape-town` moves from the location section to the hero. For Quote, `quote-container-detail` moves from the form sidebar to the hero. These remain single-route, single-placement assets. Real vacancy artwork stays an empty runtime map until approved role-specific media is supplied. Approved `vacancy-yard` remains template-only research and cannot become a default for every role.

## Acceptance grid

Compare every opening at320×568,360×800,390×844,768×1024,844×390,1024×768,1440×900 and1440×1200. At200% zoom, assess reflow rather than expecting the unzoomed composition. Test a long title and large font setting. Verify no horizontal overflow, clipping, inaccessible controls, hidden faces/decals or solid white initial navbar. Check following sections against the padding table and ensure zero Replay controls. Compare two tall viewport heights: only the hero minimum changes; identical following content must not gain viewport-sized blank space.
