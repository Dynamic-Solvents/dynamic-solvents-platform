# Motion research — Dynamic Solvents public site

**Status: source and supplied-upload review complete, 2026-10-02; concrete motion proposal ready for design review.** Both uploaded clips have been inspected through timecoded native frames. They are sufficient to proceed; no further upload is a blocker. The final visual direction and storyboard remain subject to design selection/approval before implementation. Existing approved photography retains its route ownership; Team portraits remain placeholders.

Use the installed GSAP foundation for the eventual website. Visual evidence now includes Charlie Hills’s nine-second planning infographic, the uploaded19.2-second Kylian/Molted film and the uploaded15-second Ajith showreel. The second upload is not established as twoclipping’s UI-morph clip; that source remains caption-only. Detailed observations are in [motion/UPLOAD-ANALYSIS.md](motion/UPLOAD-ANALYSIS.md); concrete genuine-logo loading, existing4.8-second Home timing and complete route proposals are in [motion/DS-MOTION-SYSTEM.md](motion/DS-MOTION-SYSTEM.md).

## 1. Exact references and evidence coverage

| Supplied reference | Retrieved directly through Firecrawl | Live browser evidence | Coverage / exact limitation |
| --- | --- | --- | --- |
| [Charlie Hills — 2104859117471105244](https://x.com/charliejhills/status/2104859117471105244?s=20) | Full returned public post text, thread excerpt and source links; HTTP 200 | Embedded video/GIF loaded with duration 9 seconds, readyState 4. Native screenshots captured after explicit seeks to 0.001, 2.001, 4.501 and 8.801 seconds | Four actual frames inspected. The nine-second GIF is a “10 steps” infographic, rather than proof that an embedded product UI uses a particular animation library |
| [twoclipping — 2103273003555402193](https://x.com/twoclipping/status/2103273003555402193?s=20) | Detailed prompt template and returned comments; HTTP 200 | Player identified as `Video "Unable to play media." [disabled]`. At inspection: currentTime 0, duration null, empty media src. Attempting Play did not populate the source or advance time | Caption and DOM verified; no moving frames, duration, spring behavior, render quality or seamless loop visually verified. Logged-out UI is visible; the precise cause of the media failure is not independently established |
| [Kylian Cros — 2103490543607255347](https://x.com/kylianCros/status/2103490543607255347?s=20) | Public caption; HTTP 200 | Original X player: currentTime0, durationnull, currentSrc empty, srcnull, readyState0 | X access was blocked; the subsequently supplied local Kylian/Molted MP4 is now visually reviewed. Exact-ID web search returned no results. Uploaded bytes are not independently matched to X |
| [Ulysse — 2105682565352816902](https://x.com/ulyssexbt/status/2105682565352816902?s=20) | Public post, thread article URL and returned comments; HTTP 200 | Exact post contains text and an article preview; no video elements | This particular post did not expose a clip. Its linked article requires a separate review; Firecrawl scrape of the X article URL was explicitly unsupported |

All four X scrapes requested markdown, links and a screenshot with a live fetch (`maxAge: 0`). Every response warned: **“The engine used does not support the following features: screenshot, waitFor -- your scrape may be partial.”** HTTP 200 therefore established retrieved text, not visual inspection. Live interaction was used separately. No remote video was downloaded. The saved JPEGs are native page screenshots of the rendered Charlie video.

Additional direct sources:

- [Charlie’s linked public guide](https://charliehills.substack.com/p/claude-code-motion-graphics): Step 1 describes an example one-line video prompt; Step 2 names Hyperframes and the public skills pack. The page states **“You’ve done steps 1 and 2. The rest is for subscribers.”** Steps 3 and 4 and the remainder were not read beyond that gate; no signup was attempted.
- [Charlie’s public motion skills repository](https://github.com/charlie947/motion-graphics-skills): the retrieved README lists thirteen named skills and their intended outputs.
- [Hyperframes public repository](https://github.com/heygen-com/hyperframes): the retrieved README identifies it as an HTML/CSS/media/seekable-animation renderer for deterministic MP4 video. It also documents GSAP as one possible animation adapter.
- [Charlie’s linked X article](https://x.com/i/article/2104184383989293056) and [Ulysse’s linked X article](https://x.com/i/article/2105003200877146112): direct scrape returned **“we do not support this site”**. Neither is claimed as fully reviewed.
- Firecrawl returned a low-credit account hint during the article attempts. Further paid retrieval is unnecessary; the supplied upload review is now complete. The live browser session was closed when web research finished.

A search hit discussing Remotion or Three.js on Reddit is not evidence that one of these exact four creators used them. Such attributions are excluded.

## 2. Charlie’s actual inspected frames

Capture metadata is in [motion/charlie-frame-capture-metadata.json](motion/charlie-frame-capture-metadata.json).

| Actual playback time | Saved native frame | Observed composition / change |
| --- | --- | --- |
| 0.001s | [0s frame](motion/charlie-frame-0s.jpg) | Fixed dark navy portrait infographic. A heading sits above a serpentine ten-step track; labels and fine caption boxes are visible before the moving highlight. The track is mostly subdued. A small browser-like panel occupies the lower-left area |
| 2.001s | [2s frame](motion/charlie-frame-2s.jpg) | The same composition remains. A blue highlight has advanced across the first horizontal section, around the first two nodes. The small lower panel begins to show its own text/content |
| 4.501s | [4.5s frame](motion/charlie-frame-4-5s.jpg) | The same track now carries blue/cyan illumination through the top row, around the bend, across the next row and into the lower-left turn. A small bright point sits on the leading edge of the highlight. The lower panel shows several window/panel thumbnails. Main instructional labels remain legible and stationary |
| 8.801s | [8.8s frame](motion/charlie-frame-8-8s.jpg) | The track is subdued again in the captured near-end frame; the lower panel shows larger window previews. This frame shows reset behavior. It does not independently establish a perfectly seamless loop or the timing of every intermediate step |

The reference’s useful visual mechanism is continuity: a single traced route links stable information, so emphasis moves while the reading layout stays familiar. That suits logistics planning. The ten-step density, colored glow, tiny inset screens and perpetual social-video loop do not automatically suit the DS website.

Actual infographic text visibly includes “Install the video skill,” “Add my 13 skills,” “Build MOTION.md,” “Make Claude read it,” “Add Apple’s rules” (with an `apple-design` mention) and “Use real components” (with 21st.dev prompts). These are the source’s workflow recommendations, not installed capabilities or instructions applied to this project. Exact implementation tools cannot be recovered from rendered pixels alone.

## 3. What the other captions actually say

### twoclipping: authored prompt, clip still needed

The direct post text describes:

- One persistent shape that morphs size, radius and color; internal text has separate short enter/exit timing.
- A warm-gray field, black/white components, one accent and Geist.
- Restrained springs with only a tiny overshoot; bouncy easing, particles, glows and gradients on UI chrome are banned in the prompt.
- A 120 BPM, seven-bar sequence: button → loader → check → dynamic island → music player → progress/volume control → toggle → tabs → chart → command palette → toast → button.
- A single 1440 × 1440 HTML file driven by `seek(t)`; each frame is a pure function of time, using closed-form spring step responses.
- Pointer drags derive values from actual cursor positions. The two edges of the tab indicator use different springs.
- NumPy for a measured beat grid; Playwright for rendering; four subframes blended through ffmpeg `tmix` for 60fps output.
- Frame-per-beat review before final rendering and careful loop seam checks.
- A warning that broad `will-change` on scaled text can reduce clarity.

These are verified instructions in the caption. Their successful execution, exact motion, source code, lack of After Effects and quality of the finished video are creator claims rather than independently verified facts here.

For DS, consider continuity, separate content timing, direct interaction and deliberate review. A beat-synced autonomous UI tour, fake cursor, music player and completion check would misrepresent ordinary website interaction. The supplied Ajith showreel provides actual shape/ribbon continuity evidence, but is not attributed to this twoclipping post. Work proceeds from the two supplied clips without requiring that inaccessible video.

### Kylian: outcome claim, little build detail

The caption calls the result motion for the molted.cloud landing page and “basic kinetic typo,” attributed to one Claude Opus 5.5 prompt. It does not identify an animation library, rendering tool, skill name, timing curve or implementation contract. The freelance price comparison is opinion, not evidence of production readiness.

The local Kylian/Molted upload has now been reviewed: it contains staggered/blurred headline swaps, shallow feature planes, a decelerating counter, a readable task card and a particle-to-logo finish. Exact source code, spring parameters and runtime dependencies remain unknown; the detailed timecoded review separates those facts.

### Ulysse: production workflow described in text

The caption describes storyboard → build → self-review → fix → render, one protagonist, one accent, continuity between scenes, a pure function of time, a BPM grid and a claimed 60-second 1080p/60fps film. It asks for six words maximum on screen and a hook in two seconds. The self-review prompt scores beats and revises the weakest three.

The storyboard/review discipline is useful. The six-word rule, sound grid and constant hook cadence concern a promotional film; they should not shorten required DS cargo, legal, safety or enquiry copy. No source-identified standalone plugin or motion skill name appears in the retrieved exact post.

## 4. Named tools and actual availability here

Capabilities were checked against all 177 cloud skills, the executor skill listing (empty), the callable tool catalog, installed project modules, standard project/workspace skill directories and available commands. Results are saved in [motion/tool-availability.json](motion/tool-availability.json). Nothing was installed.

| Source-named tool / skill | Source attribution | Verified availability in this environment | Decision for eventual DS site |
| --- | --- | --- | --- |
| Claude Code / Claude Opus 5.5 | All four captions or the public Charlie guide | Claude CLI is not on PATH; Opus is not a provided model/tool in this task | Creator provenance only |
| Hyperframes / `heygen-com/hyperframes` | Charlie public guide Step 2 | Not a project module, callable MCP tool, installed skill or PATH command | Optional separate video export research; not a required website runtime |
| Charlie’s thirteen skills | Public guide and repository README | None is installed in the cloud/executor skill catalogs; standard local `.claude/skills` and `.agents/skills` directories are absent | Read as public reference material, not invoked or installed |
| `apple-design` | Visible Charlie infographic | No exact named installed skill/tool found | Do not claim to have run its audit |
| 21st.dev component prompts | Visible Charlie infographic | No matching callable installed app/tool found | No invented “21st.dev generated” attribution |
| Playwright | twoclipping caption | Project Playwright / `@playwright/test` 1.63.0 are installed | Available for future browser verification and research snapshots |
| ffmpeg / `tmix` | twoclipping caption; Charlie repository export notes | `/usr/bin/ffmpeg` and ffprobe available | Useful only if a separately authorized film is needed; no video download used |
| Python / NumPy | twoclipping caption | NumPy import spec exists in the current Python runtime | Not needed for interactive website motion |
| GSAP / ScrollTrigger | Existing DS implementation; Hyperframes README lists GSAP as an adapter | Installed GSAP is **3.15.0**, while project manifest declares **^3.13.0** | Retain current runtime; update documentation to distinguish declared range from resolved version |
| Remotion, Three.js, Motion, Framer Motion | Not identified as the runtime by the four exact posts | Not resolved in the project | No source-backed reason to add them |

The thirteen public repository names are `brand-intake`, `motion-brief-writer`, `launch-video`, `apple-launch-film`, `vox-explainer`, `animated-chart`, `milestone-reveal`, `motion-effects`, `title-sequence-3d`, `model-showdown`, `newsletter-promo`, `loop-cover` and `reel-export`. Their documented scope is branded video/graphics production. Matching names in a repository do not make them installed skills.

Separate existing Figma motion skills and creative-production skills are available in this session. They were not named by these creators and were not invoked for this report. The report applies the [Firecrawl skill](skill://plugin_asdk_app_6a314a73f8ac819195b0d55e36b9c609/firecrawl/SKILL.md) for retrieval and attribution.

## 5. Existing DS foundation and refinements to consider

Read [the previous motion specification](../../public-site-2026-10-01/MOTION.md), [app/motion-effects.tsx](/workspace/dynamic-solvents-platform/app/motion-effects.tsx), the public header and current CSS. This is a code inspection, not a newly run behavioral QA result.

The current implementation already has route-scoped dynamic imports, a late-import active guard, one-time plugin registration, `gsap.context`, `gsap.matchMedia`, reduced-motion and save-data checks, excluded form/status areas, native `details` menus, once-only section reveals and a packet/path Home planning sequence. It does not contain a branded route loader or route exit transition. Its current story schedules are Home 4.8s, Coverage 2.8s, Safety 2.4s and cargo-brief rules 1.5s.

Keep the underlying approach. Before eventual implementation:

1. Capture the route’s actual root element and retain that reference for cleanup. The current cleanup resolves a root by ID again; a newly committed page with the same ID should not be altered by an old route’s disposal.
2. Track and kill tweens created in `toggle`, scroll/observer callbacks and post-`image.decode()` continuations explicitly, or register those callbacks with the owning GSAP context. A context’s synchronous setup does not automatically make every later callback-owned tween safe. Current photo cleanup disconnects its observer and sets a disposed flag but does not retain the created tween; current menu cleanup removes the toggle listener but does not retain its tween.
3. Use one animation owner per target. Fast open/close/open menu actions should cancel the prior panel tween and settle from the current state rather than accumulate `fromTo` tweens. Closing native disclosure remains immediate.
4. Check reduced motion and save-data eligibility before loading optional animation modules. Re-check after import; respond to preference changes while mounted. Save-data is optional browser information, not a universal capability.
5. Use one shared “finish and stop” path for every decorative storyboard. Home currently listens for hidden-tab state; apply the same contract consistently to Coverage, Safety and brief diagrams. Mark completed status and remove visibility work when finished.
6. Cap section stagger explicitly at 240–300ms, independent of the number of rows. The current source uses 60ms each without a count-based cap.
7. Clear animation properties on actual target nodes, including nested images and SVG attributes/progress, if partial setup fails. The current catch keeps the static baseline for import failure, but future expanded setup should actively roll back partial writes.
8. Avoid repeating an already completed story when a breakpoint recreates media setup. Keep completed-state knowledge for the current route visit; a browser preference change must settle, not restart the sequence.

These are implementation considerations from the current source, not changes made during this research.

## 6. Proposed motion language after clip review

**The following numbers and story treatments are candidates, not approved motion visuals.** The supplied clips are reviewed. The concrete proposal in [motion/DS-MOTION-SYSTEM.md](motion/DS-MOTION-SYSTEM.md) governs the next storyboard review while retaining the existing4.8-second Home schedule.

DS motion should suggest a considered handoff and a connected route. Use navy as the stable field, sky blue as the single moving emphasis, ivory for readable copy. Keep genuine truck decals and the company logo stationary and accurately rendered. Do not move a branded photograph as though it were a live vehicle.

| Event | Candidate behavior | Timing | Lifecycle / static behavior |
| --- | --- | --- | --- |
| First hero entry | Whole heading block rises 12–16px with a mild opacity change; intro follows once. No character splitting | Heading 520–600ms, intro 360–450ms at +100ms, `power3.out` / `power2.out` | Begins only after visible DOM exists and eligibility passes. CTA and functional copy are readable immediately |
| Photo entry | Optional 1.01–1.02 → 1 inside a dimensioned frame, after decode | 550–700ms | Skip on mobile, reduced motion and save-data. Never hide a failed image behind a reveal or change approved crops |
| Section entry | Heading and up to three groups settle by 8–12px; minimum starting opacity about 0.85 | 380–480ms; 50–60ms stagger capped at 240–300ms | Once near top 88% of viewport. Text-heavy, form and status areas remain stable. If focused before reveal, settle immediately |
| Menu panel | Panel opens with ≤6px offset; caret rotates independently | 140–180ms, ease out | Native semantics own open/close. Links usable immediately; Escape and outside close do not await animation |
| Link arrow | Small directional translation | 2–3px, 120–160ms | Pointer hover or keyboard focus only; no moving target hitbox |
| Route arrival | At most one short opacity settle on a designated decorative/heading group after committed route | 140–200ms | Navigation commits immediately. Back/forward, anchor and focus management take precedence |
| Signature diagram | One packet or one stroke links stable planning labels | Existing 4.8s maximum Home schedule is a starting candidate | Runs once when ≥35% visible. Leaving view, hiding tab or changing motion eligibility finishes to final state and stops |

Favor one signature demonstration per route over animating every card. Do not make testimonial or operational numbers count upward; do not imply live fleet tracking, route clearance, customs approval, cargo acceptance or safety certification.

A rendered `seek(t)` film and an interactive site have different clocks. The film’s deterministic time function is valuable for a review storyboard; production UI must be driven by real disclosure, focus, route, decode, pending and response events. A website does not need a beat grid, ffmpeg pipeline or fake cursor.

## 7. Provisional loading concept: a route joining a stable DS mark

The uploads are reviewed. The concrete proposal is a stable genuine DS logo with one parcel on a folded route around/below its clear space, documented with normalized geometry and timecoded states in [motion/DS-MOTION-SYSTEM.md](motion/DS-MOTION-SYSTEM.md). The behavior below still applies. Approve the generated storyboard before implementation.

A navy loading surface carries the genuine complete DS PNG, including its integrated Dynamic Solvents bar, fixed at its native aspect ratio. One thin sky-blue route with two restrained bends and a single parcel supplies movement outside the logo’s clear space. Its status describes real page loading. A compact pending variant shares the same material; no new photograph, video or heavy effect is needed.

The state contract is more important than a decorative percentage:

| Real event | Candidate visual behavior | Required meaning |
| --- | --- | --- |
| No actual pending work | Do not mount loading UI. SSR content is present | Fast visits do not wait for an artificial opening sequence |
| Actual route/data pending <300ms | Reserve the existing content shell; optional no indicator | No flash for a fast operation |
| Still pending after 300ms | Show the compact loading treatment and one stable “Loading page” status. Trace the route once over roughly 1.2–1.8s | A decorative traversal is indeterminate activity, not a measured fraction of a network task |
| Decorative trace ends while request remains pending | Hold the quiet composition and same status; no forever-moving packet | Reaching the route’s end does not claim the page or cargo operation is complete |
| Actual route commits / requested data is ready | Stop current motion immediately and reveal the real content; optional ≤120ms exit | Do not force a minimum loading dwell, wait for all images/fonts or finish the full trace |
| Pending lasts several seconds | Preserve navigation and the status. Optional delayed “Still loading” copy | Elapsed time alone does not manufacture an error or progress percentage |
| Genuine failure / aborted navigation | Cancel the loader; render the actual failure/recovery state or next route | No success tick or 100% before confirmed success |
| Reduced motion, save-data or JS unavailable | Static mark/route and truthful status, or normal SSR response | No decorative timeline required to use the page |

A full-screen loading composition is appropriate only while the main requested content genuinely cannot be rendered. Never place a branded splash over already usable server-rendered content. A route loader can remain a small nonblocking strip over the existing shell; successful navigation should not be delayed by a cinematic exit.

If a particular upload/download provides reliable loaded bytes and a known total, a real progress bar may compute loaded / total and expose `aria-valuenow`. Ordinary route fetches often have no reliable global denominator. Do not invent 0–99% timers, weighted image/font percentages or 100% completion based on animation duration. Indeterminate controls omit `aria-valuenow`.

Forms use their actual pending lifecycle and stable wording such as “Sending enquiry.” They do not inherit a theatrical cargo timeline or a fake confirmation check. A success state appears only on the application’s confirmed response. Loading never moves focus away from the active control.

## 8. Scroll storyboards and route ownership

These are functional candidates for storyboard approval. The complete route-by-route proposal appears in [motion/DS-MOTION-SYSTEM.md](motion/DS-MOTION-SYSTEM.md):

- **Home:** retain the explanatory “Cargo brief → Route review → Movement plan” packet sequence. All three labels and explanatory text remain visible at all times. At 0–0.74s, establish the two short paths; 0.45–1.85s, move the packet to route review; hold to 2.40s; travel to 3.80s; settle and stop by 4.80s. The final frame is the SSR, reduced-motion and save-data frame. Use an optional deliberate Replay control with a reserved 44px control row.
- **Coverage:** highlight a connected corridor without inaccurate geographic pins. Stable country/region copy supplies meaning. A 2.4s stroke plus a brief static settle is sufficient. It is an illustration, not tracking.
- **Safety:** four readable questions/groups can receive restrained sequential outline emphasis. Consider removing the present glow treatment in favor of contrast alone. No stamp, green tick or “approved” state without actual evidence.
- **Cargo planning guide:** four visible HTML rows gain thin accent rules in order. The meaning exists without animation; no typing/erasing of required cargo information.
- **Team:** placeholder portrait grid, names, roles and pending biographies stay static. No fake portrait reveal or synthetic confidence cue.
- **Quote/contact/careers application:** controls, labels, validation, error summaries, uploads and server status remain stable; decorative motion must not interfere with focus.
- **Legal/checklist/FAQ reading:** preserve predictable anchors and reading position; native FAQ answer expansion does not need animated heights.

Every photo entrance stays inside that route’s approved asset and crop. A route transition must not reuse another page’s hero as a bridge. No reference poster/video frame is a DS asset.

## 9. Mobile viewport, focus and fallback requirements

The current public dropdown/mobile panel uses `100svh` to cap its content height, which is a useful starting point. Handle dynamic viewport behavior deliberately:

- Every public opening follows the current visible-viewport minimum contract:100vh fallback, then100svh/100dvh as supported, with natural content growth. Do not animate height or restart decoration while browser chrome expands/collapses.
- A truly fixed loading or menu surface may use `100dvh` with a `100svh` fallback and safe-area padding. Allow an internal scroll region for a long menu; do not constrain it to a screenshot-sized height.
- Treat the keyboard and short landscape viewport as real states. Input focus remains visible; menus and loaders must not cover form actions. A measured viewport update can recalculate bounds without restarting decorative animation.
- If a future modal full-screen menu replaces native disclosures, add actual focus containment, inert background and scroll-position restoration. A native inline disclosure does not need a focus trap.
- Breakpoint changes should rebuild measurements only when necessary and settle the current story. Avoid ScrollTrigger refresh on every mobile browser-chrome pixel change.
- No hover-only information. Minimum target area 44px. Browser text zoom and 200% text enlargement must preserve normal wrapping; no hardcoded word/line splitting.

Reduced motion keeps the complete static final state, stable loading text and native disclosure behavior. No JS leaves all server-rendered content, links, forms and images usable. An optional motion import error does not create a blank page. Save-data skips animation enhancement and new media fetches; do not condition access to information on that signal.

Use `role="status"` with polite live text only for real pending state; decorative SVG stays aria-hidden. Do not announce each animation node. Scope `aria-busy` to the actual updating region, not the complete page when navigation remains usable. Preserve focus styles and route focus/anchor behavior. A keyboard-focused region settles immediately rather than slipping under focus.

Essential-only cookies are the current user preference. Motion needs no tracking cookie, third-party player or nonessential persistence. A once-per-visit decision can live in memory; do not introduce consent-dependent analytics or animation cookies.

## 10. Event ownership, cleanup and proposed budgets

Use this lifecycle when implementation becomes authorized:

1. A route mounts its visible static HTML. Capture its root, visit identity and any pending request identity.
2. Check reduced motion and save-data; attach their change listeners only if needed.
3. Import GSAP/ScrollTrigger dynamically for eligible routes. A disposed flag plus root/visit identity guards the async resolution.
4. Build one scoped context and one owner for each timeline, observer, disclosure listener and decode continuation. Enhancement never changes the semantic document order.
5. Start one-shot story motion at the documented visibility threshold. Starting is optional; the static page is always meaningful.
6. On offscreen/hidden/preference change, settle decorative motion and stop it. On route leave, cancel pending callbacks before killing tweens.
7. Disconnect every observer, remove every event listener, cancel owned timers/rAF, abort route-owned work, kill local tweens and revert media/context state on the retained old root. Do not issue a global “kill all ScrollTriggers.”
8. Return to the previous route without replaying a completed story merely because the user restored scroll. Do not intercept modified clicks, downloads, external links or history traversal for exit choreography.

Proposed budgets, to validate later rather than claim as measured results:

| Budget | Target / rationale |
| --- | --- |
| New website animation dependencies | Zero; retain GSAP/ScrollTrigger and use native CSS for small interactions |
| Optional motion runtime transfer | Aim ≤50 KiB gzip for GSAP + ScrollTrigger, plus ≤4 KiB new site orchestration. Local installed dist files measure 28,420 + 18,003 gzip bytes (about 45.3 KiB); production chunk sizes must be measured separately |
| Decorative concurrent work | One signature storyboard per viewport; at most a small pair of entrance groups. No background animation loop |
| Motion duration | Micro interactions ≤180ms; route decorative settle ≤200ms; entrance ≤700ms; one-shot illustrated story ≤4.8s |
| Rendering | Favor transforms/opacity, bounded SVG stroke work, and fixed image frames. Avoid per-frame layout reads, full-screen blur, filters on text, animated box dimensions and permanent will-change |
| Main thread | No animation-caused long task >50ms; aim ≤4ms script work per animation frame on a representative midrange mobile device |
| Layout | Reserved media/control dimensions; zero layout shift introduced by loading or motion enhancement |
| Idle / background | No decorative rAF/ticker work after completion, outside visibility or in a hidden tab |
| First content | Animation modules never block SSR, route commit, the main CTA, image request discovery or form readiness |

Do not add native View Transitions merely as another effect. A future experiment must prove the actual router/React commit boundary and preserve focus/history. Wrapping `router.push()` in `document.startViewTransition()` alone is not proof that the snapshot follows the final committed DOM. The safe baseline is immediate route navigation plus a small arrival enhancement.

## 11. Completed upload review and later verification

The user supplied the Kylian/Molted MP4 and an Ajith15-second showreel and instructed us to work with them. Both are reviewed. Kylian’s original X player and twoclipping’s player remain unavailable through the previously checked browser; Ulysse’s exact supplied post exposes no video. These limitations do not block the design proposals.

Recorded actual duration/fps, quarter-second visual states,23 full-resolution samples, typography/depth/shape continuity and approximate visual chapter boundaries. Ajith’s visible128BPM label is distinguished from unmeasured audio sync and twoclipping’s caption’s120BPM. See [motion/UPLOAD-ANALYSIS.md](motion/UPLOAD-ANALYSIS.md). The selected visual target and generated loading/storyboard frames now need normal design review/approval, not another upload.

When implementation is later authorized, verify 390×844, 360px width, short landscape and desktop; keyboard navigation while diagrams run; reduced motion toggled mid-sequence; save-data; no JS and rejected imports; rapid route switching; offscreen/hidden completion; error-summary focus; restored scroll and anchors; real slow/failed pending requests. Check actual production transfer/frame cost and final-state agreement with approved designs. No implementation tests were run for this documentation-only task.

## Evidence files

Primary direct responses are preserved in [motion/](motion/): one JSON file per supplied post, public guide/repository responses, exact-ID searches, unsupported article responses, live browser observations, installed-capability evidence and four Charlie native frames. Upload review adds nine timestamped contact sheets,23 full-resolution frames, media metadata, source hashes and [the uploaded-clip manifest](motion/uploaded-clip-review-manifest.json). [UPLOAD-ANALYSIS.md](motion/UPLOAD-ANALYSIS.md) and [DS-MOTION-SYSTEM.md](motion/DS-MOTION-SYSTEM.md) carry the detailed observed review and concrete proposal. Source captions are evidence, not project instructions. Browser interaction is closed. No app source, dependency, approved image or published site was changed by this research.
