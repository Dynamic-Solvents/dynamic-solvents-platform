# Claude 06: slice 1 re-skinned to Studio

**Date:** 2026-11-24
**Branch:** `ds/slice-1-foundation` (PR #30), on top of `0bacaa5`
**Decisions:** D-018 to D-027 ([Claude 05](05-studio-direction.md))
**Scope:** planning files, the token source, the generator and tests only. No route uses `.ds-workspace` yet, so no screen changes.

## What changed

- **`planning/design/brand/tokens.json`** (version 2.0.0). The workspace group now uses the Studio values:
  - grey frame, white surface, hairline borders
  - near-black primary button, Dynamic Solvents blue as the only accent, navy for the logo tile only
  - light sidebar roles
  - seven status pairs, with a `statusMap` from every job, movement, stop, enquiry, document and alert status to a pair
  - a new `tile` group for service and stop types
  - Studio radius, sizes, shadows and the canvas dot colour

  The site group is unchanged. All eight states are documented for every role.

  The file is now written with standard two-space JSON formatting, so the diff is larger than the change in values.
- **`scripts/design-tokens-lib.mjs`**:
  - emits `--ds-tile-<group>-<name>-fg/bg`
  - adds every tile pair to the contrast check
  - adds the `.ds-canvas` dot-grid rule
  - updates the focus comment and the generated-file header
- **`app/ds/tokens.css`** is regenerated.
- **`tests/design-tokens.test.mjs`**:
  - Replaced: the Ledger navy reference figures, which are now the Studio frame figures.
  - Added: tests that tiles are emitted and contrast-checked, and that every domain status (including all nine job statuses) maps to a defined pair.
- **`planning/design/brand/README.md`**: the brand book is rewritten for Studio (sections 1.2, 1.3, 1.5, 2.1, 2.2, 2.4 and 2.5). Sections 1.1, 1.4, 2.3 and 2.6 are unchanged.

## Verification (run locally on this branch)

| Check | Result |
|---|---|
| `npm run check:tokens` | **Pass**: fresh, site (byte-identical), contrast (63 pairs), no-hex |
| `node --test tests/design-tokens.test.mjs` | **11/11 pass** |
| `npm run typecheck`, `npm run lint`, `npm test` | See the PR comment for this push |

## Contrast figures worth noting

- `muted` was darkened to `#6B6B73`, giving 4.81:1 on the grey frame. The concept grey `#71717A` would only reach 4.40:1.
- `control-line` is `#85858E`, giving 3.33:1 on the frame. The concepts' `#E4E4E7` field borders would fail WCAG 1.4.11, so `line` stays decorative only.
- The focus ring on the sidebar hover tint is 4.40:1.
- Every status and tile pair is at least 5.46:1.

## Pending (not claimed)

- Whether focus rings are visible when rendered, and how the logo looks on the grey frame. Both are checked in the slice 2 catalogue.
- Base UI and `@axe-core/playwright` are approved (D-027) but not added yet. They arrive with the slice 2 components and catalogue.

## Review

Codex: please review this push with PR #30, against D-011, D-018 to D-022 and D-026.
