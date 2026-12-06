# Latest plan revision — content-sized sections and coordinated motion

Recorded 2 October 2026. **Plan Mode: written design and handoff only.** The user is reviewing the standalone Reefer design and has superseded the earlier immersive-section and Replay proposals. The next implementation model is **GPT-6.1 Sol Max**, replacing the earlier Luna Max handoff. Application/prototype builds wait until the revised plan is finalized and the user instructs implementation.

## Current authority

This file records the latest user decisions. Read it before IMPLEMENTATION-PLAN.md, LAYOUT-SYSTEM.md, SHARED-INTERACTIONS.md, MOTION.md, MOTION-KEYFRAMES.json and ROUTE-DESIGNS.json. These current specifications take precedence over the earlier prototype, screenshots, films, concept briefs and research motion recommendations where their spacing, replay or entry/menu behavior differs. Source copy, genuine assets and existing business contracts remain authoritative.

## Superseding decisions

1. **Only the opening fills the viewport.** Every public page opening has an auto-growing visible-viewport minimum. All 124 following sections, including the 72 previously designated immersive sections, have natural content height. No following section receives a viewport minimum, fixed chapter height, empty spacer or scroll snap. The footer is natural height.
2. **Space follows content.** Default section padding is 48px per edge on desktop and 32px on phones. Photo/graphic sections may use 64px/40px; compact bands use 32px/24px. Sections cannot be enlarged just to occupy a screen. Actual text, media aspect ratio and purposeful padding determine their height.
3. **Remove every visitor-facing Replay control and its reserved row.** Graphics play once when their actual drawing frame first reaches 35% visible area. They finish and remain in the final state. Scrolling away/back, resizing or returning through client navigation does not restart them. A full document refresh resets eligibility. One module-memory Set keyed by route and figure ID is sufficient; no persistent animation history.
4. **Content has a gentle reading cadence.** Hero headings reveal words or short phrases over 720ms with 45ms stagger capped at 320ms. Following headings use 650ms/35ms capped at 210ms. Paragraphs and small groups reveal as whole blocks over 580ms, with bounded offsets and stagger. Never split body prose into animated letters or rewrite accessible text.
5. **Menus animate in both directions.** Panels enter over 300ms; rows reveal over 360ms with 30ms stagger capped at 180ms. Closing takes 200ms. Native disclosure semantics, immediate usable links, keyboard/focus behavior and reduced-motion operation remain intact. Route navigation never waits for a closing animation.
6. **Icons communicate the disclosure state.** Compact subgroup Plus rotates 45 degrees into X over 320ms and back on close. Desktop CaretDown rotates 180 degrees over the same duration. The main compact control remains three stacked lines, with a smooth List-to-X transition in the same 48px target and no visible Menu label.
7. **A small local height transition is appropriate for compact menu groups.** Measure once, expand 0 to the group's content height over 300ms, then return to auto; collapse over 220ms. This exception is limited to disclosure content, not page sections, heroes, forms or legal reading. Rapid toggles reverse/cancel from the current visual state.
8. **Motion supports the content.** Keep the selected Regional Chapters geometry, one actor, route-specific illustrations and genuine-logo pending design. Add restrained link/CTA feedback and gentle decoded-photo settling. Use installed GSAP/ScrollTrigger and Phosphor; no new motion framework, pinning, heavy parallax, forced page intro, audio or theatrical page exit.

## Review status and safe continuation

Option 3 — Regional Chapters remains selected. Its refined ribbed parcel replaces the generated unbranded truck. The existing 60 route references, 186 state captures, 51 motion frames, 12 separate legal research-draft references and two motion films are **the prior variant**, useful for composition, content, assets and geometry. They have not been updated or recaptured for this revision and must not override the new spacing, automatic play or menu/content motion contracts. Their structural checks are not application QA or approval of the revised plan.

During this revision only documentation/manifests/checkpoints change. Do not modify app source, prototype CSS/JS/HTML, screenshots, media, dependencies, database, storage or deployment. No paid research or agent restart is needed; the supplied clips, Mobbin and Firecrawl evidence are saved.

After the user finalizes this plan and instructs implementation, follow IMPLEMENTATION-PLAN.md in order. Keep the main-site preview reviewable, preserve six empty Team records, route-owned images and all existing functional contracts, and pass actual Product Design image-to-code QA before declaring completion. Deployment or coming-soon replacement remains a separate instruction.
