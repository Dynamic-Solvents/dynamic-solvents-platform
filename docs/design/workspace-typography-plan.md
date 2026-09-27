# Internal workspace typography plan

**Status:** Approved and applied. The internal workspace now uses this typography system; the public marketing site and approved login design remain unchanged.

## Decision

Use **Inter Tight** as the single typeface throughout the internal workspace: staff operations, client views, and driver/subcontractor views. Use regular, medium, semibold, and bold weights (400, 500, 600, 700). Do not introduce a separate display face.

This gives the workspace a compact, contemporary sans-serif voice suited to job references, operational tables, forms, and mobile layouts. It also keeps the product consistent across roles and uses the existing `@fontsource/inter-tight` dependency, so implementation needs no font purchase, external font request, or new package. The current app already loads Inter Tight globally for the public site; the operations shell and enquiries view still specify Arial, so the workspace currently lacks one consistent type system.

Deel’s official 2025 brand article names Bagoss as its new brand typeface. That does not establish that the specific Mobbin product screen uses Bagoss, and this repository contains no Bagoss font files. The plan therefore follows the reference’s product-interface treatment—clear, restrained hierarchy and compact data labels—without claiming or copying an unverified typeface. Deel’s description of Bagoss is in [its brand refresh article](https://www.deel.com/blog/weve-got-a-new-look/).

## Reference interpretation

The primary reference is the [Deel Mobbin screen supplied for this review](https://mobbin.com/screens/fab1b381-6ddf-4d29-991e-6ebc750c06a1). Mobbin’s shared screen URL is not readable by the web page fetcher, so the exact image’s font family and measured values cannot be verified from source metadata. I also inspected these [Deel People table](https://mobbin.com/screens/fd27308a-ce23-4a2c-ab74-2593ec0da8fd), [dark People table](https://mobbin.com/screens/fd251a0e-8b5f-4889-9446-040dd33f374e), and [Deel workspace overview](https://mobbin.com/screens/fb197e1a-8fc1-4c06-8ef3-8d143084834b) examples on Mobbin. They support a practical pattern for this workspace: one obvious page title, restrained section labels, compact but legible primary data, lighter supporting metadata, and selective emphasis rather than bold text everywhere.

The reference informs hierarchy and density; Dynamic Solvents keeps its approved colours, terminology, navigation, and screen compositions.

## Type scale

Sizes use CSS pixels. Tracking is expressed in `em`.

| Role | Desktop | Mobile | Weight | Tracking | Use |
|---|---:|---:|---:|---:|---|
| Page title | 26 / 32 px | 24 / 30 px | 600 | −0.02em | One per view; black primary text |
| Section heading | 18 / 24 px | 18 / 24 px | 600 | −0.01em | Major regions, cards, review sections |
| Record or card title | 15 / 21 px | 15 / 21 px | 600 | 0 | Job, stop, request, or person name |
| Body text | 14 / 21 px | 15 / 22 px | 400 | 0 | Explanations, detail values, notes |
| Dense row value | 14 / 20 px | 14 / 20 px | 400 | 0 | Queue and table content |
| Field label / navigation | 13 / 18 px | 13 / 18 px | 500 | 0 | Labels, tabs, navigation items |
| Button text | 14 / 20 px | 14 / 20 px | 600 | 0 | Primary and secondary actions |
| Metadata / helper | 12 / 17 px | 12 / 17 px | 400 | 0 | Timestamps, supporting descriptions |
| Table column label | 12 / 16 px | 12 / 16 px | 600 | +0.01em | Sentence case; subdued, not shouty |
| Status badge | 12 / 16 px | 12 / 16 px | 500 | 0 | Short status text; colour is not the only cue |
| Operational count | 22 / 28 px | 20 / 26 px | 600 | −0.01em | Queue totals and compact summary figures |

For mobile form controls, use a 16 px value size to avoid tiny input text. Keep 12 px as the minimum for secondary text; do not shrink important values to fit a row. Wrap, reflow, or move secondary metadata before truncating a job, person, or location name.

## Typesetting rules

- Use normal OpenType kerning and standard ligatures. Do not apply manual pair kerning or arbitrary per-component letter spacing.
- Use the title tracking above only for the largest two heading levels. Body, values, controls, navigation, and buttons use zero tracking. Avoid all-caps labels; if an existing overline is essential, cap its tracking at `0.06em` and keep it short.
- Use line-height from the scale for compact interface text. Longer notes and explanatory paragraphs may use 1.5 line-height; keep labels and table rows within their specified line boxes.
- Use lining, tabular numerals for job references, quantities, currency, counts, and timestamps so columns remain easy to scan. Keep this setting limited to numeric data.
- Keep primary writing black/dark as already approved. Preserve the approved blue for links and actions, red for destructive/sign-out actions, and existing semantic status colours. Typography must not substitute for required role-based visibility.
- Use weight to establish hierarchy before adding more sizes or colour. A screen should have a clear title, section labels, and readable data without making every card or value semibold.

## Scope and implementation gate

Apply the system only to the internal workspace, including role-specific pages and navigation. Keep the public marketing site’s Archivo treatment and the separately approved login design out of scope. After this plan is approved, apply these tokens to the already-locked workspace reference screens; treat the approved desktop and mobile images as the visual source of truth and adjust line wrapping and spacing to match them. Do not change the locked screen layouts or permissions as part of typography work.

## Acceptance checks after approval

1. All internal workspace views use Inter Tight with the specified weights; no workspace component silently falls back to Arial or Archivo during normal rendering.
2. Desktop and mobile renders match their corresponding approved references in hierarchy, wrapping, and alignment, with no clipped headings, names, values, or controls.
3. Queue rows, details, notes, forms, statuses, and review/confirmation dialogs remain legible at the intended density and at 200% zoom; keyboard focus and existing contrast remain clear.
4. Numeric columns align consistently, and long names, references, and locations remain identifiable on narrow screens.
5. Font assets load locally from the existing dependency; the workspace has no new paid font, third-party font call, or added runtime dependency.
