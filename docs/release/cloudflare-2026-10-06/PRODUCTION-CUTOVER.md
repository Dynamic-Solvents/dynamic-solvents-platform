# Production cutover — 6 October 2026

The approved public site is live at https://dynamicsolvents.co.za/.
The existing Sites version 19 and Workers preview remain available.

## Deployment and configuration

- Account: `96cd418b32bd2e7f95b59c2bab8d7512`.
- Zone: `992082021e2c77cd8d17e111f2e162c1`, ACTIVE at 00:36:57 UTC.
- Delegation verified: `cass.ns.cloudflare.com`, `charles.ns.cloudflare.com`.
- Worker: `dynamic-solvents-public`; application source remains tested commit
  `5f9d9b00613823eae5c5d9614f241d8af3e898a7`.
- Active configuration deployment: `f329b3f4-ff03-4822-9447-98f4be2858a5`;
  version `58e290c9-d07a-4592-a03a-66832e603a53`, 100% traffic.
- Both apex and www custom domains attached; Cloudflare-managed proxied AAAA
  `100::` records are expected Worker records.
- Canonical runtime URL: `https://dynamicsolvents.co.za`. All previous bindings,
  including both private secrets, were inherited; no HMAC rotation occurred.
- Redirect ruleset `6afb31a41ff0415185430a5bf28f022f`, rule
  `e214bfde8c474ba28220e36aa0ad393d`: HTTP apex and www redirect with 301 to HTTPS
  apex, preserving paths and query strings.
- Only the two old web-origin records were replaced. All ten non-web DNS records,
  including MX, SPF, DKIM, DMARC and Resend records, match the before inventory.
  No mailbox migration, registrar transfer or subscription purchase occurred.
- Supabase Site URL and six preview/company redirect URLs are confirmed from
  the user-provided screenshot; management tools do not independently expose them.
- Dedicated `process-public-enquiry-notifications` is ACTIVE version 8 with the
  canonical portal/logo origin. Existing digest authentication and scheduler are
  preserved. No schema, RLS, queue contract or other worker was changed.

## Production validation

- 32 route/status/server-rendering checks match the approved baseline, including
  hidden Team 404, legal pages, guides, anonymous portal redirects and sitemap.
- Sitemap has 26 company-origin entries; robots and canonical metadata use the
  company origin. Careers API returns its genuine empty vacancy state.
- Home at 390 and 1440 pixels: genuine logo, no horizontal overflow, no browser
  exceptions or failed assets. HTTPS was checked without bypassing certificate
  verification; redirect paths and queries were checked explicitly.
- Mobile Contact and desktop Quote each saved with 201 and queued notification
  status. Exact retries returned the same reference; changed Quote retry returned
  409. No form browser exceptions occurred.
- Both customer receipts and both staff notifications were delivered by Resend.
  From: `no-reply@dynamicsolvents.co.za`; customer test recipient:
  `gerrardlewu@gmail.com`; staff recipient and Reply-To:
  `info@dynamicsolvents.co.za`.
- Contact reference: `dc06ce46-de61-4a03-a6a6-383dd51139a1`; Quote reference:
  `252401aa-04e9-4104-a89e-e004f08d3b2e`.
- Four deliveries occurred before the version 8 email-origin update. They prove
  production submission and delivery, not a separate end-to-end send of the new
  link. Version 8 source and its company-domain destinations were verified.
- Exact guarded cleanup removed the two synthetic enquiries and four outbox
  records. Remaining matching counts are zero; the two-minute cron remains active.
- Local typecheck, lint (zero errors, nine existing warnings), two focused enquiry
  worker tests, bundle credential/configuration checks and rendered HTML checks
  pass. The fresh Cloudflare build completed. The bundle check was updated to
  permit only the public canonical URL and assert both custom domains; all
  credential/private-source checks remain intact.
- Runtime evidence: `/workspace/outputs/cloudflare-production-2026-10-06/`.
  No UI design change was made during cutover; prior design QA remains historical.

## Remaining account verification

Actual signed-in staff/MFA and private-file workflows have not been exercised in
an authenticated user browser. Workers billing tier is not confirmed because the
connector denies billing reads. These are explicitly unverified, not passed.
No authentication session was fabricated and no billing change was made.

## Rollback

Preserve [DNS-BEFORE.json](DNS-BEFORE.json) as the exact pre-cutover inventory.
If rollback is needed, remove the two Worker custom-domain bindings and this
canonical redirect rule, then restore only the original apex A `66.96.147.106`
and www CNAME to the apex. Preserve every mail/non-web record. The Sites version
19 remains available. Coordinate runtime and public-enquiry email origins with
any rollback; the current company-domain configuration is the successful state.
