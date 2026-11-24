# Dynamic Solvents brand book

**Status:** slice 1 (foundation), built under D-011 and D-017, re-skinned to **Studio** (D-018 to D-027) on 2026-11-24. Reviewed by Codex in the slice 1 PR.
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
| In the workspace sidebar | Studio uses a navy `DS` monogram tile (`navy` token) beside the name in text, not the logo image. The logo image on the grey frame is not checked yet | **Pending** (slice 2 catalogue) |
| Accessible name | `alt="Dynamic Solvents"`; a logo link is named "Dynamic Solvents home" | `PublicHeader.tsx`, `PublicFooter.tsx` |

Don't recolour, stretch, outline, add a shadow to, or rebuild the logo in CSS. The repo has no vector master; if one exists outside the repo it is **UNVERIFIED**.

The logo's sky blue is part of a logotype, so text-contrast rules don't apply to it. Sky is not a workspace token in Studio.

## 1.3 Colour

There are two groups of colours. They share a brand but not every value (D-003, D-011).

```
 SITE (--ps-*, public site)                 WORKSPACE (--ds-*, .ds-workspace) · Studio
 ┌──────────────────────────┐               ┌───────────────────────────────┐
 │ navy    #143650  ◀───────┼── shared ────▶│ navy     #143650  logo tile only
 │ action  #2870A3  ◀───────┼── shared ────▶│ action   #2870A3  the one accent
 │ ivory   #F6F5F0  ◀───────┼── shared ────▶│ ivory    #F6F5F0  (not used yet)
 │ ink, rule, sky, body,    │               │ frame, surface, line, ink,
 │ muted, gutter            │               │ body, muted, primary, …
 └──────────────────────────┘               └───────────────────────────────┘
   frozen at 29f7931                          Studio (D-018 to D-027)
```

**Site group.** These values are copied byte for byte from the `.public-site{…}` rule in `app/public-site.css` at `29f7931`. That file has no `:root` block; the tokens open the `.public-site` rule on line 1. `site-baseline.json` freezes all 21 `--ps-*` declarations, and the site-equality check fails if any of them changes. Studio does not touch the public site.

**Workspace roles (Studio).** Light mode only (D-026). Components read roles, never raw values. A dark theme would therefore be a new set of values for this group, with no component changes.

| Role | Value | Use |
|---|---|---|
| frame | `#F4F4F5` | The grey page behind panels, and the sidebar |
| surface | `#FFFFFF` | Panels, tables, fields, cards, canvas nodes |
| line | `#E4E4E7` | 1 px hairlines. Decorative, never a control's only boundary |
| canvas-dot | `#D4D4D8` | Dot grid on the read-only journey canvas (`.ds-canvas`) |
| ink | `#18181B` | Headings, record names, primary values |
| body | `#3F3F46` | Running text, table values |
| muted | `#6B6B73` | Metadata, helper text |
| primary / hover / active | `#18181B` / `#27272A` / `#3F3F46` | Primary button (D-019). One per view |
| action | `#2870A3` | The one accent: links, focus ring, selection indicator, Ready |
| action-hover / action-active | `#1E5B86` / `#174C70` | Link hover and pressed. Both values already exist on the public site |
| navy | `#143650` | Brand monogram tile only. Never UI chrome |
| inverse | `#FFFFFF` | Text on primary and navy fills |
| control-line | `#85858E` | Field and secondary-button boundary (WCAG 1.4.11) |
| wash / selected | `#F4F4F5` / `#EEF4FB` | Hover tint / selected tint |
| nav-text / nav-hover / nav-active | `#52525B` / `#E9E9EC` / `#FFFFFF` | Light sidebar: links, hover, and the current item (a white pill with a line border) |
| disabled-bg / disabled-fg | `#F4F4F5` / muted | Disabled controls |

**Status pills.** A pill always shows its label, so colour is never the only signal. `workspace.statusMap` in `tokens.json` says which colour pair each status uses, for jobs, movements, stops, enquiries, documents and alerts. The label text always comes from the app.

| Pair | Foreground | Background | Ratio | Job statuses |
|---|---|---|---|---|
| neutral | `#52525B` | `#F4F4F5` | 7.03:1 | Draft |
| accepted | `#444441` | `#F1EFE8` | 8.49:1 | Accepted |
| warn | `#7A4F00` | `#FEF6E7` | 6.64:1 | Planned |
| info | `#1F5F8B` | `#EEF4FB` | 6.18:1 | Ready |
| progress | `#3C3489` | `#EEEDFE` | 8.89:1 | Dispatched, Partially completed |
| ok | `#27500A` | `#EAF3DE` | 8.21:1 | Completed, Closed |
| err | `#791F1F` | `#FCEBEB` | 8.98:1 | Cancelled |

**Type tiles** (D-021). A type tile is a small icon tile that always sits beside its text label. Its colour means service or stop type, never status. Every pair is checked to reach 4.5:1.

| Tile | Foreground / background | Ratio |
|---|---|---|
| Service: containerised | `#185FA5` / `#E6F1FB` | 5.70 |
| Service: bulk | `#854F0B` / `#FAEEDA` | 5.87 |
| Service: reefer | `#0F6E56` / `#E1F5EE` | 5.46 |
| Service: general road | `#5F5E5A` / `#F1EFE8` | 5.64 |
| Stop: pickup | `#0F6E56` / `#E1F5EE` | 5.46 |
| Stop: delivery, customer | `#993C1D` / `#FAECE7` | 6.03 |
| Stop: terminal, depot | `#534AB7` / `#EEEDFE` | 6.00 |
| Stop: border, other | `#5F5E5A` / `#F1EFE8` | 5.64 |

**Approved pairs.** Text needs a contrast ratio of 4.5:1. Focus rings, control boundaries and indicators need 3:1. `npm run check:tokens:contrast` computes all 63 pairs and prints each ratio: the declared list, every status and tile pair, and every state's foreground on its background.

| Pair | Ratio | Kind |
|---|---|---|
| ink on surface / frame | 17.72 / 16.12 | text |
| body on surface / frame | 10.44 / 9.50 | text |
| muted on surface / frame | 5.28 / 4.81 | text |
| action on surface / frame | 5.33 / 4.85 | text |
| inverse on primary | 17.72 | text |
| nav-text on frame | 7.03 | text |
| control-line on surface / frame | 3.66 / 3.33 | ui |
| focus ring on surface / frame / nav-hover | 5.33 / 4.85 / 4.40 | ui |

## 1.4 Type

**Inter Tight** variable is the workspace face: `@fontsource-variable/inter-tight` 5.3.0, declared once as `"Inter Tight"` in `app/body-font.css` (weights 400–700). No new font request or package. The public site keeps Archivo for headings (D-003).

## 1.5 Radius

| Token | Size | Used for |
|---|---|---|
| `sm` | 6px | Pills inside rows, small tags |
| `md` | 8px | Buttons, fields |
| `node` | 10px | Journey nodes, tiles |
| `lg` | 12px | Panels |
| `xl` | 16px | The outer frame on wide screens |
| `pill` | 999px | Status pills, count pills |

---

# Part 2 — UI language

## 2.1 Studio: grey frame, white panels, light sidebar (D-018 to D-020)

```
┌──────────────────┬──────────────────────────────────────────────┐
│ FRAME #F4F4F5    │ FRAME                                        │
│ [DS] Dynamic …   │  ┌─────────────────────────────────────────┐ │
│ Workspace        │  │ SURFACE  Jobs           [Refresh][■ New]│ │ ■ = primary #18181B
│ ┌──────────────┐ │  │ (Open work) All jobs        [search…]   │ │
│ │ Work      24 │◀┼─ white pill, line border = current item    │ │
│ └──────────────┘ │  │─────────────────────────────────────────│ │ ← 1 px line
│   Enquiries   5  │  │ [❄] DS-24118 Harbour  (● Ready)  …      │ │ [❄] = service tile
│   Sources        │  │─────────────────────────────────────────│ │
│   Fleet          │  │ [▣] DS-24112 Cape Agri (● Planned) …    │ │
│   Alerts         │  └─────────────────────────────────────────┘ │
└──────────────────┴──────────────────────────────────────────────┘
  one accent: action blue (links, focus, Ready)    one primary per view
```

- **Grey frame, white panels.** The page and the sidebar sit on `frame`. Content sits in rounded `surface` panels (`radius-lg`) with a `line` border.
- **Hairlines, not shadows.** Rows are split by a 1 px `line`, with no zebra striping. `shadow-raised` is used only to lift the selected journey node. `shadow-overlay` is for dialogs, menus and popovers.
- **One primary, one accent.** A near-black primary button marks the main action. `action` blue marks links, focus, selection and the Ready status. Navy appears only in the `DS` monogram tile.
- **Colour means something.** Status pills show state, and type tiles show service and stop type. Both always carry text.
- **Light sidebar** (D-020). It is 220 px wide and collapses to a 64 px rail, keeping the user's saved preference and the hover preview. The mobile drawer is unchanged.
- **Read-only journey** on job detail (D-023). The job, its movement and its stops appear as nodes on a `.ds-canvas` dot grid, with an inspector panel (`size-inspector`, 320 px). Nodes are links, or buttons that select. Nothing can be dragged or edited.

## 2.2 Spacing and sizes

A 4 px scale: `space-1` 4 px through `space-16` 64 px. Queue values from PLAN §4: cell padding 16 px (`space-4`), mobile vertical padding 12 px (`space-3`), section gap 24 px (`space-6`), `size-row-min` 56 px, `size-touch` 44 × 44 px, `size-content-max` 1200 px, `size-sidebar` 220 px, `size-rail` 64 px, `size-inspector` 320 px, `size-canvas-dot-gap` 16 px. The mobile switch is at ≤ 760 px CSS width.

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

| Where | Ring | Ratios |
|---|---|---|
| Light (surface, frame) | 2 px `action` outline, 2 px outside the element | 5.33:1 on white, 4.85:1 on frame |
| Sidebar items (`[data-ds-tone="nav"]`) | The same 2 px `action` ring, inset 2 px (`outline-offset: -4px`), because the items sit flush | 4.85:1 on frame, 4.40:1 on nav-hover, 5.33:1 on nav-active |

`tokens.css` applies the rings to `a, button, input, select, textarea, summary, [tabindex]` with `:focus-visible` inside `.ds-workspace`.

The ratios are calculated and checked. **Whether the rings are visible on screen is still pending.** That can only be checked once the slice 2 catalogue screenshots and assertions exist.

## 2.5 States

Each interactive role documents all eight states. "n/a" always gives a reason, and the contrast check fails if a state is missing. The values are in `tokens.json` → `workspace.state` and are generated as `--ds-state-<role>-<state>-<prop>`.

| Role | Rest | Hover | Active | Selected | Focus | Disabled | Invalid | Pending |
|---|---|---|---|---|---|---|---|---|
| button-primary | primary fill, white | primary-hover | primary-active | n/a | light ring | disabled fill, muted text | n/a | as rest, label "…ing", `aria-busy` |
| button-secondary | white, control-line border | wash, ink border | nav-hover tint | n/a (toggles use `aria-expanded`) | light ring | disabled fill | n/a | as rest, label changes |
| field | white, control-line border | body border | n/a (= focus) | action indicator (checked) | light ring | disabled fill | err border + text message, `aria-invalid` | n/a (the submit shows it) |
| tab (segmented view) | muted text | wash, ink | nav-hover tint | filled grey segment, ink, `aria-current` | light ring | n/a | n/a | n/a |
| nav-item | nav-text on frame | ink on nav-hover | ink on white | white pill, line border, `aria-current` | inset action ring | n/a (not rendered) | n/a | n/a |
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
