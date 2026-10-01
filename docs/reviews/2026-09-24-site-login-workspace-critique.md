Method: dual-agent (A: /root/design_review · B: /root/evidence_review)

# Login to workspace critique — Sites version 11

Reviewed deployed login on desktop and mobile and the matching source at commit 98810957c12a71d2ecd62e195a70c4d0634d697c in site-phase6-publish. The authenticated workspace was not exercised; those findings are source-based.

## Verdict

The login is visually clear, calm and recognisably Dynamic Solvents. The highest-value work is journey clarity and operational usability, not a visual redesign. The freight image and restrained blue palette provide identity, while the workspace needs stronger prioritisation around real staff tasks.

## Design health

| Heuristic | Score / 4 | Main observation |
|---|---:|---|
| System status | 2 | Network failures can leave loading/saving unresolved in source |
| Real-world language | 3 | Clear login; some operational labels remain technical |
| User control | 3 | Recovery and navigation available; consequential actions need review |
| Consistency | 2 | Marketing, security maintenance and operations compete across the journey |
| Error prevention | 3 | Input constraints exist; dispatch lacks contextual review |
| Recognition | 3 | Labelled controls; dense job cards increase scanning |
| Efficiency | 2 | No focused search/filter/exception queue in main operations view |
| Minimalist design | 3 | Clean login; workspace combines several workflows |
| Error recovery | 2 | Misleading access alert and incomplete network recovery |
| Help | 2 | Invitation help names no direct contact path |
| **Total** | **25/40** | **Acceptable; significant workflow improvements needed** |

## What works

- Clear email/password hierarchy, password visibility control and progressive disclosure of recovery.
- Mobile login fits 390px without horizontal overflow; primary fields and action remain easy to locate.
- Consistent brand colour and freight imagery, with an illustrative-image disclosure. The workspace shell includes role-aware navigation and explicit identity.

## Fix order

1. **P1 — Correct the signed-out entry state.** Live navigation to `/operations` redirects to `/login?error=unauthorised`, telling a signed-out visitor that their account lacks access before they have signed in. Distinguish no session from an authenticated account without membership. Show neutral sign-in guidance and preserve the intended permitted destination; reserve access-denied messaging for an actual membership failure. Evidence: `lib/supabase/auth.ts:40` and `app/login/page.tsx`. Suggested command: `$impeccable harden`.

2. **P1 — Make the workspace an actionable queue.** The source renders every job with movements, stops, readiness, add-movement and charge forms, then appends documents, execution, client and staff panels. Staff must scan a long page to identify urgent work. Lead with exceptions and owned work; provide search, status/owner filters and compact job summaries; move forms and full details behind a selected job. Evidence: `app/operations/OperationsPortal.tsx:68-84`. Suggested command: `$impeccable distill`.

3. **P1 — Give consequential actions a clear review step.** Dispatch and completion trigger commands directly; closure asks for evidence in a browser prompt. Present the selected movement, current readiness and relevant evidence together before confirmation. Use action-local pending/success/error feedback and prevent repeat activation while saving. This is a frontend clarity finding, not a claim that backend checks are absent. Evidence: `app/operations/OperationsPortal.tsx:46-63,79-84`. Suggested command: `$impeccable harden`.

4. **P1 — Recover visibly from network failures.** The initial jobs fetch and refresh/mutation paths lack rejection handling. An unavailable connection can leave Loading or Saving text without an actionable resolution. Add explicit error states, retry, retained data/input and settled pending states. Evidence: `app/operations/OperationsPortal.tsx:30-63`. Source-confirmed risk; not induced against production. Suggested command: `$impeccable harden`.

5. **P2 — Separate sign-in verification from account maintenance.** The MFA page combines the challenge with authenticator management and email changes; Continue appears after those sections. During sign-in, show only the required challenge/setup and a prominent next step. Keep account management in settings. Evidence: `app/account-security/SecurityForms.tsx:33-91`. Suggested command: `$impeccable distill`.

## Smaller improvements

Use a focused authentication header instead of the full marketing navigation, and add a direct invitation/help contact at the form. Humanise raw operational status labels and review small workspace metadata text in an authenticated visual pass.

## Persona checks

- **Returning staff:** a bookmarked workspace opens with an access-denied alert even when merely signed out.
- **Busy dispatcher:** long, unfiltered job cards make it difficult to find the next exception or owned task.
- **First-time administrator:** verification competes with account-maintenance forms before reaching work.
- **Keyboard user:** login labels and focus treatment are helpful; authenticated interactions still need a live accessibility walkthrough.

## Mechanical evidence

Detector returned six findings: five warnings and one advisory. Three `side-tab` findings were at `app/login/login.module.css:8` and `app/operations/operations.module.css:12,17`; two `overused-font` findings flagged Arial at `app/operations/enquiries/enquiries.module.css:1` and `app/operations/operations.module.css:1`; one `codex-grid-background` finding was at `app/operations/operations.module.css:11`.

These do not justify prioritising cosmetic changes: some are functional alert borders, Arial flags have a rule-description mismatch, and decorative sign-in selectors belong to an older shell rather than the observed login. Verify rendered use before changing them. The live signed-out redirect is stronger evidence than these style warnings.

## Recommended next step

Fix entry-state messaging, network recovery and consequential-action feedback first; then restructure the queue. Keep the current login visual identity. No P0 blocker was demonstrated.

Questions skipped: the requested fix order is provided; implementation and its scope have not been requested.
