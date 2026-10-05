# Hosted enquiry configuration check — completed, 6 October 2026 SAST

## Current result

The amended backend Secret API key is active and works. Both private settings
remain encrypted Cloudflare `secret_text` bindings. No private value was read,
committed, logged or exposed in evidence.

Active deployment: `586f040a-0ff3-4686-ae4e-2e3a1813119e`; active version:
`6d95bf2b-78ec-4ccc-b425-f40a3838e834`, 100% traffic. The application source
remains `5f9d9b00613823eae5c5d9614f241d8af3e898a7`. This was a secure configuration
correction; the approved layouts and route-owned assets were not rebuilt or
changed.

## Real intake and delivery verified

- Careers now renders its correct empty state. Its public API returns HTTP 200
  with an empty published list, matching the actual database view.
- Mobile Contact (390×844) and desktop Quote (1440×1000) were submitted through
  the real browser forms. Both returned 201, displayed receipt and reset their
  fields. Field-error links focused the intended input. No browser exception
  occurred.
- Exact retries returned the same enquiry IDs. The altered Quote retry returned
  409. Each request had exactly one staff notice and one customer confirmation;
  no duplicate enquiry or outbox notice was created.
- Both customer confirmations reached the authorised test inbox
  `gerrardlewu@gmail.com`. Both staff notices reached
  `info@dynamicsolvents.co.za`. All four provider receipts are **delivered**.
- Every receipt has sender `no-reply@dynamicsolvents.co.za`, Reply-To
  `info@dynamicsolvents.co.za`, the expected recipient and the matching enquiry
  UUID. Receipts are recorded in `DELIVERY-RECEIPTS.json` beside this document.
- Automatic cron runs 1396/1397 at 23:40/23:42 UTC (01:40/01:42 SAST on
  6 October) generated HTTP requests 1401/1402. Both worker responses were 200:
  customer accepted=1, staff accepted=1, failures=0. Every notice used one attempt.
  No manual worker invocation or connector email send was used.
- The dedicated enquiry-email function remains ACTIVE at version 7 and the
  existing two-minute schedule remains active. Staff portal links deliberately
  retain the working Sites origin until the final origin transition.
- Eight anonymous/origin/form boundary checks passed: cross-origin enquiry
  and application rejection, honeypot acceptance without saving, invalid input
  rejection, protected careers admin/CV rejection, and Login redirection for
  Operations and Client portals. Four focused careers/PDF/enquiry/calendar
  fixture tests passed; this does not claim a signed-in live staff session.

## Synthetic cleanup

The two test enquiries were still new, version 1, unlinked to jobs and without
history or reminder rows. Guarded transactional cleanup required their exact
UUID/idempotency pairs, organisation, synthetic name, approved email and both
sent notice states before removing them. Zero corresponding enquiry, customer
outbox or staff outbox rows remain. Rate-limit/security records, real submissions,
mail settings and the active scheduler were preserved.

## Initial failure caught during setup

The first copied value was a public `sb_publishable_` browser key. Careers
received HTTP 401; a labelled Contact probe returned 502 `DEPENDENCY_ERROR`
and showed the error without claiming receipt. An exact UUID-scoped check
confirmed no enquiry was saved. The user then replaced the backend value with
the actual Secret API key and deployed it; the successful checks above supersede
that initial failure. The separate first-use hash binding remained intact.

## Remaining release gates

The Cloudflare zone is still pending; no DNS, domain or registrar change was
performed in these checks. Configure and verify permitted Auth callbacks while
preserving Sites entries, complete a legitimate authenticated staff/MFA session
and relevant private-file checks, and confirm the Workers billing/runtime tier.
Then perform the authorised registrar/Cloudflare domain cutover and final origin,
certificate, redirect and mail checks. Do not declare full domain readiness
from these intake/email results alone.

Evidence is under `/workspace/outputs/cloudflare-preview-2026-10-06/`:
`live-submissions.json`, Contact/Quote success captures,
`configured-key-boundary-checks.json` and `careers-enquiry-fixture-tests.log`.
Only labelled synthetic form data and safe response codes are present; no keys.
