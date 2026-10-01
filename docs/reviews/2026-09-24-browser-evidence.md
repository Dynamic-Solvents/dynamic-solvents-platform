# Assessment B: detector and browser evidence

Target: deployed Sites v11 login to staff workspace. Source: `site-phase6-publish` at commit `98810957c12a71d2ecd62e195a70c4d0634d697c`, confirmed by parent. Live `/login` text and layout match that source. Browser session: fresh Playwright CLI session `evidence_b`, 1280px desktop and 390px mobile.

## Deterministic detector

Command: `impeccable.cmd detect --json site-phase6-publish/app/login site-phase6-publish/app/staff-login site-phase6-publish/app/operations`. Exit 0, JSON returned **6 findings**: 5 warnings, 1 advisory. The exit code alone is not a clean signal in this Windows entrypoint; JSON contains findings.

| Rule | Location | Assessment |
|---|---|---|
| side-tab | `app/login/login.module.css:8` | False positive as a generic AI card: this is a 3px red **error message** border, a conventional alert cue. |
| overused-font | `app/operations/enquiries/enquiries.module.css:1` | Suspect false positive: detector flags **Arial**, although its description names Inter/Roboto/Fraunces/Geist/Plus Jakarta Sans/Space Grotesk. Arial is generic, but this rule label/description is mismatched. Source only; protected page not visible live. |
| side-tab | `app/operations/operations.module.css:12` | Real source motif: blue 2px edge on `.signalCard`, part of old visual sign-in shell; applicability to live `/login` is false because it uses `login.module.css`. Protected operations visual not inspected. |
| side-tab | `app/operations/operations.module.css:17` | Real source motif: red 5px edge on `.criticalBanner`; likely functional escalation marker, not necessarily an AI trope. Protected operations visual not inspected. |
| overused-font | `app/operations/operations.module.css:1` | Suspect false positive for Arial, same rule mismatch as above. |
| codex-grid-background | `app/operations/operations.module.css:11` | Real decorative grid in old `.signInVisual`; not part of the deployed `/login` view inspected. Advisory; applicability to live route uncertain. |

## Live browser

- `/login` loaded with title `Sign in | Dynamic Solvents`. Desktop snapshot shows email/password, Forgot password, Show password, Sign in, invitation guidance, Dynamic Solvents brand panel, and global marketing navigation/footer.
- Direct unauthenticated navigation to `/operations` returned `/login?error=unauthorised` and an alert: “Your account does not have access to this workspace. Contact your Dynamic Solvents administrator.” This is observed in live browser; no authenticated runtime was inspected and no credentials were used.
- At 390×844 viewport, `document.documentElement.scrollWidth` was 390, so no horizontal overflow in observed state. The form bottom was approximately 697px, within viewport. CSS hides the image panel at <=560px. This is a geometric check, not a full visual quality judgment.
- Mutable injection preflight on login succeeded: changing `document.title` and appending a script set `window.__evidenceBInjected=true`. A single overlay attempt followed: `impeccable live-server --background` started PID 26356 on port 8400; a fresh browser session appended `http://localhost:8400/detect.js` to the live HTTPS login. Browser console reported two errors: loopback address-space CORS denial and `net::ERR_FAILED`; zero overlay nodes were observed. **No user-visible overlay or detector console finding was produced.** `impeccable live-server stop` reported the server stopped on port 8400, followed by a benign `config_missing` note while trying to remove an HTML script tag (none was injected into local HTML). The browser session was closed. The changed title in the first preflight was ephemeral and not persisted remotely.
- Authenticated staff workspace, account setup, and password recovery submission remain unverified live because there was no authorised session and no recovery email or invented credential was used.

## Source boundary and interpretation

`app/operations/page.tsx` calls `requireStaffMembership()` and `getWorkspaceIdentity("staff")`; this supports intended staff gating in source, while the redirect above proves only unauthenticated route behavior in the deployed build. `app/login/page.tsx` maps `error=unauthorised` to the observed alert. Source account setup/reset form requires password length 12–128 and confirmation, but actual server validation and email recovery were not tested in this pass.
