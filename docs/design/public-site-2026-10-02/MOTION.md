# Motion design review contract

Prepared 2 October 2026. **Revised written design in Plan Mode; implementation waits for plan finalization.** Option3 — Regional Chapters is selected and the two uploaded films have been inspected. The prior standalone prototype, route/state captures and two timed films exist. Their Replay controls, immersive body heights and quick menu transitions are superseded by PLAN-REVISION.md and this contract. Do not rebuild or recapture them in this planning revision.

Current numerical geometry/timing authority is [MOTION-KEYFRAMES.json](MOTION-KEYFRAMES.json). Layout and menus follow LAYOUT-SYSTEM.md and SHARED-INTERACTIONS.md. [DS-MOTION-SYSTEM.md](research/motion/DS-MOTION-SYSTEM.md) records the earlier design rationale and thirty route treatments, subject to the latest override. Actual source observations are in [UPLOAD-ANALYSIS.md](research/motion/UPLOAD-ANALYSIS.md); tools/X limits remain in [MOTION-RESEARCH.md](research/MOTION-RESEARCH.md). No source creator's runtime or model is inferred from pixels.

## Review priorities

| Area | Proposed decision |
| --- | --- |
| Shared entries | Word/phrase heading720ms; section heading650ms; whole block580ms; decoded photo800ms with scale omitted below600px; bounded stagger, no reading gate |
| Navigation | Native semantics;300ms panel,360ms staggered rows,320ms Plus/caret rotation;200ms panel close; local compact-group height300/220ms; reversible |
| Home illustration | One ribbed parcel, three stable planning labels,4.8s once at first scroll entry, then final; no Replay control/row |
| Coverage / Safety / Guide | Distinct original geometry;2.8s /2.4s /1.5s one-shot explanation; no operational status or compliance stamp |
| Other marketing routes | One small route-specific explanation, at most1.2–1.8s, as mapped in the system; no extra protagonist in every section |
| Loader | Genuine unchanged source image; original two-bend line and24×18 parcel; actual public navigation pending;300ms reveal threshold,1.8s one-shot then quiet hold, immediate readiness release |
| Forms, legal reading, careers states, Team frames | Stable ordinary flow, labels, errors and statuses; no decorative sequence over functional content |
| Reduced motion, save-data, no JS, failed import | Complete settled content, no decorative timeline, normal navigation and truthful status |

These durations are original DS design choices, not reverse-engineered spring values from the supplied films. No soundtrack, heavy 3D library, particle renderer or video runtime is proposed.

## Reading cadence and scroll entries

SSR renders complete source text and settled graphics. Only after motion eligibility and engine readiness are confirmed may an entrance be applied. No waiting-hidden styles. Already visible openings have a200ms setup opportunity from root mount; on first load also bound it to200ms since first contentful paint where available. If imports are late, the reader has interacted/focused, or anchor access makes content immediately useful, leave it settled; never hide an already-read heading after hydration. Cached engine on later route visits can run the planned entry. Below-fold content can be enhanced before it enters. This avoids hydration flashing/readability regressions.

| Target | Transform / opacity | Timing |
| --- | --- | --- |
| Hero heading words/short phrases | y14→0; opacity0→1 |720ms power3.out;45ms stagger, last start capped320ms; total<=1.04s |
| Following narrative heading | y12→0; opacity0→1 |650ms power3.out;35ms word/phrase stagger capped210ms |
| Hero intro | y10→0; opacity0→1 as a whole paragraph |600ms power2.out; starts120ms after heading begins |
| Narrative paragraph, principle, resource row | y12→0; opacity0→1 as a whole block |580ms power2.out;70ms stagger capped210ms |
| Hero/narrative actions | small whole-group reveal only where safe |<=450ms; no disabled/inert entry; focus settles immediately |
| Decoded owning photo | scale1.015→1 within reserved frame |800ms power2.out; normal motion, no save-data, width>=600; phone static scale |
| Mouse hover arrow/underline | arrow x0→3px; short underline/colour feedback |160–180ms; fine pointer only; focus ring immediate |

Eligible route-arrival schedule: eyebrow0–280ms (y6→0), heading starts80ms, intro200ms, optional action-group260ms, decoded photo0–800ms. The last title word settles by1.12s from arrival. Header/logo and every control work immediately. Below-fold heading/group entries overlap gently rather than holding body text until a heading finishes. Finish states carry no continuing pulse, shine or moving background.

Essential notice enters240ms opacity/y10→0 after readable content and closes180ms. Deliberately opened settings uses200ms opacity entry/160ms exit with immediate native modal focus; interaction never waits. Reduced motion is instant. Footer editorial groups may use the same whole-block580ms token; legal links and focus targets remain immediately usable. These small common tokens provide continuity without another animation subsystem.

Use server-rendered word/phrase spans with explicit spaces and natural wrapping. Do not split characters, run SplitText, add forced line breaks or replace headings via innerHTML. Keep compound source words such as sub-Saharan together. Preserve one readable accessible heading; decorative spans are not individually announced. Paragraphs never type out. Start each small following group when its own top enters the lower12% of the usable viewport; do not trigger all124 sections on load or use the entire long chapter as one reveal target. Once per mounted route visit; scrolling away/back does not repeat content entrances.

Final visible styles are the baseline. Focus, anchor access, preference change, a hidden tab or interruption settles affected content immediately. Functional targets never wait for animation. Facts, live records, Team portrait frames, checklist fields, legal body, contact methods, form labels/fields/errors/statuses and login remain stable. Optional static-page H1 entry must not animate the document reading body.

## Graphic play-once lifecycle

Remove every visitor-facing Replay button and its reserved row/border/margin/attributes/listeners. Use one in-memory module Set keyed by pathname plus stable section/figure ID. No localStorage/sessionStorage/cookie for animation history. It lasts for the current browser document, including client navigation back to a route; full refresh naturally resets it.

Observe the actual reserved drawing frame, excluding the overlaid header, at35% visibility. On first entry: mark started immediately, run once, then settle. If already played, mount the complete final state. Leaving the viewport/tab, route disposal or a reduced-motion/save-data change finishes/cancels to final and cannot leave a partly drawn figure. Re-entry, resize, browser toolbar changes and navigation back never replay. If the graphic was not reached before leaving the page, it remains eligible on a later visit. No scroll scrubbing, reverse playback or sticky/pinned chapter.

Home uses its existing4.8s story. Coverage2.8s, Safety2.4s, Guide1.5s. Exact per-route placements/durations are in MOTION-KEYFRAMES. Other single stories are1.2–1.8s. Labels and source guidance stay static ordinary HTML. Drawn emphasis and one actor carry the explanation; no extra actor/loop per section or false shipment status. All124 following sections size to actual copy/drawing/captions plus LAYOUT-SYSTEM padding.

## Visual reconciliation

Keep selected Regional Chapters' broad heading/prose rail/sweeping route and the refined ribbed cargo parcel. The source logo, exact text, target sizes and revised content-sized layout override generated lettering/scale. Unselected options1/2 are archival. Concept output was1586×992 for requested1440×900: recompose; never stretch a bitmap UI into production.

Existing captured pages/films preserve geometry/composition, not revised spacing or interaction timings. During implementation compare typography/assets and settled graphic appearance to those references while validating spacing and automatic playback against this current specification. Do not declare an old prototype screenshot proof of the revised application's behavior.

## Runtime evidence

Read-only inspection of installed vinext0.0.50 confirms next/link exports useLinkStatus and onNavigate. Its Link implementation sets pending before navigateClientSide and clears it in finally while mounted. This makes a scoped public-link bridge a supported candidate. It has not yet been verified under delayed rendered navigation, cancellation or nested disclosure cleanup.

Use a public-only owner, per-link/per-navigation token, cleanup on pending false/commit/unmount, and a300ms presentation threshold. Keep normal native navigation for unsupported paths. Exclude same-route/hash actions, external/modified clicks, downloads, authentication/private routes and form submissions. Do not patch browser history or depend on internal window runtime fields. A full-screen treatment belongs only to genuinely unavailable requested content; useful current content gets the compact treatment.

## Completion requirement

This plan is awaiting user finalization; no build is authorized by this document. Once instructed to implement, verify static content-sized layouts first, then motion. Capture start/middle/final, first scroll entry and return without replay, refreshed entry, rapid/keyboard menu reversal, reduced-motion/save-data/no-JS/import-failure, loader readiness/cancellation and cookie-priority states at phone/tablet/desktop/short-landscape sizes. Use actual delayed navigation fixtures and test real200% zoom. Product Design image-to-code QA must fix P0/P1/P2 and record a real application pass; earlier design-only checks do not satisfy it. No continuing decorative timers/tweens after settlement, new framework, audio, pinning, heavy parallax or global portal changes.
