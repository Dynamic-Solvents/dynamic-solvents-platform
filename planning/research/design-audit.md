# Design audit — workspace and public site styling

Author: Claude, 2026-11-04. Reviewed commit: `29f7931892640c9aedf6fe1f7ae4f3e8f649a391` (head of `workspace-redesign-2026-10-06`, PR #21). Files were read through the GitHub API; counts come from simple regex passes and are approximate (minified rules and `rgba()` values aren't counted as hex).

## 1. Colour sprawl

| File | Size | Custom properties defined | Hex values | Unique hex |
|---|---:|---:|---:|---:|
| `app/public-site.css` | 92 KB | 14 (`--ps-*`) | 132 | 39 |
| `app/globals.css` | 38 KB | 9 | 123 | 56 |
| `app/operations/operations.module.css` | 26 KB | 8 | 129 | 74 |
| `app/operations/operations-queue.module.css` | 11 KB | 0 | 89 | 60 |
| `app/operations/job-detail.module.css` | 9 KB | 0 | 87 | 69 |
| `app/workspace/workspace.module.css` | 9 KB | 7 | 51 | 35 |
| `app/login/login.module.css` | 6 KB | 0 | 51 | 31 |
| `app/client/client.module.css` | 3 KB | 0 | 24 | 21 |
| `app/workspace/workspace-typography.css` | 6 KB | 22 (`--workspace-*`) | 1 | 1 |

Across the workspace, login and client modules there are **263 distinct hex colours**. The brand values appear among many near-duplicates. For example, `#143650` (navy) sits next to `#122233`, `#132c4a`, `#123f67`, `#111820` and `#101820`. Action blue `#075ea8` sits next to `#075a97`, `#2870a3`, `#54acff` and `#56aeff`.

**The only coherent token set is the public site's `--ps-*`:** `--ps-navy #143650`, `--ps-action #2870A3`, `--ps-sky #54ACFF`, `--ps-ivory #F6F5F0`, `--ps-ink #143650`, `--ps-body #405667`, `--ps-muted #596A78`, `--ps-rule #DCE3E8`. This is the proposed seed for the shared foundation.

## 2. Type sprawl

- The workspace modules use roughly 20 different font sizes, mixing px and rem: `.55rem`, `.58rem`, `.62rem`, `.65rem`, `.67rem`, `.68rem`, `.7rem`, `.72rem`, `.76rem`, `.78rem`, `.83rem`, `1.7rem`, `12px`, `13px`, `14px` and `16px`, plus the `--workspace-*` variables. Several are below the 12 px minimum in the approved typography plan.
- `docs/design/workspace-typography-plan.md` (approved) specifies **Inter Tight**. `workspace-typography.css` sets `--workspace-font-family: "Inter", Arial, …`. The plan and the code disagree. `package.json` ships `@fontsource/inter`, `@fontsource/inter-tight`, `@fontsource-variable/inter-tight` and `@fontsource/archivo`.
- `--workspace-body-size` is 16 px, while the approved scale says 14 px desktop and 15 px mobile body.

## 3. Shape and depth

- Radii in workspace modules: 8 px (most), 10, 9, 6, 4, 3 px, 50% and 999 px. There's no scale.
- The approved reference images use shadowed white cards nested inside shadowed white panels (for example `docs/design/approved/workspace-queue-expanded-v1.png`). That nesting is a large part of the "okay but not clean" feeling: three levels of box around a single row of data.

## 4. Process

- `docs/design/` holds **675 files**: 72 in `approved/` (47 PNGs and their lock notes), 349 in `concepts/`, and 238 public-site design captures.
- `docs/design/DESIGN-COVERAGE.md` says: "Begin UI implementation only after all in-scope views and states are approved." Every new state needs a generated image, a review and a lock. The list of remaining states grows faster than it closes.
- The reference PNGs are generated raster images, not rendered components, so they can't be checked against code automatically.

## 5. What is worth keeping

- The role and navigation contract (`docs/design/workspace-role-navigation-contract.md`): sidebar widths 220/64 px, a `min(288px, 84vw)` drawer, 42/44 px targets, and the server-authorised capability map.
- The approved type scale itself (sizes, weights and tabular numerals), applied correctly with Inter Tight.
- The brand values above, the logo (`docs/project-source/`) and the public site's photography and Archivo headings.
- Product-language rules from `docs/project-source/PRODUCT.md` and the PRD: verified facts are kept distinct from unavailable data, and progress is never invented.
- Logic modules with no styling concerns: `lib/operations/workspace-navigation.ts`, `submission-navigation.ts`, `use-submission.ts`, and the capability checks used by `app/workspace/WorkspaceShell.tsx`.

## 6. Reference: the CarworX system layout

`CarworX/carworx-new`, branch `planning/design-motion-toolkit`, `planning/design/brand/`:

- `tokens.json` is the source of truth and compiles to `studio/tokens.css`. It defines colour roles, a 4 px spacing scale, a radius scale, shadows, fonts and type classes.
- `README.md` is the brand book: Part 1 covers the logo and Part 2 the UI language (idea, voice, colour roles, type).
- Each component lives in `studio/components/<Name>/README.md` (use, states, don't) alongside a `preview.html`, with a shared `bundle.css` and a class prefix.
- QA scripts check contrast and objects (`concepts/states/qa-contrast.json`).

UNVERIFIED: the CarworX components have not yet been built in application code there either. Their status is "concept, not final" until Phase 1.
