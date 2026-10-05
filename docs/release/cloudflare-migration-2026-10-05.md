# Standalone Cloudflare release — 5 October 2026

## Current status

The release is prepared on `cloudflare-production` in
`/workspace/dynamic-solvents-cloudflare-release`. The Cloudflare connector now
works. The tested application release `5f9d9b00613823eae5c5d9614f241d8af3e898a7`
was deployed through the documented Workers API on 5 October 2026 UTC
(6 October SAST). The preview is:
https://dynamic-solvents-public.dynamic-solvents.workers.dev/.

The preview has its existing public runtime configuration and static assets.
Its enquiry hash secret is securely configured for first use on the new origin.
Its modern Supabase backend API key still needs secure configuration. The preview is
**not ready for production cutover** until its business checks pass. The live
Sites deployment remains public version 19 at
https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site/.

The user authorised the migration; no additional migration approval is needed.
No production DNS, registrar delegation, mail configuration or live Supabase
settings were changed. Wrangler CLI authentication is not configured, but the
connected Cloudflare API can deploy the application without it.

## Connected account and deployed preview checkpoint

- Account: `96cd418b32bd2e7f95b59c2bab8d7512`,
  `Gerrardlewu@gmail.com's Account`; this is the verified account containing the
  company's domain.
- Zone: `992082021e2c77cd8d17e111f2e162c1`, `dynamicsolvents.co.za`, full/pending.
- Assigned nameservers: `cass.ns.cloudflare.com`, `charles.ns.cloudflare.com`.
  Public DNS still delegates to `ns55.domaincontrol.com` and
  `ns56.domaincontrol.com`. No apex DS record was found.
- Worker: `dynamic-solvents-public`; account preview subdomain:
  `dynamic-solvents.workers.dev`. Worker subdomain enabled; version-specific
  preview URLs disabled.
- Latest code deployment ID: `fc4f3193d2d343e484081d12e49b07bc`.
  Initial deployment: `d2e16b1476e84448bad3c7fce2eef55c`. Adding the encrypted
  hash binding afterwards did not change the application source or static assets.
- Code: 57 ES modules, including the original entrypoint and SSR modules.
- Static assets: 343 manifest paths, 339 unique hashes, 35,022,200 bytes.
  Hashing and exclusions match the installed Wrangler implementation. A scoped
  upload-session JWT was used only in memory; credentials were not committed.
- DNS import already had the correct 12 records and DNS-only mail/sender
  records. The old apex nameserver rows were already absent. No correction was
  necessary. Exact rollback inventory:
  [DNS-BEFORE.json](cloudflare-2026-10-06/DNS-BEFORE.json).
- Cloudflare billing/token-management reads are unavailable to this connector.
  No subscription purchase or API token creation was attempted. The Free zone
  plan alone does not establish the Workers billing tier.
- Independent checks: all 27 public destinations returned 200 with a heading
  and footer; Team returned 404 and had no public links; the stale optimizer
  returned 404; anonymous Operations/Client requests redirected to Login.
  Mobile/desktop Home loaded its genuine logo and photographs without browser
  exceptions, failed requests or horizontal overflow.
- Careers currently renders its existing unavailable state because the private
  Supabase service key is absent. This is a known configuration dependency, not
  a completed vacancy-query verification.
- Evidence is in `/workspace/outputs/cloudflare-preview-2026-10-06/`.
- Matching Home screenshots from Cloudflare and Sites were pixel-identical at
  390×844 and 1440×1000 with settled/reduced motion. Browser checks at 320, 360,
  390, 768, 1024 and 1440 widths plus 844×390 landscape found no overflow;
  opening heroes filled the viewport and collapsed navigation hid the header
  Quote button. Rapid menu reversal and two-level Escape/focus return passed.

## Remaining dependencies and safe continuation

1. Securely add a modern Supabase **Secret API key** beginning `sb_secret_` as
   the value of `SUPABASE_SERVICE_ROLE_KEY` in this Worker's Variables and
   Secrets. The binding name is retained for compatibility; it does not require
   a deprecated JWT key. Copy the actual individual key from the project's
   **Publishable and secret API keys → Secret keys** section, not a documentation
   variable label or a JSON dictionary. The public publishable key is already
   configured. Keep legacy keys enabled for the existing Sites application and
   Supabase functions during migration.
   The user confirmed the original `ENQUIRY_HASH_SECRET` is unavailable. A new
   random 256-bit secret has therefore been installed only on the previously
   unconfigured Cloudflare origin, with the existing Sites secret preserved.
   This supersedes the earlier transfer-only dependency. The reviewed first-use
   boundary and retry behaviour are documented in
   [HASH-SECRET-TRANSITION.md](cloudflare-2026-10-06/HASH-SECRET-TRANSITION.md).
   Keep this binding stable; do not overwrite or regenerate it on redeployment.
2. Once both bindings exist, test Contact and Quote saving, idempotency/retries,
   staff access and both customer/staff email deliveries using the authorised
   test recipient `gerrardlewu@gmail.com`. Verify published vacancies and private
   PDF handling with isolated fixtures. Preserve the live notification scheduler.
3. Preserve the existing Sites auth settings while adding the required Cloudflare
   preview and eventual company-domain callback/reset URLs to Supabase's allowed
   redirect configuration. Auth management settings are not exposed by the
   currently connected Supabase tools; use the dashboard or a secure authorised
   management credential if needed. Do not use SQL to circumvent this.
4. Verify the Workers production billing tier and runtime limits in the account
   dashboard. Do not buy the unrelated zone Pro plan or silently upgrade billing.
5. After hosted functional checks pass, attach the company custom domains, set
   canonical/portal origins, and execute the documented registrar/DNS cutover.
   Keep all existing mail records and Resend selectors. Registrar nameserver
   changes require registrar access and are not performed by the Cloudflare
   connector. Opening the preview does not activate the company domain.

The user has been asked to add the modern backend key securely. Continue
independent checks while awaiting that configuration; keep domain cutover pending.

## Source and compatibility

- Approved public/portal baseline: Sites commit
  `173681afe94b16bf1708c0dc5431310e05a164f6`.
- Latest verified GitHub email work:
  `f872afb9e2c41fc84f018598806673badc5bed94`.
- The original Sites checkout and its pending changes are preserved.
- The release retains the newer Sites portal/authentication implementation.
  Only the email changes after GitHub commit `5661d61` were incorporated.
- The current document-only GitHub scheduler is retained. Public email delivery
  stays with the existing Supabase scheduler; no second email runner is enabled.
- The shared notification helper and its customer/retry/access tests are the
  approved working versions from the Sites checkout.
- No live Supabase migrations, functions, queues or settings were changed.
- The installed Supabase SDK supports modern secret API keys. The website's
  direct enquiry RPC now sends modern keys through `apikey` without treating
  them as JWTs; legacy keys retain their existing `apikey` and Bearer headers.
  The endpoint, payload, idempotency fingerprint and strict success/error
  contracts are unchanged. The new regression reproduced the old header failure
  before this change and now covers both key types and rejected credentials.
- All application page/layout files, route-owned photographs, hidden Team
  behaviour, legal copy, forms and motion are unchanged from Sites version 19.

## Standalone configuration

`wrangler.cloudflare.jsonc` configures `dynamic-solvents-public`, the existing
Worker entrypoint, `nodejs_compat`, the static `ASSETS` binding and observability.
The compatibility date remains 2026-10-01. Production domain routes are absent
until the preview has passed and the intended Cloudflare zone/account are known.

`DS_HOSTING_TARGET=cloudflare` selects this configuration and omits the Sites
metadata packaging plugin. The normal Sites build remains available.

Commands for the Linux Cloudflare build environment:

```sh
npm run build:cloudflare
npm run check:cloudflare-bundle
npm run deploy:cloudflare
```

Workers Builds must use `npm run build:cloudflare` as its build command and
`npm run deploy:cloudflare` as its deploy command. Configure the verified business
account explicitly through `CLOUDFLARE_ACCOUNT_ID` if the account is ambiguous.
The deploy command preserves runtime variables with `--keep-vars` and rejects a
bundle created with the normal Sites build configuration.

The bundle check verifies the Worker name, asset binding, generated entrypoint,
Supabase-only database/storage, external runtime settings and absence of local
environment files/credential material in deployed output.

The stale image-optimisation endpoint now requires both `ASSETS` and `IMAGES`.
The site continues to serve its approved responsive AVIF/WebP photographs
directly. No Cloudflare Images subscription is required.

## Required configuration before a hosted preview can pass

Copy the verified existing public values into runtime bindings:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `ENQUIRY_ORGANIZATION_ID`
- `NEXT_PUBLIC_SITE_URL`, matching the verified preview URL initially

Also set `NEXT_PUBLIC_*` values in the build environment where browser values
are embedded. Configure these server-only secrets through secure provider
settings, never source or chat:

- `SUPABASE_SERVICE_ROLE_KEY`: a modern individual `sb_secret_…` API key; pending
- `ENQUIRY_HASH_SECRET`: already installed for first use on Cloudflare

Sites reports its old server key and enquiry hash as masked secrets. Neither is
present in a local environment file. The server key can use the modern Supabase
replacement above. Since the user has no original hash record, the documented
first-use Cloudflare configuration is complete: Sites and historical fingerprints
remain unchanged, and existing strict database checks are retained. A historical
request UUID must not be replayed across origins. Missing backend-key configuration
still intentionally fails closed. Hosted persistence/delivery checks remain required
before moving traffic.

The email provider key and scheduler token stay in Supabase. Do not copy them
into the website Worker. Keep the verified sender `no-reply@dynamicsolvents.co.za`
and Reply-To/staff inbox `info@dynamicsolvents.co.za` unchanged.

The dedicated Supabase public email function can now read `NEXT_PUBLIC_PORTAL_URL`
from its environment, with the existing Sites origin as its default. Customer
email logos use the configured origin. These source changes are not deployed;
switch and redeploy the function only after the new website is reachable.

## Validation completed locally

- Standalone Cloudflare build: passed.
- Typecheck: passed.
- Lint: passed with nine pre-existing warnings and no errors.
- UI suite: 44 passed.
- Domain suite: 68 passed.
- Focused enquiry/customer-email/document-scheduler suite: 29 passed.
- Modern-key compatibility verification: 16 focused enquiry/worker/access tests
  and 9 enquiry/auth contract tests passed. Fresh typecheck and lint passed;
  lint retains the same nine pre-existing warnings. These use synthetic keys
  and do not establish acceptance of a real hosted credential.
- The modern-key release's fresh Cloudflare build, bundle check (485 files) and
  all 10 rendered tests passed. Its asset manifest is identical to the initial
  deployment, so all 343 existing asset paths were preserved. Post-deployment
  Home, Contact, Request a Quote and Careers each returned 200 with headings and
  footers; the four public runtime bindings and ASSETS remained configured.
- The encrypted `ENQUIRY_HASH_SECRET` binding is confirmed by name/type only.
  `SUPABASE_SERVICE_ROLE_KEY` is still absent at this checkpoint; no genuine
  Cloudflare submission or delivery success is claimed.
- Rendered suite against the standalone build: 10 passed, including all 27
  public destinations, legal pages, withheld Team and the asset-only optimiser
  regression.
- Bundle check: passed; 485 files inspected; no production domains attached.
- Wrangler deployment dry run: passed; 351 directory entries, with 343 asset
  manifest paths subsequently verified and uploaded;
  approximately 929 KiB gzip Worker upload. A dry run does not deploy.

The new image-binding regression was first run against the unmodified Worker
and reproduced its missing Images-binding failure. It passes with the guard.

Logs are in `/workspace/outputs/cloudflare-release-*-2026-10-05.log`.
Hosted public browser checks, anonymous protected-route redirects and DNS import
verification are now complete as recorded above. Hosted form persistence/delivery,
authenticated staff access, certificates and production-origin checks remain
pending.

## Remaining ordered actions

1. **Complete:** account/zone/nameserver/DNS access verified. Workers billing
   remains a dashboard verification; connector billing reads are denied.
2. **Complete:** exact DNS inventory saved. Imported records already correct;
   no DNS edits were required. Preserve current MX/SPF/DKIM/DMARC and registrar
   delegation.
3. **Partial:** release deployed to the real `workers.dev` hostname and public
   runtime values and first-use hash set. Add the modern backend API key securely
   and exact preview Auth callbacks while preserving existing entries. Keep company-domain
   attachment pending.
4. **Partial:** public browser/media and anonymous protected-route checks pass.
   Complete synthetic Contact/Quote persistence, idempotent retries, customer/staff
   delivery and authenticated/private-upload checks once secrets are available.
5. After preview acceptance, check DNSSEC and replace registrar nameservers with
   the exact Cloudflare-assigned pair. Registrar access is separate from the
   Cloudflare connection; follow the registrar's instructions if unavailable.
6. After the zone is Active, attach apex and www as Worker custom domains and
   record both `custom_domain: true` routes in `wrangler.cloudflare.jsonc`.
   Reconcile only conflicting apex/www web records, retaining every mail record.
7. Set the final build/runtime origin to `https://dynamicsolvents.co.za`;
   rebuild/deploy, configure the www-to-apex 301 with path/query preservation and
   enable HTTPS redirection after certificates are ready.
8. Update the Supabase Auth origin/callbacks and dedicated public email worker's
   portal/logo origin after the new host works. Keep old Sites access during the
   transition. Run production acceptance and confirm staff email still works.

## Rollback

Keep Sites v19 and the original DNS inventory. The current apex A value is
`66.96.147.106` and www points to the apex; verify these from the authoritative
inventory before cutover. Retain MX priority 30 `mx.ipage.com` and all associated
sending/authentication records. If rollback is needed, remove the newly attached
web custom domains/redirect and restore only the former web records. Do not
cancel the existing provider while its staff mailboxes remain active.

Zoho mailbox migration and any registrar transfer are separate from this web
migration and are not performed by this release.
