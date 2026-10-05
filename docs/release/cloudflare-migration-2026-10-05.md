# Standalone Cloudflare release — 5 October 2026

## Current status

The release is prepared locally on `cloudflare-production` in
`/workspace/dynamic-solvents-cloudflare-release`. Cloudflare deployment and DNS
changes have **not** occurred. The live Sites deployment remains public version
19, at https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site/.

The user authorised the Cloudflare migration and confirmed connecting Cloudflare
to Dynamic Solvents. The running session still exposes no Cloudflare tools;
plugin discovery returned no matching plugin. No Cloudflare CLI authentication
is configured in the workspace. This is an access limitation, not a request for
another migration approval.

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

- `SUPABASE_SERVICE_ROLE_KEY`
- The **existing exact** `ENQUIRY_HASH_SECRET`

Sites reports those two settings as masked secrets. Neither is present in a
local environment file. The enquiry hash secret must be transferred from its
existing secure record; do not silently generate a replacement because existing
idempotency fingerprints depend on it. Resolve this before accepting preview
submissions or moving traffic. Missing bindings intentionally fail closed.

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
- Rendered suite against the standalone build: 10 passed, including all 27
  public destinations, legal pages, withheld Team and the asset-only optimiser
  regression.
- Bundle check: passed; 485 files inspected; no production domains attached.
- Wrangler deployment dry run: passed; 351 static asset files;
  approximately 929 KiB gzip Worker upload. A dry run does not deploy.

The new image-binding regression was first run against the unmodified Worker
and reproduced its missing Images-binding failure. It passes with the guard.

Logs are in `/workspace/outputs/cloudflare-release-*-2026-10-05.log`.
Hosted browser checks, form persistence/delivery, staff access, DNS import
verification, certificates and production-origin checks remain unverified.

## Remaining ordered actions

1. Refresh access to the connected Cloudflare account; read the real account,
   zone, assigned nameservers, Workers plan and complete DNS records.
2. Save the DNS inventory. Correct only the imported records identified during
   review: mail/verification CNAMEs DNS-only, old web records DNS-only during
   preparation, and remove imported old apex NS rows from the Cloudflare zone.
   Preserve the existing MX/SPF/DKIM/DMARC and the registrar's current nameservers.
3. Deploy this release to its actual `workers.dev` hostname with the required
   runtime/build values and secrets. Keep company-domain attachment out of this
   preview. Add exact preview Auth callbacks while preserving existing entries.
4. Verify the real browser preview, media, protected routes, synthetic Contact
   and Quote persistence, idempotent retries and customer/staff delivery.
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
