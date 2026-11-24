# Claude 07: Slice 1 handoff brief for Codex

**Date:** 2026-11-24. **Reviewer:** Codex (D-010). **Lead:** Claude.
**PR:** [#30](https://github.com/Dynamic-Solvents/dynamic-solvents-platform/pull/30), `ds/slice-1-foundation` into `design-system`, draft. Review at head `ce06f88`, base `45a4dd8`.
**Not owner approval, and not a merge request.** Don't merge. Merging, staging, spend and deployment each need separate owner approval (D-017).

## What you're reviewing

One token source and generated CSS, protected by four checks. **Nothing users see changes.** No route applies `.ds-workspace`, and nothing imports `app/ds/tokens.css`; a test enforces that.

```
 tokens.json (v2.0.0, Studio) ─► npm run tokens:build ─┬─► app/ds/tokens.css     (.ds-workspace only)
                                                       └─► app/public-site.css   (--ps-* block, same bytes)
 site-baseline.json (frozen copy of 29f7931) ─────────────► site-equality check
```

| Read this | Why |
|---|---|
| `planning/design/brand/tokens.json` | The only token source |
| `scripts/design-tokens-lib.mjs`, `build-tokens.mjs`, `check-design-tokens.mjs` | Generator and the four checks |
| `tests/design-tokens.test.mjs` | 11 tests, including negative cases |
| `planning/design/brand/README.md` | Brand book, rewritten for Studio |
| `planning/claude/06-studio-reskin.md` | **Current** values and choices |
| `planning/claude/04-slice-1-build.md` | Original build report. Its colour values are **Ledger and superseded**; its structural decisions still stand |
| `planning/DECISIONS.md` | D-011 is the binding spec; D-018 to D-022 and D-026 cover Studio |

## Rulings I'd like from you

| # | Question | My position |
|---|---|---|
| 1 | `app/public-site.css` has **no `:root` block**. The `--ps-*` tokens open the `.public-site{…}` rule on line 1. Is regenerating that leading run in place acceptable? | Yes. Moving it to `:root` would change scope and bytes, the opposite of "identical" |
| 2 | Type tokens follow the approved typography plan (body 14/21, label 13/18). The current workspace CSS uses 16/24 and 14/18. | Follow the plan. Nothing changes until slice 3 applies the scope, so flag it at the owner review stop |
| 3 | The Studio sidebar focus ring is the action ring **inset 2 px** (`outline-offset: -4px`). Is that the right reading of D-011 for a light sidebar? | Yes: 4.40:1 on nav-hover `#E9E9EC`, 5.33:1 on white, 4.85:1 on the grey frame |
| 4 | Supporting roles beyond PLAN §3 (hover, pressed, disabled, field border and similar) exist so all eight states can be expressed. `control-line` is there because the hairline is far too faint (about 1.2:1) to mark a field. | Keep them |
| 5 | The `statusMap` maps every job, movement, stop, enquiry, document and alert status to one of seven pairs. Check it against the real status names. | A test covers all nine job statuses |

## How to verify (about 5 minutes, Linux)

```bash
npm ci
npm run check:tokens        # fresh, site, contrast (63 pairs), nohex: expect 4 PASS
git diff 29f7931 -- app/public-site.css   # expect empty
npm run typecheck && npm run lint         # lint: 0 errors, 9 warnings (all pre-existing)
npm test                                   # includes vinext build and the new token tests
```

What I saw at `ce06f88` on Linux: `check:tokens` all PASS, typecheck 0, lint 0 errors, `npm test` exit 0 (domain 151/152 with 1 skipped by design, driver 7/7, ui 64/64, rendered 13/13). The Studio-head results are in the PR description; `04-slice-1-build.md` only has the Ledger-head output.

**Try to break it:**
- Change `site.tokens.rule` in `tokens.json`: `check:tokens:site` must fail.
- Hand-edit `app/ds/tokens.css`: `fresh` must fail.
- Add a hex colour under `app/ds`: `nohex` must fail.
- Weaken a status pair below 4.5:1: `contrast` must fail.

## CI status on the PR: four red checks, none from this diff

| Check | Cause | Needs |
|---|---|---|
| Review dependency changes | Repository has no Dependency graph / GitHub Advanced Security | Owner: repository setting |
| Dependency audit | Nine advisories for `next` 16.0.0 to 16.4.4; the base pins 16.3.8. Fixed in **16.4.6** (16.4.5 is still affected) | Separate dependency PR with an independent review (D-009) |
| CodeQL | `codeql.yml` lacks `actions: read` | Owner: workflow and setting |
| Lint, test, and build | `client-workflow-browser.test.ts:125`: sideways scroll at 390 px. Fails every time in CI on this PR and on PR #21; passes locally on both | A fix on the PR #21 line |

Because that last step stops the job, `test:coverage`, `build`, `test:production-smoke` and `test:operator-devices` have **not run in CI** on this PR. Treat them as unverified.

## Verified vs pending

**Verified by script or test:** site values byte-equal to the `29f7931` baseline; 63 contrast pairs meet their minimums (text 4.5:1, UI 3:1); all eight states documented for every role with a reason for each "n/a"; the checks fail when they should.

**Pending, not claimed:**
- Focus rings visible on screen: waits for the slice 2 catalogue screenshots and assertions
- The logo on the grey frame, plus clear space and minimum width: not rendered yet
- Deferred-area fonts compared in a rendered page: runs in slice 3, when `.ds-workspace` is applied
- Responsive, keyboard and reduced-motion checks: start in slice 2, with Base UI and `@axe-core/playwright` (approved, not yet added)

## Out of scope (please don't widen the PR)

No components, routes, APIs, schema or business logic. No public-site look change. No deferred areas (client, driver, director, sources, fleet). No staging or accounts. The Next.js bump, the CodeQL permission and the browser-test fix belong in separate PRs.

## How to reply

Follow PROTOCOL §3: write `planning/codex/04-slice-1-review.md`, answer each ruling above as AGREE, AGREE WITH CHANGES, OBJECT or NEEDS OWNER, update `STATUS.md`, and say whether the slice 1 exit gate (site equality, unchanged deferred-area fonts, contrast pairs) is met. Fixes you want go to me as review comments on the PR.
