# Dynamic Solvents brand book

**Status:** slice 1 (foundation), built under D-011 and D-017. Reviewed by Codex in the slice 1 PR.
**Source of truth:** [`tokens.json`](tokens.json). This book explains the tokens; it never overrides them. If they disagree, `tokens.json` wins and this book is wrong.
**Generated output:** `app/ds/tokens.css` (workspace, scoped to `.ds-workspace`) and the opening `--ps-*` block of `app/public-site.css` (public site).

| You want to… | Do this |
|---|---|
| Change a token | Edit `tokens.json`, run `npm run tokens:build`, commit both the JSON and the generated CSS |
| Check everything | `npm run check:tokens` (freshness, site equality, contrast, no hex). CI runs it after lint |
| Use a colour in workspace CSS | `var(--ds-color-…)` or `var(--ds-state-…)`. Raw hex, `rgb()` or `hsl()` in `app/ds` fails the no-hex check |

---

# Part 1 — Brand

## 1.1 Name

- **Dynamic Solvents** in all product and marketing copy.
- **Dynamic Solvents (Pty) Ltd** only where the legal entity matters: footer, legal pages, documents.
- "DS" is the monogram inside the logo, not a name. Don't write it in UI copy.

## 1.2 Logo

| Item | Rule | Source |
|---|---|---|
| Files | `public/dynamic-solvents-logo.webp` (used in pages) and `.png` (loader and icon), both 424 × 299 | Repository |
| Form | Sky-blue serif **DS** monogram, crossed by a grey band carrying the spaced wordmark DYNAMIC SOLVENTS | The image file |
| Rendered size | 84 px wide in the header; 64 px wide in the over-hero and mobile header | `.ps-brand` in `app/public-site.css` |
| Minimum width | 64 px, the smallest size already in use. Below that the wordmark is not readable | Proposed |
| Clear space | Keep a quarter of the logo's rendered height empty on every side (about 15 px at 84 px wide). No text, edge or image inside it | Proposed. No earlier brand guide exists in the repo |
| Backgrounds | White and ivory, as used today | Verified in current pages |
| On navy | Not checked yet. Check it in the slice 2 catalogue before using it in the sidebar | **Pending** |
| Accessible name | `alt="Dynamic Solvents"`; a logo link is named "Dynamic Solvents home" | `PublicHeader.tsx`, `PublicFooter.tsx` |

Don't recolour, stretch, outline, add a shadow to, or rebuild the logo in CSS. The repo has no vector master; if one exists outside the repo it is **UNVERIFIED**.

The logo's sky blue is part of a logotype, so text-contrast rules don't apply to it. Everywhere else, sky is limited to dark surfaces (§1.3).

## 1.3 Colour

There are two groups. They share a brand but not every value (D-003, D-011).

```
 SITE (--ps-*, public site)                 WORKSPACE (--ds-*, .ds-workspace)
 ┌──────────────────────────┐               ┌──────────────────────────┐
 │ navy    #143650          │               │ ink        #143650  ◀── shared
 │ ink     #143650  ◀───────┼── shared ────▶│ action     #2870A3  ◀── shared
 │ action  #2870A3  ◀───────┼── shared ────▶│ ivory      #F6F5F0  ◀── shared
 │ ivory   #F6F5F0  ◀───────┼── shared ────▶│ line       #E3E8ED  ≠ site rule #DCE3E8
 │ rule    #DCE3E8          │               │ canvas, surface, body, muted,
 │ sky, body, muted, gutter │               │ nav-bg, nav-text, nav-active, …
 └──────────────────────────┘               └──────────────────────────┘
   frozen at 29f7931                          free to evolve under review
```

**Site group** is copied byte for byte from the `.public-site{…}` rule in `app/public-site.css` at `29f7931`. That file has no `:root` block: the tokens open the `.public-site` rule on line 1. `site-baseline.json` freezes all 21 `--ps-*` declarations, and the site-equality check fails if any of them changes. A deliberate public-site change needs its own decision.

**Workspace roles** (PLAN §3, plus the supporting roles the states need):

| Role | Value | Use |
|---|---|---|
| ink | `#143650` | Headings, primary values, record names |
| action | `#2870A3` | The one accent: primary buttons, links, light focus ring |
| sky | `#54ACFF` | Dark surfaces only: the selected-nav indicator. Never focus, never text on light |
| canvas | `#F7F9FB` | Page background behind the Ledger |
| surface | `#FFFFFF` | Ledger content area, tables, fields |
| line | `#E3E8ED` | 1 px hairlines. Decorative, never a control's only boundary |
| body | `#405667` | Running text, table values |
| muted | `#596A78` | Metadata, helper text |
| nav-bg | `#122233` | Sidebar |
| nav-text | `#B9C7D4` | Sidebar links at rest |
| nav-active | `#1E4A72` | Current and pressed sidebar item |
| inverse | `#FFFFFF` | Text and focus ring on navy and action fills |
| action-hover / action-active | `#1E5B86` / `#174C70` | Primary hover and pressed. Both values already exist on the public site |
| control-line | `#7A8996` | Field and secondary-button boundary, 3.59:1 on surface (WCAG 1.4.11) |
| wash / selected | `#F2F5F8` / `#EDF6FD` | Light hover tint / light selected or pressed tint |
| nav-hover | `#1A3550` | Sidebar hover |
| disabled-bg / disabled-fg | `#EDF0F2` / muted | Disabled controls |

**Status pairs** for text badges. A badge always shows its label, so colour is never the only signal. The values are the existing completed, planned and cancelled badge colours, kept so the reskin doesn't change what staff already recognise.

| Status | Foreground | Background | Ratio |
|---|---|---|---|
| ok | `#155A3A` | `#E5F5ED` | 7.28:1 |
| warn | `#694707` | `#FFF3CE` | 7.57:1 |
| err | `#812F28` | `#FFF0EE` | 7.99:1 |
| neutral | body `#405667` | wash `#F2F5F8` | 6.99:1 |

**Approved pairs.** Text needs 4.5:1; focus rings, control boundaries and indicators need 3:1. `npm run check:tokens:contrast` computes all 50 declared pairs (the list below, every status pair, and every state's foreground on its background) and prints each ratio.

| Pair | Ratio | Kind |
|---|---|---|
| ink on surface / canvas | 12.55 / 11.89 | text |
| body on surface / canvas | 7.65 / 7.25 | text |
| muted on surface / canvas | 5.59 / 5.30 | text |
| action on surface / canvas | 5.33 / 5.05 | text |
| inverse on action | 5.33 | text |
| nav-text on nav-bg | 9.35 | text |
| err text on surface | 8.86 | text |
| control-line on surface / canvas | 3.59 / 3.40 | ui |
| sky indicator on nav-active | 3.83 | ui |

## 1.4 Type

**Inter Tight** variable is the workspace face: `@fontsource-variable/inter-tight` 5.3.0, declared once as `"Inter Tight"` in `app/body-font.css` (weights 400–700). No new font request or package. The public site keeps Archivo for headings (D-003).

## 1.5 Radius

`sm 4px` (badges), `md 6px` (controls; the same radius as the site's buttons, which is part of the shared brand), `lg 8px` (panels), `pill 999px`.

---

# Part 2 — UI language

## 2.1 Ledger with a navy sidebar (D-004)

```
┌────────────┬───────────────────────────────────────────────┐
│ NAV-BG     │ CANVAS                                        │
│ #122233    │  ┌─────────────────────────────────────────┐  │
│            │  │ SURFACE  Jobs              [Refresh][New]│  │
│ ▌Jobs      │  │─────────────────────────────────────────│  │ ← 1 px line
│  (active)  │  │ JOB-0142  Acme   ● Planned  Unassigned  │  │
│  Enquiries │  │─────────────────────────────────────────│  │
│  …         │  │ JOB-0141  Bolt   ● Ready    T. Mokoena  │  │
│            │  └─────────────────────────────────────────┘  │
└────────────┴───────────────────────────────────────────────┘
  ▌ = sky indicator, the only sky on screen     one accent: action blue
```

- **White Ledger, cool canvas.** Content sits on `surface`, the page on `canvas`.
- **Hairlines, not cards.** Rows and sections are split by 1 px `line`. No zebra striping. Shadows are only for things that float (drawer, menus): `shadow-overlay`.
- **One accent.** `action` blue marks what you can do. Status colours mark state, always with text.
- **Navy sidebar** for brand presence. White text on `nav-active` marks where you are.

## 2.2 Spacing and sizes

A 4 px scale: `space-1` 4 px through `space-16` 64 px. Queue values from PLAN §4: cell padding 16 px (`space-4`), mobile vertical padding 12 px (`space-3`), section gap 24 px (`space-6`), `size-row-min` 56 px, `size-touch` 44 × 44 px, `size-content-max` 1200 px. The mobile switch is at ≤ 760 px CSS width.

## 2.3 Type scale

From the approved [workspace typography plan](../../../docs/design/workspace-typography-plan.md). Tokens are `--ds-type-<role>-size|line|weight|tracking`. Mobile values apply at ≤ 760 px.

| Role | Desktop | Mobile | Weight | Tracking |
|---|---|---|---|---|
| title | 26 / 32 | 24 / 30 | 600 | −0.02em |
| section | 18 / 24 | — | 600 | −0.01em |
| record | 15 / 21 | — | 600 | 0 |
| body | 14 / 21 | 15 / 22 | 400 | 0 |
| dense (rows) | 14 / 20 | — | 400 | 0 |
| label / nav | 13 / 18 | — | 500 | 0 |
| button | 14 / 20 | — | 600 | 0 |
| meta | 12 / 17 | — | 400 | 0 |
| column | 12 / 16 | — | 600 | +0.01em |
| badge | 12 / 16 | — | 500 | 0 |
| count | 22 / 28 | 20 / 26 | 600 | −0.01em |
| input value | 14 / 20 | 16 / 24 | 400 | 0 |

**Tabular numerals** for job references, money, quantities and times: `font-variant-numeric: lining-nums tabular-nums` (`--ds-font-numeric`). Inside `.ds-workspace` it applies automatically to `<time>`, `<data>` and `.ds-num`. Use it only on numeric data.

## 2.4 Focus

Focus must always be visible and never rely on colour alone. It is an outline, never only a background change.

| Surface | Ring | Ratios |
|---|---|---|
| Light (surface, canvas) | 2 px `action` outline, 2 px outside the element | 5.33:1 on white, 5.05:1 on canvas |
| Navy (`[data-ds-tone="nav"]`) | 2 px white ring, inset 2 px (`outline-offset: -4px`) | 16.12:1 on nav-bg, 9.22:1 on nav-active |

Never use sky as a focus ring: it is only 3.83:1 on nav-active, and it is not allowed on light surfaces. `tokens.css` applies both rings to `a, button, input, select, textarea, summary, [tabindex]` with `:focus-visible` inside `.ds-workspace`.

The ratios are calculated and checked. **Whether the rings are visible on screen is pending** until the slice 2 catalogue screenshots and assertions exist.

## 2.5 States

Each interactive role documents all eight states. "n/a" always gives a reason, and the contrast check fails if a state is missing. Values are in `tokens.json` → `workspace.state`; generated as `--ds-state-<role>-<state>-<prop>`.

| Role | Rest | Hover | Active | Selected | Focus | Disabled | Invalid | Pending |
|---|---|---|---|---|---|---|---|---|
| button-primary | action fill, white | action-hover | action-active | n/a | light ring | disabled fill, muted text | n/a | as rest, label "…ing", `aria-busy` |
| button-secondary | white, control-line border | wash, action border | selected tint | n/a (toggles use `aria-expanded`) | light ring | disabled fill | n/a | as rest, label changes |
| field | white, control-line border | body border | n/a (= focus) | action indicator (checked) | light ring | disabled fill | err border + text message, `aria-invalid` | n/a (the submit shows it) |
| tab | body text | wash, ink | selected tint | ink, 2 px action underline, `aria-current` | light ring | n/a | n/a | n/a |
| nav-item | nav-text on nav-bg | white on nav-hover | white on nav-active | white on nav-active, sky bar, `aria-current` | navy ring | n/a (not rendered) | n/a | n/a |
| link | action | action-hover, underline | action-active | n/a | light ring | muted, `aria-disabled` (pagination ends only) | n/a | n/a |
| row | body on white, line hairline | n/a (rows aren't clickable) | n/a | n/a | n/a (links are focusable) | n/a | n/a | as rest, region `aria-busy` (R1) |

## 2.6 Voice: say only what is verified

The interface states what the system knows, and says plainly when it doesn't know.

| Do | Don't |
|---|---|
| "Unassigned" when no owner ID is set; "Owner unavailable" when the ID matches no member | Guess an owner, or show a blank |
| An em dash with hidden "Not recorded" for a missing field | Infer progress or readiness from other fields |
| Show `nextJobAction(job)` verbatim and in full | Rewrite, shorten or clamp it |
| "Creating…" while a save is pending; the existing unconfirmed-save copy when the result is unknown | Say "Saved" before the server confirms it |
| Keep the user's entries after a failed save | Clear the form on failure |
| Use status labels from `STATUS_LABELS`, with the raw status (underscores → spaces) as fallback | Invent a status |

Write short, plain sentences. Name the thing and the next step. No exclamation marks, and no marketing tone inside the workspace.

## 2.7 Components

Each component keeps one authoritative `README.md` beside its code (D-012), linked from here. The ten components arrive in slice 2. **Pending.**
