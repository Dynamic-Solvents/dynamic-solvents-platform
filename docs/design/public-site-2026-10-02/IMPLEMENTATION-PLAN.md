# GPT-6.1 Sol Max implementation handoff — Regional Chapters

Status: revised concrete plan prepared in Plan Mode, pending the user's finalization and instruction to implement. The latest user correction is PLAN-REVISION.md: only openings fill the viewport; all following sections fit their content; no Replay controls; graphics play once on scroll entry; text/menu/icon motion is coordinated and reversible. **Do not build app or prototype, generate images or recapture references while this plan is being finalized.** User selected3 — Regional Chapters; do not ask them to choose again. Do not deploy or replace the coming-soon site. This handoff is for GPT-6.1 Sol Max, replacing the earlier Luna handoff.

Work in `/workspace/dynamic-solvents-platform`. The implemented 1 October pack is the behavior baseline; this 2 October pack is the refinement. Preserve every pre-existing change, runtime, API, database, authentication and private-storage contract. Do not scaffold a replacement application.

## Authority and entry order

1. Read `PLAN-REVISION.md`, `RESUME.md`, `APPROVAL.md`, `REVIEW.md`, `GENERATION-REGISTRY.json` and `REFERENCE-LOCK.json`. Confirm that the user has finalized this revised plan and instructed implementation. Verify hashes; review newer changes without resetting or overwriting them.
2. Read `LAYOUT-SYSTEM.md`, `SHARED-INTERACTIONS.md`, `MOTION.md`, `MOTION-KEYFRAMES.json`, `ROUTE-DESIGNS.json`, `DESIGN-CONTENT.json`, `COPY-PLACEMENT.json`, and the original `../public-site-2026-10-01/IMPLEMENTATION-PLAN.md`.
3. Apply [Product Design image-to-code](skill://Plugin_fa77aec24fc08191bc6e57f377126d76/image-to-code/SKILL.md). Open the selected original/refined images and relevant desktop/mobile screenshots. References supply composition, typography, assets and settled artwork; this revised plan explicitly supersedes their old section heights, Replay rows and menu/entry timings. Structured copy and genuine logo resolve generated lettering differences. Do not reproduce superseded empty space to match a screenshot.
4. Inspect Home, compact navigation, cookies, Team, Quote and loader references first. Each other route's references must be inspected before editing its page. The full route file map is `DESIGN-CAPTURES.json`; focused states and timing frames are in `DESIGN-VERIFICATION.json`; legal research variants are separately recorded in `LEGAL-DESIGN-CAPTURES.json`.

The standalone `prototype/` is a prior-variant measurement/design artifact. Do not ship its query fixtures, disabled form guards, fake vacancy slots, simulated messages, Python server, MP4s, Replay controls or JS study controller. Production forms/vacancies retain existing components/server data. MP4s are review material; production graphics use original SVG/GSAP contracts. Keep genuine logo and image masters. Use installed Phosphor icons: `List`, `X`, `Plus`, `CaretDown`, `ArrowUpRight`. No replay icon. Do not copy prototype icon markup or regenerate the brand.

## Exact application file map

| File | Required change |
| --- | --- |
| `app/public-site/PublicPage.tsx` | Mount the new public header/footer/consent enhancements only within the public surface. Retain `PublicPage`/`PublicFrame`, server-rendered sections, overrides and image-owner checks. Login keeps motion disabled. |
| `app/public-site/PublicHero.tsx` | Implement landscape, split, action and ivory openings; every opening is an auto-growing viewport minimum. Contact/Quote own photos move here. Retain dynamic vacancy copy/asset overrides. |
| `app/public-site/PublicHeader.tsx` — new | Complete server-rendered native disclosures, all existing destinations and Phosphor compact control. Initial transparent header; dependable tint; stable scrolled contrast. |
| `app/public-site/PublicNavigationBehavior.tsx` — new | One small native-disclosure helper: keyboard/outside/focus/route closing, measured compact subgroup height and reversible CSS panel/row/icon transitions. No modal trap, ARIA menubar, delayed navigation or page-height animation. |
| `app/public-site/PublicFooter.tsx` — new | Preserve every footer group and legal link; include PAIA and Cookie settings. Keep the existing shared footer untouched where used by coming-soon/private pages. |
| `app/public-site/CookiePreferences.tsx` — new | Public-only essential notice/settings and versioned preference record, immediate controls and accessible focus return. No trackers or changes to sign-in/driver storage. |
| `app/public-site/PublicLink.tsx` — new | Preserve native `next/link` behavior. Its child bridge may expose real `useLinkStatus` pending after the required renderer experiment passes. Exclude auth/private/hash/external/download/same-route paths. |
| `app/public-site/PublicNavigationPending.tsx` — new | One scoped token owner plus the full/compact genuine-logo loader. Genuine pending only, 300ms threshold, readiness interrupts immediately. No history patches. |
| `app/public-site/PublicCopy.tsx` — new | Small exhaustive server renderer for the typed text/strong/link/paragraph/list nodes in COPY-PLACEMENT. No runtime Markdown, `dangerouslySetInnerHTML`, or client-only content. |
| `app/public-site/copy.json` — new | Transcribe approved COPY-PLACEMENT into the page data shape. Preserve literal section IDs and source links. No runtime editorial decisions. |
| `app/public-site/content.ts` | Merge approved hero/copy changes and explicit height modes/structured subblocks. Keep service values, navigation contracts, page routing and six current legal documents. |
| `app/public-site/Sections.tsx` | Exhaustive content-sized section renderer: N/F/C height modes, actual copy/media/padding, bounded title/group reveal hooks and empty Team frames. Remove all Replay markup/rows/attributes and lower Contact/Quote photos. Forms/legal/live lists remain stable. |
| `app/public-site/PlanningGraphic.tsx` | Use the selected Home viewBox/paths/captions/48×30 ribbed actor and the distinct Coverage composition. Complete static final state is the default. |
| `app/public-site/RouteGraphic.tsx` — new | Original path geometry from MOTION-KEYFRAMES for the named page/section only. One story per route. Decorative drawings have stable HTML explanations. |
| `app/motion-effects.tsx` | Installed GSAP/ScrollTrigger; capture actual root before async import; word/phrase and block entries; one document-memory Set for started route/figure IDs; settle-on-leave, no Replay. Own/cancel callback work and retain unrelated consumers. |
| `app/public-site.css` | Scoped `ps-*` composition, content-sized sections and current motion/menu tokens. Reuse useful prototype measurements; explicitly remove its immersive body minima/Replay gaps. No portal/coming-soon restyling. |
| `app/site-components.tsx` | Keep existing `ContactForm`/`QuoteForm` endpoints and markup contracts. Change only genuinely necessary public form markup after inspection; use scoped CSS otherwise. Do not replace existing shared header/footer used outside the future main public site. |
| `app/careers/page.tsx`, `app/careers/[id]/page.tsx` | Preserve published server queries and empty/unavailable/closed/not-found branches. Apply public viewport/layout changes to every actual branch. No review role is a record. |
| `app/careers/[id]/CareerApplicationForm.tsx` | Reuse the working component; preserve private 5MB PDF handling and the success branch replacing the form. Styling only. |
| `app/login/page.tsx`, `app/staff-login/LoginForm.tsx` | Retain source messages, access/MFA/recovery/next behavior. Place current forms in a growing viewport opening. No public loader or decorative form animation. |
| `app/not-found.tsx`, `app/not-found.module.css` | Keep a genuine headerless 404 and real recovery action; viewport minimum and readable minimal footer. Cookie settings may use the public fallback link. |
| Public metadata callers and relevant tests | Apply approved copy to public metadata and replace obsolete presentation assertions. Preserve meaningful business/auth/upload/SSR/domain tests. |

Leave original photographs, `asset-map.generated.ts`, `PublicPhoto.tsx`, `team-content.ts`, `vacancy-artwork.ts`, private routes/API/database and deploy configuration intact unless a necessary public layout adjustment explicitly requires a compatible change. Six Team records stay null; the real vacancy artwork map stays `{}`.

## Execute in this order

### 1. Verify the current baseline and preserve source behavior

Run `git status --short`; read any applicable AGENTS.md; inspect the actual public component callers. Save an implementation diff checkpoint. Do not reset the large existing working tree. Compare the twenty original photograph hashes and genuine logo to the locked inputs. Reuse existing responsive exports; do not repeat asset generation or enlarge/crop masters. Source API requests and real vacancy state, not screenshots, determine business behavior.

### 2. Implement static layout and structured content

Every opening: border-box `min-block-size:100vh`, then `100svh`, then `100dvh`; ordinary auto height. Header exclusion88px desktop /72px compact plus safe area and>=24px breathing room; lower>=32px. Never subtract header or fix height. Follow H/N/F/C: all124 original following sections have natural height, including72 former I allocations now N. Remove body viewport minima, empty spacers, excessive centering tracks and Replay reservations. No scroll snap, hijacking, pinning, page-height animation or shrinking text. A local compact-disclosure height tween is the explicit later exception.

Section padding per edge: standard/reading/form/live48px desktop/32px phone; photo/graphic up to64/40; compact32/24; footer48/32. Tablet uses desktop until content stacks. Heading-to-content24/20; internal groups24–32. Actual text, media aspect ratio and these gaps determine section height. Adjacent sections must not acquire viewport-sized blank space. The first priority example is Reefer, followed by all other routes; no route-specific patch can leave the general immersive rule active.

Shell: max1280 at1440 with80px sides;32px sides between600–1099;20px phone;16px below360. Desktop nav at>=1100 and height>500; otherwise compact. Fonts remain Archivo/Inter Tight. H1 `clamp(44px,4.6vw,72px)` desktop, compact `clamp(34px,5.4vw,56px)`, phone `clamp(34px,9.7vw,40px)`. Ordinary H2 32–44/phone28–34; selected Home H2 up to72/phone40. Large editorial H2 `clamp(44px,4.4vw,64px)` desktop/34 phone. Body16/1.6, lead18/1.55. Use specified palette and48px controls (44 minimum),3px focus ring/3px offset. No large type or media is stretched to manufacture section height.

Implement Home first, then About/Services/Industries/Coverage/Safety and six service details; then Team/Resources/16 proposed FAQs/Profile/guide/checklist; then forms, careers, legal and access/error branches. Use COPY-PLACEMENT nodes and retain unmapped useful baseline content/actions. Do not render evidence/owner-confirmation notes as marketing copy. Guides retain the five original anchors, with step6 material inside Documentation. Preserve all original service anchors.

Photo ownership is absolute. Home owns its two different scenes and portrait variant; no other route borrows them. Contact's Cape Town image occurs once in its hero, lower location text only. Quote's container image occurs once in its hero, sidebar text only. Mobile split images use natural/contained composition so faces, hands and DS decals stay visible. Preserve the company-profile Google Drive URL verbatim.

### 3. Complete native navigation and footer

Use `List`24px in a48×48 summary below1100; visible Menu never appears. `Open navigation` becomes `Close navigation`, and `X` replaces the icon. At320, quote can move inside the panel. Panel ivory, height bounded below72px header, internal scroll. Native details keep full content in HTML. Open one Company/Services/Resources peer at a time. Escape closes deepest group, then main disclosure, with focus return; pointer outside, focus leaving, route selection and desktop breakpoint close it. Never trap focus or prevent native links. Footer groups and all six legal links remain complete.

The initial header is transparent over the actual hero. Tint supplies contrast at every crop. Scrolled contrast stays stable; do not fade labels against an incompatible surface. Implement the exact SHARED-INTERACTIONS choreography: panel open300ms opacity0→1/y−6→0, close200ms opacity1→0/y0→−4; rows360ms, start60ms,30ms stagger capped180ms; close row fade160ms. All links readable by600ms and usable immediately.

Compact subgroup Plus24 rotates45 degrees into X over320ms and reverses. Desktop CaretDown16 rotates180 degrees over320ms. Main List24 crossfades/rotates to X over300ms in a fixed48px target. CSS ease `cubic-bezier(.22,1,.36,1)`; close `cubic-bezier(.4,0,.2,1)`. Native details remain the semantic/no-JS fallback.

One scoped helper measures compact subgroup content once: height0→scrollHeight300ms then auto; close current height→0 over220ms. Animated close immediately synchronizes expanded state, disables departing links with inert/accessibility hiding, returns Escape focus, then removes open after exit. Cancel previous listeners/timers and reverse from current visual state on rapid taps; no stale timeout can close a reopened group. Focus into an opening panel settles it instantly. Outside/focus-leave do not steal focus; route links navigate immediately. On resize/breakpoint/unmount settle/dispose safely. Do not animate page heights or create a generic accordion framework.

### 4. Preserve forms, careers and legal information

Contact stays a complete single-column form. Quote retains three actual fieldsets, two columns within desktop fields and every field stacked on phone. Keep `/api/enquiries`, actual payload keys/legacy service values, honeypot, idempotency, field error bindings/focus, `response.ok && result.ok===true`, reset/error/conflict behavior and native validation. Cookie choices never change form consent. No invented success message or animated errors.

Career data stays server-rendered and published-only. Keep all real empty/unavailable/closed/invalid-ID branches; no application on a closed/unavailable role. Long titles grow. Keep private PDF processing and5MB maximum; on success use the actual status-only branch. No fixture people/jobs/artwork enter data or app tests against a real database.

All six current legal documents and draft notices stay verbatim. Expanded legal references are a separate review track in LEGAL-PROPOSALS. Do not publish bracketed values or import those drafts by default. Replacement needs explicit copy approval and confirmed company facts; current drafts do not claim legal certification. This boundary is decided, not an implementation-model editorial choice.

### 5. Add essential-only choices

Transcribe SHARED-INTERACTIONS's exact copy. Accept/Decline have equal48px prominence; no optional categories or tracking. Accept records `acknowledged`; Decline records `optional-declined`; both preserve essential functions and enable no future tracking. Settings is deliberately opened, accessible title, native modal focus/Escape/return; notice is nonmodal and never steals focus. Footer fallback is `/legal/cookies#cookie-settings`. Add the exact static fallback text/anchor while keeping current legal prose.

Record only `ds.cookie-choice.v1` → `{schemaVersion:1, noticeVersion:'2026-10-02-essential-only', choice, expiresAt}` with180-day expiry (product choice, not law). Guard parsing/schema/expiry/storage exceptions. Revision invalidates the record. In-memory fallback works for the visit. No personal identifiers, optional trackers, auth/driver clearing or API calls. Show notice after readable content, tuck while compact nav is open, restore if unchosen; settings/errors take priority over decoration.

### 6. Verify actual navigation pending before adding the loader

Use installed vinext0.0.50 `useLinkStatus`, which is source-inspected but not yet renderer-tested. Isolated delayed public navigation must demonstrate pending true, real commitment/readiness, pending false, cancellation/unmount and rapid A→B→C. Old tokens cannot release new navigation. Exclude auth/private/API/form/hash/external/download/same-route actions without preventing normal native behavior.

If the active renderer does not supply reliable pending, preserve normal native navigation and record the limitation; do not fabricate a timer, patch history, inspect internal window hooks or add a loading boundary to private routes. A useful old page gets compact pending; full artwork only where requested main content genuinely is unavailable. Never delay ready SSR or wait for images/fonts just to play a splash.

### 7. Implement the approved motion after static comparison

Use MOTION.md and MOTION-KEYFRAMES as timing/geometry authority. They supersede research/prototype playback. Home750×220, three nodes,48×30 ribbed parcel;4.8s schedule retained. HTML captions align to nodes desktop and stack phone. Coverage2.8, Safety2.4, Guide1.5; other declared stories1.2–1.8. Exact route/section placements are in keyframes.

Implement content first: hero words/short phrases720ms power3.out, y14→0/opacity0→1,45ms stagger capped320ms; narrative headings650ms y12→0,35ms capped210ms. Whole intro600ms starting120ms after heading; blocks580ms with70ms capped210ms, y<=12. Below-fold groups trigger at their own top entering the lower12% of usable viewport, once per mount. Use server-rendered spans with explicit spaces/natural wrapping; no character typing, SplitText, inaccessible duplicated text or runtime innerHTML. Photo scale1.015→1 over800ms only decoded/eligible width>=600; phone static scale. Fine-pointer arrows move3px/160ms; focus ring and control use are immediate.

Use the exact arrival schedule in keyframes: eyebrow0ms/280ms, heading80ms, intro200ms, optional actions260ms, decoded photo0ms. Final title by1.12s; controls/header/logo stable. Notice240/180ms and deliberately opened settings200/160ms use the same restrained opacity/transform family, never delaying focus. Footer narrative groups may use the whole-block token; legal/form/live content stays stable.

Never hide SSR while imports are pending. Eligibility checks precede optional imports and repeat after resolution. Already visible hero gets at most200ms early setup opportunity; late enhancement, focus or anchor access leaves it final. First-load opportunity is also bounded by200ms since first contentful paint where available; do not hide an already-read heading after hydration. Cached later route entry can animate promptly. Focus/anchor/hidden-tab/preference changes settle content. Fields/errors/statuses/legal body/live records/Team frames stay static.

Remove Replay controls, row/gaps/borders, attributes and listeners. Keep one module-memory Set keyed by pathname+stable figure ID for this document. At35% actual drawing-frame visibility, mark started immediately and run once. Header is excluded from the observed area. If already recorded, mount final. Offscreen/hidden/tab/route/preference interruption settles final and stops. Scrolling back, resizing and client-navigation return cannot restart it; full refresh resets eligibility. Unreached drawings stay eligible on a later visit. No persistent history, scroll scrub/reverse, animation control UI or extra actor per section.

Loader: complete genuine PNG224×158 at(168,72) in560×440;32-unit clear space. Full folded route and separate travel prefix to(280,276); parcel24×18 rests on the route, not inside brand clear space.300ms real-pending threshold,1.8s once, quiet hold, no percent or success stamp. Real readiness/failure immediately cancels; <=120ms exit cannot delay input. A large presentation is bounded at8s, then compact truthful status while actual work remains pending. Static/reduced/save-data/import-failure defaults settle immediately. No movie/audio runtime or new motion package.

Capture root before import, confirm identity/connection after await, and own every observer/listener/timer/tween including callback-created work. Dispose that old root only. Store started-figure history separately from disposable contexts, so route cleanup cannot erase it. Settle on hidden tab/offscreen/preference/route leave; clean only local instances. No global kill or replacement-root cleanup. Do not run decorative work after settlement. Reserve dimensions, avoid animation-caused long tasks>50ms and measure instead of adding a smooth-scroll/parallax library.

### 8. Run existing tests and focused behavior checks

Run `npm run typecheck`, `npm run lint`, `npm run test:ui`, `npm run test:domain`, focused enquiry/careers/application/auth tests and `npm run test:rendered` (includes build). Update obsolete presentation assertions to approved structure; retain meaningful API/auth/SSR/ownership/domain checks. Use isolated fixtures for alternative server vacancies, submission results and delayed navigation. Never change business logic, database, security or storage to make a mockup pass.

### 9. Browser/design QA and local handoff

Keep existing React/vinext/Cloudflare preview. Every destination:360/390/768/1024/1440;320 overflow;844×390 landscape;1440×1200; real200% zoom/large text. Confirm hero-only viewport minimum, natural following height across different viewport heights, zero Replay UI/gaps. Test graphic first-entry/final/offscreen-return/SPA-return/full-refresh, interrupted sequences, and menu start/mid/final/close/rapid reversal/keyboard/reduced motion in every layout. Test cookies/storage failure/no-JS/save-data/import-failure, actual API states/error focus, private PDF handling and portals. Inspect crops/decals, console/network errors and performance.

Compare code/reference screenshots together at matching viewport/state: typography, assets, header/form/footer, settled graphics and complete copy. For spacing/automatic playback/menus the finalized written revision is the explicit new target; old oversized screens/Replay rows are not targets. Capture revised app screenshots and timing frames. Read Product Design design-qa, fix all P0/P1/P2, recapture and compare. Write root `design-qa.md` with `final result: passed` only after actual app QA. Existing design checks are prior-variant proof, not revised implementation verification. Keep preview running; verify a browser-reachable protected URL before sharing. Loopback/private IP failed from Windows; an open request returning queued or HTTP200 alone is not user-visible verification.

Completion: all templates and destinations match the reviewed composition, real behavior passes,20 original assets remain owned/unaltered, six Team placeholders remain, current legal drafts and legal confirmation boundary remain explicit. Present the verified local main-site preview and test/QA results. Deployment and coming-soon replacement still require a separate instruction.
