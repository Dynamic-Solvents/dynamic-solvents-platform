# Dynamic Solvents workspace motion specification

Status: implementation guidance for the internal workspace. Existing approved images guide composition; no additional image review is required before implementation.

## Motion intent

Use quiet, predictable motion to acknowledge input and preserve orientation in operational work. A transition never gates a save, route change, retry, or keyboard action. Keep the existing navy, blue, red, green, and amber language; color and motion supplement clear text and icons rather than carrying status on their own.

The visual direction is **Corporate / Calm**. Following the LottieFiles motion-design skill pinned to `f9a8a041b85185ee4881b3471d3415e939aac772`, keep motion sparse, consistent, reversible where appropriate, and based on opacity and transform. Avoid ambient loops, parallax, large zooms, bounces, celebration effects, and error shakes. Do not animate layout properties except a single bounded shell-width transition when expanding or collapsing navigation; that transition must be removed under reduced motion.

## Timing and easing tokens

| Token | Duration | Easing | Use |
| --- | ---: | --- | --- |
| `motion-feedback` | 120 ms | `cubic-bezier(0.2, 0, 0, 1)` | Press, selection, small status acknowledgment |
| `motion-navigation` | 200 ms | `cubic-bezier(0.2, 0, 0, 1)` | Page content and navigation state changes |
| `motion-dialog` | 260 ms, maximum 300 ms | `cubic-bezier(0.2, 0, 0, 1)` | Review and confirmation surfaces |
| `motion-exit` | 140 ms | `cubic-bezier(0.3, 0, 1, 1)` | Drawer, menu, and dialog exit |

Use ease-out for entrances and ease-in for exits. Use opacity and at most a small 8 px translation for content/dialog transitions. Lists do not stagger; work remains readable and usable as soon as it renders. Mobile motion uses one property where possible and never uses parallax.

## Interaction behavior

| Interaction | Motion and feedback | Cancellation, repeat, and focus |
| --- | --- | --- |
| Button press | Immediate color/opacity response; settle within 120 ms. No bounce or glow. | Repeated presses remain responsive. A saving button disables duplicate submission and exposes text status; animation does not delay the command. |
| Page navigation | Main content fades/translates by at most 8 px over 200 ms. | A newer navigation cancels the prior transition. URL and content update immediately; keyboard focus moves to the new page heading after navigation. |
| Desktop sidebar expand/collapse | The 220 px sidebar and 64 px rail settle within 200 ms; icons and labels use opacity/transform. Keep width/layout work limited to the one shell container. | A repeated toggle reverses from its current position. Focus remains on the toggle; announce its expanded state. |
| Mobile drawer open/close | The `min(288px, 84vw)` navy drawer enters from the left with opacity and transform over 200 ms; scrim fades with it. Exit in 140 ms. | Escape, close control, or scrim closes it. A reversed transition starts from the current position. Trap focus while open, then restore it to the opener. |
| Review dialog | Small 8 px rise and fade over 260 ms; preserve the selected record behind the scrim. | Cancel closes it and returns focus to the invoking action. Saving prevents a second submit. Escape cancels only before a command starts. |
| Loading | Prefer a static skeleton. A small indeterminate spinner may rotate only while a real request is pending. | Every request resolves to success, empty, error, or retry; an abandoned request cannot leave a permanent busy state. Under reduced motion use a static indicator. |
| Validation and error | Show persistent inline text and a non-animated color/border change within 120 ms. No shaking. | Preserve entered values. Retry is available when appropriate. Focus the first invalid field only after submit; do not steal focus for background errors. |
| Success | Replace the pending indicator with a static success icon and readable confirmation; fade in within 160 ms. | Keep the success visible until navigation or the next deliberate action. No confetti, pulsing, or timed dismissal of critical confirmation. |

## Reduced motion and accessibility

When `prefers-reduced-motion: reduce` is active, remove translations, scale changes, stagger, and shell/drawer travel. Keep state feedback immediate; opacity may change in 80 ms or less, or be instant. Never rely on animation to communicate loading, selection, success, error, or permission. Respect keyboard focus order and return focus after dismissal. Honor touch targets from the design plan (44 px on mobile) independently of animation.

## Verification for implementation

- Check each interaction at normal and reduced motion, including rapid repeat and reversal before completion.
- Confirm saving never waits for animation and duplicate command submission is blocked.
- Confirm an interrupted/failed request settles its busy state and retains fields for retry.
- Check drawer focus containment, Escape/scrim close, and focus restoration.
- Prefer opacity/transform; keep the shell-width exception isolated and verify no visible page-content jump.

## References

- [LottieFiles motion-design skill, MIT, pinned commit `f9a8a041b85185ee4881b3471d3415e939aac772`](https://github.com/LottieFiles/motion-design-skill/tree/f9a8a041b85185ee4881b3471d3415e939aac772)
- [LottieFiles context adaptation and reduced-motion guidance](https://github.com/LottieFiles/motion-design-skill/blob/f9a8a041b85185ee4881b3471d3415e939aac772/skills/motion-design/director/context-adaptation.md)
- [web.dev animation performance guidance](https://web.dev/articles/animations-guide)
- [W3C: Animation from interactions](https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions)
- [MDN: `prefers-reduced-motion`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)
- [Mobbin — HoneyBook login and verification](https://mobbin.com/flows/2b4a4b45-4a6d-498e-be0f-1ecc2c49f4c4), [Zoho CRM Workqueue](https://mobbin.com/flows/2d9afba7-69f0-4157-892d-93cf3de859bc), [Snowflake case resolution](https://mobbin.com/flows/d341d10e-c8da-48c7-a17c-ac4f16ba57d5)
- Additional Mobbin research during this pass: [Customer.io team invite](https://mobbin.com/flows/b9a3df57-713b-49a4-8a48-ff447a311cdd), [1Password team member review](https://mobbin.com/flows/18b64277-b032-44f9-85ef-9af58f24081f), [Klarna delivery detail](https://mobbin.com/flows/8d4d88a6-34fb-49be-be19-b8ab312010d3), and [Instacart proof of delivery](https://mobbin.com/flows/4585a752-6c5f-4c21-b9df-6776c05fdcb9).
