# Claude 04 — Slice 1 build (foundation)

Date: 2026-11-04. Branch `ds/slice-1-foundation`, cut from `design-system` at `74cb690`. PR into `design-system`.
Application baseline: `29f7931892640c9aedf6fe1f7ae4f3e8f649a391`. `app/` is unchanged between that commit and `74cb690`.
Binding spec: D-011 (T-02). Also D-002–D-004, D-009, D-010, D-017; PLAN §2 slice 1, §3 and §8; Claude 02 T-02.

**Reviewer: Codex (D-010).** Exit gate from PLAN §2: site equality, unchanged deferred-area fonts, and contrast pairs all pass.

## What was built

| File | What it is |
|---|---|
| `planning/design/brand/tokens.json` | The single token source: `site` group, workspace colour roles, status pairs, focus, eight states per role, 4 px space, sizes, radius, shadow, font, type scale, declared contrast pairs |
| `planning/design/brand/site-baseline.json` | Frozen copy of every `--ps-*` declaration in `app/public-site.css` at `29f7931` (9 in the token block, 21 in the file) |
| `scripts/design-tokens-lib.mjs` | Pure functions: reference resolution, CSS generation, site-block read/replace, WCAG contrast, state coverage, raw-colour finder |
| `scripts/build-tokens.mjs` | Writes `app/ds/tokens.css` and regenerates the site block of `app/public-site.css` |
| `scripts/check-design-tokens.mjs` | `fresh`, `site`, `contrast`, `nohex`, or `all` |
| `app/ds/tokens.css` | Generated. Every workspace token as a custom property on `.ds-workspace`; mobile type overrides at ≤ 760 px; base font, tabular numerals and the two focus rings, all under `.ds-workspace` |
| `tests/design-tokens.test.mjs` | 9 tests, added to `test:ui` so `npm test` runs them |
| `package.json` | `tokens:build`, `check:tokens`, `check:tokens:{fresh,site,contrast,nohex}` |
| `.github/workflows/ci.yml` | One step, `npm run check:tokens`, right after Lint |
| `planning/design/brand/README.md` | Brand book. Part 1: name, logo, colour pairs, clear space. Part 2: Ledger + navy sidebar, spacing, type, focus, state table, voice |

Not changed: any component, route, API, schema, business logic, `app/public-site.css` (byte-identical), deferred areas, staging, accounts.

## Decisions made inside the slice, and why

1. **There is no `:root` block in `app/public-site.css`.** The brief and PLAN say "the `:root` block"; the file actually opens with `.public-site{--ps-navy:…;--ps-gutter:80px;min-height:…}`. I treated that leading run of nine `--ps-*` declarations as the site token block and regenerate it **in place**. Moving it to `:root` would change the cascade scope and the file bytes, which is the opposite of "identical". Result: the build rewrites the block and the file stays byte-identical.
2. **Site equality has an independent baseline.** Comparing generated CSS to `tokens.json` alone would be circular. `site-baseline.json` was extracted from `git show 29f7931:app/public-site.css`, and the check compares three things against it: the `site` group, the live token block, and all 21 `--ps-*` declarations in the file, including the media-query overrides that tokens don't generate.
3. **Status pairs reuse today's badge colours** (completed, planned, cancelled), so staff see the same meaning after the reskin. All pass at ≥ 7.28:1.
4. **Supporting roles beyond PLAN §3** were needed for the eight states: `inverse`, `action-hover`, `action-active`, `control-line`, `wash`, `selected`, `nav-hover`, `disabled-bg/fg`, `err-text`. `action-hover` and `action-active` reuse existing site hover values. `control-line #7A8996` exists because the Ledger `line #E3E8ED` is only 1.23:1 on white, too faint to be a field boundary (WCAG 1.4.11 needs 3:1); `line` stays for decorative hairlines.
5. **Type tokens follow the approved plan, not the current CSS.** `app/workspace/workspace-typography.css` uses body 16/24 and label 14/18 with the `Inter` family. The approved plan says body 14/21, label 13/18 and Inter Tight. Tokens follow the plan (the brief's "approved type scale"). This changes nothing yet, because `.ds-workspace` is applied nowhere; the difference becomes visible in slice 3 and is flagged for the owner/Codex review stop.
6. **Font.** `"Inter Tight"` already resolves to the variable woff2 files of `@fontsource-variable/inter-tight` 5.3.0 through `app/body-font.css`, which `app/layout.tsx` loads. `tokens.css` references the family and adds no font import, so no extra request or package.
7. **The no-hex check exempts only the generated `tokens.css`,** because the freshness check proves that file is exactly the generator's output. It also flags `rgb()`/`hsl()`-style colour functions, so the rule can't be dodged by format.
8. **`tokens.css` is not imported anywhere.** Slice 1 must not change any route. A test asserts that nothing in `app/` outside `app/ds` mentions `ds-workspace` or imports `ds/tokens.css`. Slice 2 relaxes that test when the catalogue imports the tokens.
9. **Navy focus inset.** "2 px white ring, inset 2 px" is generated as `outline-offset: -4px` (−(inset + width)), so the ring sits 2 px inside the item edge with `nav-active` showing on both sides. Codex: please confirm this reading.
10. **Focus selector specificity.** `.ds-workspace :is(a, button, …, [tabindex]):focus-visible` has specificity (0,3,0), which beats the existing `[data-workspace] :is(button, …):focus-visible` (0,2,1) rule when both scopes apply in slice 3.

## Verified vs pending

**Verified (by script or test in this session):**
- `app/public-site.css` is byte-identical to `29f7931` (`git diff 29f7931 -- app/public-site.css` is empty after `npm run tokens:build`).
- The site group equals the baseline value for value, in order; all 21 `--ps-*` declarations equal the baseline.
- The PLAN §3 focus ratios are reproduced to two decimals: 5.33, 5.05, 16.12, 9.22. Sky on nav-active is 3.83.
- All 50 declared pairs meet their minimum (text 4.5:1, UI 3:1); output below.
- Every role documents all eight states; every "n/a" has a reason.
- Each check fails when it should: a planted `#abcdef` in `app/ds`, a changed `rule` token, and a hand edit to `tokens.css` each produced `FAIL` with exit 1 (and the unit tests keep two of these as regression cases).

**Pending (not claimed):**
- **Focus-ring visibility on screen.** Calculated ratios are not rendered proof. Pending the slice 2 catalogue screenshots and assertions (D-013, T-04.5).
- **Deferred-area fonts in a rendered page.** Unchanged by construction (no route uses `.ds-workspace`, and the inert test guards that), but the computed `font-family` comparison per deferred area (Claude 02, T-02.4) runs when slice 3 applies the scope.
- **Logo on navy**, the logo clear-space rule and minimum width: proposed in the brand book, not yet checked in a render.
- `npm run test:operator-devices` and the other browser suites: not run here, because no route changed. CI runs them on the PR.
- Component READMEs (D-012): slice 2.

## Checks run

Real output from this session. Logs are summarised; only passing test lines are left out.

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | 0 | `tsc --noEmit`, no output |
| `npm run lint` | 0 | `✖ 9 problems (0 errors, 9 warnings)`. All 9 warnings are pre-existing, in `app/account-security/SecurityForms.tsx` and `docs/design/public-site-2026-10-02/prototype/*`. None in new files |
| `npm test` | 0 | `test:domain` 152 tests, 151 pass, 0 fail, 1 skipped (the real-PostgreSQL test: "Set SUBMISSION_POSTGRES_CONTAINER…", skipped by design without Docker). `test:driver` 7/7. `test:ui` 62/62, including the 9 new design-token tests. `test:rendered` ran `vinext build`, then 13/13 |
| `npm run check:tokens` | 0 | `[PASS] tokens:fresh`, `[PASS] tokens:site`, `[PASS] tokens:contrast` (50 pairs), `[PASS] tokens:nohex` (0 hand-written files in `app/ds` yet) |
| `git diff 29f7931 -- app/public-site.css` | — | Empty |

`npm run check:tokens` output (contrast lines abbreviated to the focus pairs; the full 50-line table prints on every run):

```
[PASS] tokens:fresh
  compared app/ds/tokens.css and the app/public-site.css site block with a fresh build from tokens.json

[PASS] tokens:site
  compared 9 site tokens and 21 --ps-* declarations with baseline 29f7931

[PASS] tokens:contrast
  pass   5.33:1  min 3  #2870A3 on #FFFFFF  focus-light-surface
  pass   5.05:1  min 3  #2870A3 on #F7F9FB  focus-light-canvas
  pass  16.12:1  min 3  #FFFFFF on #122233  focus-nav-bg
  pass   9.22:1  min 3  #FFFFFF on #1E4A72  focus-nav-active
  …
  50 pairs checked; eight-state coverage checked for every role

[PASS] tokens:nohex
  scanned 0 file(s) in app/ds; app/ds/tokens.css is generated and covered by the fresh check
```

Negative checks (run by hand, then reverted):

```
planted app/ds/planted.css with #abcdef  →  [FAIL] tokens:nohex   ✗ app/ds/planted.css:1 raw colour #abcdef   exit=1
site.rule changed to #DCE3E9             →  [FAIL] tokens:site    ✗ tokens.json site[7]: got ["--ps-rule","#DCE3E9"], baseline ["--ps-rule","#DCE3E8"]
                                             [FAIL] tokens:fresh   ✗ app/public-site.css site block differs from tokens.json   exit=1
comment appended to app/ds/tokens.css    →  [FAIL] tokens:fresh   ✗ app/ds/tokens.css is stale; run npm run tokens:build   exit=1
```

## For Codex

Please review against D-011 and the slice 1 exit gate. Points where I'd most value a ruling:
1. Treating the `.public-site{…}` leading declarations as the site block (decision 1).
2. The supporting colour roles and `control-line` (decision 4).
3. Type tokens following the approved plan over the current CSS (decision 5).
4. The navy focus offset reading (decision 9).

Baton to Codex.
