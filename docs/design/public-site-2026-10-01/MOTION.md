# Motion specification for Luna Max

Status: motion design approved with the visual set on 2026-10-02. Implement after static layouts match the approved targets and the user chooses Implement Plan. Do not regenerate approved artwork or copy the research demos.

## Purpose and source

Use motion to explain how an enquiry becomes a reviewed cargo plan and to support section hierarchy. Functional content, navigation links and forms remain stable and readable.

The public texts of these supplied posts were read:
- https://x.com/ulyssexbt/status/2105682565352816902
- https://x.com/charliejhills/status/2103893708550914076
- https://x.com/charliejhills/status/2104859117471105244

The public motion board at https://charliehills.substack.com/p/opus-55-motion-graphics was inspected at four points in its eight-second loop. Relevant principles: storyboard each state, keep one moving subject and one accent, preserve visual continuity, use restrained path/type/image reveals. The detailed subscription walkthrough and unsupported linked X article were not fully reviewed. Reference artwork stays in research files and is never shipped with the site.

## Implementation foundation

Use the installed GSAP3.13 and ScrollTrigger. Do not add Framer Motion, a video, canvas, shaders or another animation dependency. Extend app/motion-effects.tsx, scoped to a provided .public-site root. Dynamically import GSAP and ScrollTrigger as the existing file does. Register the plugin once. Use gsap.context(root) and gsap.matchMedia(); revert both on unmount.

All SSR HTML and the CSS baseline are the complete visible state. Apply animated starting states only after GSAP is ready and only when prefers-reduced-motion: no-preference. If imports or setup fail, clear opacity/transform/clipPath animation properties and keep all content visible. Use usePathname as an effect dependency; each route change cleans up observers, timelines and listeners. Resolve the nearest/current .public-site root, return early when absent, and keep the existing active guard so late import promises cannot animate a departed route. No document-wide selector may animate portal content.

Never animate a form, input, label, submit button, error summary, success alert, vacancy availability message, navigation link or footer link. Add data-no-motion to form/status containers and exclude descendants. Remove the old public data-parallax behavior and the48px/.9s generic reveal for this redesign.

No indefinite repeats, blinking, audio, background film, particles, scroll hijacking or scroll-scrubbed photography. Controls do not wait for an animation to finish.

## Shared motion tokens

| Element | Start | Finish | Duration / ease | Trigger |
| --- | --- | --- | --- | --- |
| Hero heading block | y16px, opacity.8, within its own overflow clip | y0, opacity1 | .60s, power3.out | First visible hero, once |
| Hero intro | y8px, opacity.9 | y0, opacity1 | .45s, power2.out, starts.12s after heading | Same hero entrance |
| Hero photo | scale1.02 inside a fixed frame | scale1 | .70s, power2.out | Only after the image is decoded and visible |
| Body text group | y16px, opacity.85 | y0, opacity1 | .48s, power2.out | top enters88% of viewport, once |
| Adjacent row groups | same as body group | stable visible rows | .48s with.06s stagger, maximum.30s total stagger | Same section; no whole-page stagger |
| Photo detail reveal | clip-path inset(0 0 4% 0), scale1.01 | inset0, scale1 | .65s, power2.out | Image decoded and visible, once |
| Link arrow only | x0 | x3px | .16s, ease-out; reverse on leave | Pointer hover / keyboard focus |
| Dropdown panel | y-6px, opacity0 | y0, opacity1 | .16s, power2.out | Disclosure opens; links are immediately usable |
| Scrolled header tint | transparent initial style | navy glass style | .18s linear color/background | scrollY>=48px |

Animate the complete H1 block, not individual characters or computed text lines. Normal wrapping must remain responsive; do not introduce a text-splitting library. CTA buttons stay fully visible from the first frame. Image transforms never change their outer dimensions or crop away a truck decal.

## Signature Home graphic: Cargo brief → Route review → Movement plan

Owning route: /. Place in the navy coverage section. This is an illustrative planning diagram. It has no connection to live cargo data.

One moving subject: a sky-blue cargo packet,24x18 SVG units, corner radius3, white1.5-unit outline. Do not animate a branded photographic truck or recreate the company logo as a moving character.

Use SVG viewBox0 0 560 240. Decorative SVG is aria-hidden; the accessible meaning is in HTML figcaption and three HTML text groups. Stage headings, in order: Cargo brief; Route review; Movement plan. Text beneath: Share the cargo requirements.; Assess the route, handling and documents.; Clarify the movement plan and next steps. Keep labels visible throughout.

Coordinates:
- Node1 centre72,130; node2 centre280,130; node3 centre488,130.
- Node circles radius7, blue stroke2, ivory/transparent fill depending state.
- SegmentA d="M72 130 C134 174 218 174 280 130".
- SegmentB d="M280 130 C342 86 426 86 488 130".
- Path stroke#54ACFF, width2, no fill. A quieter permanent under-path may use opacity.25.
- Packet initial top-left60,121; middle268,121; final476,121.
- Use each segment's getTotalLength/getPointAtLength to move a GSAP progress proxy0→1; update only the SVG transform. No MotionPath plugin dependency.
- HTML figcaption: Cargo planning: a brief, a route review and clear next steps.
- Include a functioning Replay graphic button after enhancement. It is hidden before JS enhancement, when reduced motion is enabled and for saveData users. Reserve a44px-high control row beneath the figure in all states to prevent layout shift. Min44px hit area; it never receives automatic focus.

Total4.8s, fixed schedule:

| Time | Action |
| --- | --- |
| 0.00–0.50 | Draw segmentA from0% to100%, power1.out. All captions already visible. |
| 0.24–0.74 | Draw segmentB, same ease. |
| 0.20–0.52 | Node1 emphasis scale1→1.10→1; one pulse only. |
| 0.45–1.85 | Packet moves along segmentA, power1.inOut. |
| 1.85–2.40 | Packet holds at node2. Node2 fill transitions to blue over.22s, then remains stable. |
| 2.40–3.80 | Packet moves along segmentB, power1.inOut. |
| 3.80–4.20 | Node3 outline brightens, packet settles at final coordinates. No tick implying cargo acceptance. |
| 4.20–4.80 | Hold the final static composition; stop the timeline. |

Start once when at least35% of the figure is visible. If the figure leaves the viewport or the tab becomes hidden while playing, finish immediately to the complete static state and stop. Returning does not autoplay again. Replay restarts the same timeline only on deliberate activation. Only one timeline may be active for this figure.

Server/static state: full paths, all labels, packet at node3. Reduced motion and save-data users keep this state. Packet positions are visual planning states, not a shipment progress bar.

Mobile: retain the560x240 SVG geometry scaled to the content width; keep explanatory HTML groups below in a vertical list so no text is shrunk inside SVG. Disable photo scale on widths<600px. The main graphic can run once with the same timeline unless reduced motion or navigator.connection.saveData is true. No mobile hover behavior.

## Coverage graphic

Owning route: /coverage. A different diagram from Home: viewBox0 0 560 200; nodes56,100 /280,100 /504,100. Straight segments M56 100 H280 and M280 100 H504. Labels in HTML: Collection; Route review; Delivery. Regional labels South Africa and Sub-Saharan Africa remain copy, not geography on a map.

A single stroke highlight passes across both segments over2.4s after35% visibility, followed by.4s hold, total2.8s. All nodes and text remain visible; no moving vehicle, no country pins, no live status. Static/reduced state is the full connected diagram. No replay button is needed here.

## Safety graphic

Owning route: /safety-compliance. Four equal HTML groups: Cargo; Handling; Documentation; Route, with their exact explanatory copy. Decorative connectors behind the groups. Desktop grid4columns; tablet2x2; mobile one column, connectors vertical.

One-shot2.4s: outline emphasis on each existing icon at0/.45/.90/1.35s for.36s each, easing power1.out; connector strokes draw in the same order. No green approved mark, certificate stamp or change to the labels. Final state is all four stable blue outlines. Stop outside the viewport and respect reduced motion. This graphic illustrates questions to review.

## Cargo planning guide graphic

Owning route: /resources/cargo-planning-guide. In the example brief section, render four stable labelled HTML rows: Cargo; Route; Requirements; Timing. All actual explanatory text comes from SITE-SPEC.json, no invented real shipment values.

A thin blue emphasis rule draws beside each row at0/.25/.50/.75s, duration.35s; a final.40s hold makes total1.5s. Text does not type in, erase, count up or change. Final state is all four rules complete. Static and reduced-motion states are identical to the completed frame.

## Page-by-page application

| Page | Motion |
| --- | --- |
| Home | Shared hero; story reveal; service rows; signature cargo graphic; short process/people/resource reveals. Capability strip, CTA and footer static. |
| About | Shared hero/photo; principles and editorial groups reveal. Fact strip and people links stable; abstract node motif static. |
| Services overview | Shared hero; service rows reveal; requirements/process/resources short reveal. Regulatory icon static. |
| All six service details | Shared hero/photo; requirement rows and three-step process short reveal. Review icon, CTA/footer static. |
| Who we help | Shared hero/photo; use-case and service rows reveal. Regional diagram static. |
| Coverage | Shared hero/photo; own Coverage graphic; requirement rows reveal. |
| Safety | Shared hero/photo; own four-check sequence; related cargo rows reveal. |
| Team | Heading/intro only; values reveal. Placeholder portrait grid and all pending names/roles/bios static. |
| Resources | Shared hero/photo; guide/library groups reveal. |
| FAQs | Heading only. Native details open/close instantly; optional caret rotation.16s, no animated answer heights. |
| Company profile | Shared hero/photo; equipment groups reveal. Company facts and external document controls stable. |
| Careers | Shared hero/photo; values and application steps reveal. Vacancy data, empty and unavailable states static. |
| Vacancy/application | Photo entrance only. Role data, application fields and all validation/submission states static. |
| Contact | Heading and lower coastal image only. All contact methods and the entire form static. |
| Quote | Heading only. Form, sidebar image, validation and status messages static. Process below may reveal. |
| Legal six-document template | Entire page static. Keep reading position and anchors predictable. |
| Cargo planning guide | Heading; own brief-rules graphic. Step content fully readable throughout. |
| Quote checklist | Heading only; all checklist content static. |

## Acceptance checks after implementation

- At390x844 and1440x900, finish-state screenshots agree with the approved designs; page height flows from content.
- With reduced motion, no timeline runs, no content is hidden, no decorative element changes position.
- With JS unavailable or animation imports rejected, all content and links remain visible.
- Rapidly navigating away and back does not duplicate observers or timelines.
- Scrolling away mid-graphic stops work and leaves the complete final state.
- Keyboard interaction, quote/contact validation, application uploads and error-summary focus work while graphics are active.
- Hero media dimensions are reserved; transforms do not affect layout or hide genuine decals.
- No animation runs indefinitely. No videos, external animation media or reference artwork are requested by the public site.
