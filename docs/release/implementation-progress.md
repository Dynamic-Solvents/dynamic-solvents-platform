# Functional completion checkpoint

Updated 24 September 2026. This is a local implementation checkpoint, not live release approval.

## Source of truth

- Integration target: `site-phase6-publish` at base commit `89c27e1`, with preserved uncommitted work. The older `site` checkout at `604dd8e` remains untouched.
- The newer enquiry and staff-access migrations from `site` are in the integration target, followed by local migrations `20260924000100` through `20260924001000` (including the separately committed enum addition `20260924000450`). All 13 later migrations were applied in order to the connected Supabase project on 24 September; its migration list now contains 27 entries. Supabase generated its own applied version timestamps, so the source filenames and live history must be reconciled by ordered migration names.
- Intentional `site`-only files: `/login/mfa` is superseded by `/account-security`; the Node enquiry email sender is superseded by the Supabase worker; the older enquiry access helper/test and staff-access note describe the former role model. Review the new implementation and tests before removing or copying anything from `site`.
- The published Sites version and connected database remain separate from this local checkout. Do not describe a local change as live.
- Live publish preflight on 24 September found Sites version 10 (source `89c27e1`) and 14 applied migrations. After explicit user approval, the 13 later migrations were applied to the existing project. The first enquiry lifecycle attempt failed transactionally because production had a three-argument intake function and lacked `payload_fingerprint`; the local migration was corrected, passed its PGlite test, and then applied successfully. No Site deployment had occurred at this checkpoint.

## Implemented locally, verification in progress

- Staff role management, MFA enrollment/challenge, self profile settings, responsive workspace navigation, document worker workflow, Supabase notification worker, and movement/stop changes have local source and focused tests. External accounts, enquiry lifecycle, source review, and invitation delivery are being integrated and need direct journey checks.
- Invitation links now require an explicit POST before consuming the OTP. External accounts redirect to assignments, appear in settings, accept invitations through the matching audit command, and use the retryable worker outbox. A malformed UUID validator that blocked external and source/notification actions was corrected. Source deadlines now require an IANA timezone and a matching date-only or printed-time rule.
- Enquiry reminder claims now return the organisation and membership fields consumed by the worker. The worker checks active membership before sending. An ambiguous SQL conflict target found by the database test was corrected. The isolated enquiry lifecycle test covers the reviewed two-hour business calendar, holiday skip, scoped command denial, version conflict and single-job conversion retry.
- Managers can configure named triage owners, optional duty cover, a reviewed holiday calendar, and an explicit enable switch. Assigned follow-ups now enter the leased reminder queue. Owner changes cancel stale queued first-response reminders and queue fresh recipient-specific reminders. Focused PGlite tests now cover the SQL and invalid/repeated holiday input.
- Non-converted closed enquiries can be reopened by a manager or active duty cover with a recorded reason, active assignee, and future follow-up. The focused PGlite test covers this path.
- First requested repair: external-access typecheck passes; staff invitation MFA test passes after adding the stable request ID to its input.
- Current local checkpoint: typecheck, production build, UI contracts (40/40), production smoke (5/5), operator browser profiles (12/12), and focused enquiry, worker, external invitation/account, source, staff-access, MFA, and movement database tests passed. Full lint passed with one QR-image performance warning. Earlier domain suite (56/56) and `npm audit --audit-level=high` passed before the latest changes. Browser profiles are simulated; they are not physical-device evidence.

## Still to verify

- Clean migration replay of the complete ordered chain, storage policies, authenticated API/file isolation and revocation, browser journeys, worker failure/restart/retry drills, and backup restore/rollback. The isolated invitation migration pair passed PGlite; it is not a full Supabase replay. Physical-device and live provider checks require an approved environment and people.
- Invitation generation now uses a two-minute database lease per organisation and email before calling Supabase Auth. Local tests cover competing requests and lease finalisation; real Auth concurrency, delivery and expiry still need isolated-environment fault injection before release.
- Local Supabase CLI and Docker are unavailable. The user declined another Supabase environment, so a clean isolated replay, authenticated API/file checks, and restore drill remain open. Existing source-text contract checks alone do not prove access boundaries.
- Do not enable Navis retrieval or Ezitrack polling without their separate provider permission and operating rules.

## External activation dependencies

- Confirm named enquiry primary/backup and duty coverage; review the South African public-holiday calendar used by reminders.
- Verify Supabase worker secret and sender delivery, GitHub Actions remaining allowance/budget block, support mailbox receipt, recovery and rollback owners, retention/privacy approvals, and representative source rules.
- Chijioke is business release approver, Gerrard technical deployment/rollback owner, and `admin@dynamicsolvents.co.za` the support mailbox. Site publication, production migrations, live worker activation, spending, and pilot start each retain their required approval.
