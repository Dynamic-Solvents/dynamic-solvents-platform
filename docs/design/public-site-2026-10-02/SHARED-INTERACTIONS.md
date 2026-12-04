# Shared interaction and state designs

Status: revised written contract in Plan Mode after the user's latest spacing and motion correction. Option3 is selected; plan finalization is pending. [PLAN-REVISION.md](PLAN-REVISION.md) supersedes the earlier prototype's immediate menu close and Replay controls. No prototype/application is rebuilt in this revision.

## Compact navigation

Apply below1100px or at short-landscape height<=500px, not just phones. Remove visible `Menu` text entirely. Closed control uses installed Phosphor `List`24px in a48×48 target: three horizontal lines. Icon is decorative; accessible name is `Open navigation`. Keep the genuine DS logo at the left and a compact quote action only when it fits without reducing the target. At320px, quote may move into the expanded navigation; do not crowd the brand and icon.

Retain native details/summary semantics for the top disclosure and Company/Services/Resources groups. The main `List` softly crossfades/rotates into Phosphor `X` in the same48px target over300ms; reverse on close. Accessible name changes immediately to `Close navigation`. Each compact subgroup shows Phosphor `Plus`24px, rotating45 degrees to become X over320ms and back on close. The expanded main panel is bounded to the visible height below72px plus safe-area header space, using an ivory reading surface. Internal scrolling keeps the longest group reachable.

Use a non-modal disclosure: no artificial focus trap or ARIA menubar. Escape closes the deepest open group, then the main disclosure, returning focus to its activating summary. Pointer outside, focus leaving the whole navigation, successful route selection and breakpoint change to desktop close it. Opening one Company/Services/Resources group closes its peer. Every action works with keyboard and before animation import.

States to design: compact closed over light hero; closed over dark hero; open all groups collapsed; Company expanded; Services expanded; Resources expanded; short-landscape internal scroll; keyboard focus; scrolled header; reduced-motion instant open/close. Preserve every current destination, overview link and PAIA link. Do not add a search feature that has no content/search implementation.

Desktop disclosures keep Company, Services and Resources native menus. The hero tint supplies readable labels; dropdown panels can be opaque ivory. Maintain48px rows, clear overview links and legible descriptions. At zoom or constrained width, switch to compact navigation before links collide.

## Menu choreography and reversible disclosure behavior

| Element | Open | Close |
| --- | --- | --- |
| Desktop/compact main panel | opacity0→1, y−6→0,300ms | opacity1→0, y0→−4,200ms |
| Visible menu rows | opacity0→1, y8→0,360ms; start60ms after panel;30ms stagger capped180ms | fade together160ms; no long reverse stagger |
| Desktop Phosphor CaretDown16px | rotate0→180 degrees,320ms | rotate from current angle→0,320ms |
| Compact subgroup Phosphor Plus24px | rotate0→45 degrees,320ms | rotate from current angle→0,320ms |
| Compact subgroup content wrapper | height0→measured scrollHeight,300ms; finish height:auto | current measured height→0,220ms |

Ease for panels/rows/icons is `cubic-bezier(.22,1,.36,1)`; collapse uses `cubic-bezier(.4,0,.2,1)`. Last opening row settles by600ms. Links work immediately and focused rows/panel settle immediately; entrances never delay keyboard access. Targets do not move with their icons. Hover must not be the only way to open a menu.

Implement one small scoped disclosure helper in PublicNavigationBehavior. CSS handles icon/panel/row transitions; one measurement and a bounded completion handler handle the local group height. Opening sets native open first and restores interaction. For an ordinary animated close, synchronize accessible expanded state immediately, make departing content inert/hidden to accessibility, let the short exit finish, then remove open. Escape returns focus immediately. Outside-pointer/focus-leave never steals focus. Route selection keeps native navigation unmodified and never waits for exit; unmount closes/disposes immediately.

Rapid open/close/reopen cancels the previous timer/completion listener and reverses from the current style/height; it cannot snap closed after reopening. Peer opening closes only its peer. Resize/breakpoint changes settle group height to auto or the closed state; no continuous measurement loop, no page-height tween and no ResizeObserver framework. With no JS, failed enhancement or reduced motion, native details open/close directly. Reset inert/aria overrides on disposal and guard callbacks with the captured navigation root.

## Essential-only cookie notice

The user explicitly selected essential-only behavior. No optional tracker is installed or granted future permission by either choice. Supabase sign-in and driver offline storage remain restricted-surface necessities, not marketing cookies created by browsing a public hero. The temporary review tunnel's access cookie is not a production DS cookie.

Design a non-blocking notice on a visitor's first public visit. Desktop: bottom-right,480px maximum width,24px content padding,16px offset from viewport/safe area. Phone: bottom inset12px,12px left/right,20px padding. At short landscape heights or large text, use a normal-flow notice or a bounded scrolling region; it cannot hide every route control or become taller than the viewport.

Proposed exact notice copy:

**Your cookie choices**

`This site uses essential cookies and storage where needed for sign-in and secure features. We do not use analytics or advertising cookies.`

`Accept acknowledges this notice. Decline records that you do not want optional cookies. Both choices keep essential features available and do not permit future tracking.`

Actions: `Accept`, `Decline`, `Cookie settings`; secondary policy link `Read our Cookie policy`. Accept and Decline have the same48px height, comparable width/contrast and the same visible prominence. No preselected toggle, timed auto-accept, consent-by-scroll or dismissal recorded as acceptance. A quiet close control, if used in the selected design, dismisses only for the current view and records no choice.

Keep the requested `Accept` and `Decline` labels. The wording is explicit because a site with no optional cookies cannot offer an all-purpose opt-in/out of necessary sign-in storage. Both choices preserve the essential-only operation described above.

### Cookie settings

Deliberately activated preferences panel: `Cookie settings` title, essential-only explanation, one expandable `Essential functions` row marked `Always active when needed`, and no fictional analytics or advertising category toggles. Show when authentication storage is used and that browser-level blocking can affect login. Include `No optional cookies are enabled` as text, not a toggle. Actions: `Accept` / `Decline` (same effect distinction as above) and `Close settings`. Preserve focus return, keyboard escape and accessible title; never open settings automatically.

Footer `Cookie settings` reopens the same panel on every public route. Without JavaScript the link leads to `/legal/cookies#cookie-settings` and the page states that no optional tracking is used. With disabled storage, the public site remains usable and the notice does not repeatedly announce itself during one mounted session.

### Choice record

Proposed local record: key `ds.cookie-choice.v1`; value has schema version, notice version, choice (`acknowledged` or `optional-declined`) and expiry. Do not store names, email, IP, user IDs, advertising identifiers or business-form payloads. A180-day expiry is a product recommendation, not a statutory deadline; a notice/category revision invalidates the record immediately. If storage access throws, keep an in-memory decision for the current page/session, avoid a crash and leave policy access available. Never clear authentication/driver storage through this preferences UI.

### State coordination

Show the notice after the page is readable, never under a loader. Opening compact navigation temporarily tucks the unchosen notice away; closing navigation restores it. A deliberately opened settings panel takes priority over decorative motion. Form error summaries/statuses stay stable and visible. Neither notice choice reloads the page, navigates away or hides content.

Use MOTION.md's restrained notice240ms entry/180ms exit and settings200/160ms opacity transition. Focus and buttons are immediate; reduced motion skips transitions. Hiding for navigation/loader ownership is immediate when needed, so surfaces cannot overlap while a decorative exit finishes.

## Loading — behavior before choreography

The genuine-logo loading artwork and timed films exist as prior-variant design references. Current literal geometry/timing is in MOTION-KEYFRAMES.json; the research system records its origins. Implementation awaits plan finalization. Its behavior constraints are settled:

- Use genuine DS artwork and simple local vector primitives. No reusable photograph, counterfeit logo drawing, fake vehicle telemetry or progress percentage.
- Only appear during genuine public navigation/loading. A ready SSR page must never wait for a mandatory intro.
- Use a300ms reveal threshold so prefetched instant routes do not flash a loader. A proposed1.8s decorative sequence runs once and then holds; actual readiness always cancels it immediately. Entrance/exit details remain subject to storyboard review.
- Native links, modified clicks, downloads, hash anchors, external profile/WhatsApp/phone/email links and submissions keep their original behavior. The loader never covers a form submission or private portal route.
- Do not monkey-patch browser history, add a global root loading boundary that changes portals, or hide server-rendered content until GSAP arrives.
- The installed vinext0.0.50 next/link shim exposes useLinkStatus and onNavigate. Read-only source inspection confirmed pending is set around navigateClientSide and reset in finally while mounted. A scoped child bridge can report real public-link pending state to a public loader owner; verify commit/cancel behavior in the rendered application before adopting it. Use per-navigation tokens and release on pending false, commit or unmount. Do not use internal window hooks. Same-path/hash navigation skips the loader; unmount and failure release it.
- Loading overlay cannot steal focus, prevent a ready page being read, create a layout shift or require its animation to finish before removal. A short bounded failure escape returns to the readable current page.
- Reduced motion: static genuine logo/status with immediate removal on readiness. Save-data: omit decorative sequence. Failed animation import/no JS: normal native navigation with readable SSR content.
- Use the saved folded route and travel prefix ending(280,276), with zero marker y-offset and at least32-unit genuine-logo clearance. No invented brand animation or downloaded reference movie.

## Motion scope and protected states

Use installed GSAP/ScrollTrigger for content/graphic sequences and CSS for simple menu/icon feedback. Current choreography follows MOTION.md and MOTION-KEYFRAMES.json; research remains evidence, not a competing timing contract. No new animation package is needed. Store one active GSAP context per captured public surface and revert/kill its work on route changes. Native scroll and text wrapping remain stable. No autoplay audio, auto-spinning logo, scroll pinning, animated legal reading, moving form fields or obscured errors.

Design every finish state first. The complete final state is SSR/no-JS/reduced-motion/save-data/import-failure. Do not hide content while waiting for imports. A graphic starts once at35% actual frame visibility, is immediately recorded in a route/figure module-memory Set, finishes if hidden/offscreen, and stays final on return. Full document refresh resets the Set. Remove all Replay buttons, rows, borders, gap reservations, data attributes and listeners from the future application. Team frames, legal prose, form fields, errors/statuses and live career records stay static.

Hero/section title cadence, block entries, decoded-photo settling and focus/anchor fallbacks are fully specified in MOTION.md. All following sections remain natural height while moving elements use transforms/opacity. No motion adds empty spacing or creates a page-exit gate.

## Function contracts

Preserve enquiry and application payloads, service values, endpoints, honeypot/idempotency, field validation, error focus and strict success handling. Preserve published vacancy queries and closed/empty/unavailable states,5MB private PDF application handling, six existing legal routes/draft notices, company profile URL and login access behavior. Content research and UI motion never authorize altering these contracts.
