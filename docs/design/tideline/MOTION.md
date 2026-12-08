# Tideline motion

This builds on `DIRECTION.md` (motion row) and D-032. The owner asked for content to drift in smoothly as you reach it: on the public site, from the left, from the right and upward; in the portal, quietly.

## Scroll reveal

Add `data-reveal` to any element. `RevealRoot` (`app/ds/RevealRoot.tsx`), which is mounted once in `app/layout.tsx`, reveals each element once, the first time it scrolls into view.

| Variant | Use | Movement |
|---|---|---|
| `up` | Section headings, text blocks, final call to action | Rises 28 px and fades in |
| `left` / `right` | Alternating cards and photo-and-text pairs: left column `left`, right column `right` | Drifts 48 px sideways and fades in |
| `zoom` | Photos and photo bands | Scales from .94 to 1 and fades in over 1.4 s |
| `quiet` | Portal rows and panels only | Fades in over 400 ms, with a 70 ms stagger |

- **Timing:** 1100 ms with `--ds-reveal-ease` (`cubic-bezier(.22,1,.36,1)`), a slow glide with a soft landing. Each reveal waits `--ds-reveal-delay` (120 ms) first, and starts once the element is 12% clear of the bottom edge. The owner asked for slower, smoother motion with small pauses (Dec 2026).
- **Stagger:** set `--reveal-i: 0,1,2…` inline. Each step adds `--ds-stagger` (180 ms), or `--ds-row-stagger` (70 ms) for `quiet`.
- **Only opacity and transform change**, so nothing reflows and scrolling stays stable.
- **Without JavaScript nothing is hidden.** The hidden starting state applies only under `html.reveal-ready`, which the script adds.
- **Under reduced motion nothing is hidden or animated.** `RevealRoot` exits early, and the CSS forces the final state.
- **Elements already on screen at load show immediately,** so the first view never flashes.

### Rules
- Use at most one reveal per element, and do not put reveals inside other reveals. Reveal a card *or* its contents, not both.
- Do not reveal navigation, form fields, error messages or anything a keyboard user tabs to before it is visible.
- On a page, alternate `left` and `right` down a column of cards. Reveal photos with `zoom`.
- In the portal, use `quiet` only.

## Confirm popover

`ConfirmPopover` (`app/ds/ConfirmPopover.tsx`) is a small confirm panel attached to its trigger button.
- **Growth.** It grows out of the trigger's corner: `transform-origin` matches the placement, scale .92 to 1 with a fade, 200 ms.
- **Focus.** Focus moves to the confirm button. Escape, Cancel or a click outside closes it, and focus returns to the trigger.
- **Reduced motion.** It appears instantly.

Used for: workspace **Sign out** (confirm, then go to `/`).

## Existing classes (unchanged)
`ds-motion-rise`, `-wipe`, `-lift` and `-zoom`, and the public `td-*` map in `app/motion-effects.tsx`, are one-time entrances when a page loads. Scroll reveals use `data-reveal`.

## Hero sequence (Mix design, owner-approved)

Every public hero plays one unhurried sequence on load, then stays still:

| Step | Element | Motion | Starts | Length |
|---|---|---|---|---|
| 0 | Photo | settles from 108% to 100% | 0 ms | 2400 ms |
| 1 | Eyebrow | rises 32 px and fades in | 200 ms | 1200 ms |
| 2 | Headline | rises | 420 ms | 1200 ms |
| 3 | Blue bar | wipes left to right | 700 ms | 1400 ms |
| 4 | Intro | rises | 640 ms | 1200 ms |
| 5 | Button | rises | 860 ms | 1200 ms |

Classes: `.mx-seq` with `--s` for the order and `.mx-bar` for the wipe. With reduced motion everything shows at once.
The hero has no breadcrumb. The header marks the current section with `aria-current="page"`: a solid underline on desktop and a navy row in the phone menu. FAQs and Company profile count as Resources.
