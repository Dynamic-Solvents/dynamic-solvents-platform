# Current launch status — company domain live

The zone is ACTIVE and the registrar delegation is verified. Both Worker custom
domains are attached. HTTPS, canonical redirects, Contact/Quote saving and all
four customer/staff test email deliveries passed. The Supabase Site URL and six
redirect entries were already confirmed in the user screenshot. No further DNS,
API-key or hash-secret copying is required.

Actual signed-in staff/MFA/private-file checks and the Workers billing tier remain
unverified; these account checks are not being claimed as passed.
See [PRODUCTION-CUTOVER.md](PRODUCTION-CUTOVER.md).

**Historical checklist below:** completed registrar, domain and Auth setup steps
are retained for reference, not repeated action requests.

---

# Cloudflare launch: remaining account actions

Verified on 6 October 2026 (Africa/Johannesburg). The application is already
deployed at https://dynamic-solvents-public.dynamic-solvents.workers.dev/.
Contact and Quote saving, retry behaviour and the four scheduled customer/staff
test deliveries passed. Both private Worker bindings are configured; no more
API keys or hash secrets need to be copied.

Latest progress: the user's Supabase screenshot confirms all six exact preview
and company-domain redirect entries below. It also shows **Site URL** already
set to `https://dynamicsolvents.co.za`. Do not ask the user to repeat that setup.
The GoDaddy screenshot identifies Cloudflare as the DNS provider; the registrar
change is reported as saved. Cloudflare still reports **Pending**, and
both Google and Cloudflare public resolvers still return the former GoDaddy
nameserver pair. A fresh Cloudflare activation check was requested successfully
(HTTP 200). All 12 imported DNS records still match the saved inventory. Do not
add apex NS records or repeat the registrar change while it propagates. The
redirect setup is confirmed from the supplied screenshot; the connector still
cannot independently read Auth URL configuration. Staff-session and Workers
billing verification remain unconfirmed. A fresh HTTP check returns the old
"New website coming soon" page at the company domain and the approved Home at
the Workers preview. The apex A record still points to `66.96.147.106`; no Worker
custom domains or zone routes are attached. Changing Supabase Site URL configures
authentication redirects; changing nameservers delegates DNS management. Neither
operation automatically replaces the existing website origin.

This checklist supplements
[the migration checkpoint](../cloudflare-migration-2026-10-05.md). Existing
migration and deployment authorisation remains in effect. Do not repeat design,
email-sender or deployment approval requests.

## What Codex can complete

The Cloudflare connection can deploy the existing application, attach the apex
and www custom domains after zone activation, preserve the mail DNS records,
configure HTTPS and the www-to-apex redirect, update the application origin,
update public enquiry email links and logo origin, and verify the finished
deployment. Keep the existing Sites deployment available for rollback.

The available Supabase tools do not expose Auth URL configuration. The available
registrar tools do not change nameservers. Cloudflare subscription reads are
denied. Codex does not control the user's authenticated browser or MFA session.
These are the reasons for the account actions below; they are not new approval
requirements.

## 1. Add Supabase redirect URLs

**Complete from the user's screenshot.** The instructions below are retained
for reference, not another action request.

1. Sign into the Dynamic Solvents project and open
   https://supabase.com/dashboard/project/qotohycjxlygzckpuhxv/auth/url-configuration.
2. Under **Redirect URLs**, choose **Add URL** and add each missing URL below.
   Retain all existing Sites entries. Save the changes.

```text
https://dynamic-solvents-public.dynamic-solvents.workers.dev/login
https://dynamic-solvents-public.dynamic-solvents.workers.dev/auth/callback
https://dynamic-solvents-public.dynamic-solvents.workers.dev/auth/confirm
https://dynamicsolvents.co.za/login
https://dynamicsolvents.co.za/auth/callback
https://dynamicsolvents.co.za/auth/confirm
```

3. The user has already set **Site URL** to `https://dynamicsolvents.co.za`.
   This is the intended final Auth origin. Finish the separate Cloudflare domain
   connection before treating company-domain authentication journeys as verified.

The password-reset and client-invitation code requests `/login`. The code
exchange and scanner-safe invitation confirmation routes are `/auth/callback`
and `/auth/confirm`. Their following redirects to setup/reset screens are
application redirects, not additional Supabase allow-list requests.

Reference: https://supabase.com/docs/guides/auth/redirect-urls.

## 2. Check a legitimate staff session

1. Open https://dynamic-solvents-public.dynamic-solvents.workers.dev/login.
2. Sign in with the existing `gerrardlewu@gmail.com` account and its usual
   password. Complete the existing authenticator/MFA step.
3. Open
   https://dynamic-solvents-public.dynamic-solvents.workers.dev/operations/enquiries.
4. Confirm that the protected enquiry inbox opens without an access or loading
   error. Report the outcome; do not send passwords, recovery links or MFA codes.

Read-only verification found this account exists, has an active administrator
membership in the correct organisation and has one verified MFA factor. That
does not substitute for a successful browser session. The synthetic test
enquiries were deliberately removed, so their absence is expected.

## 3. Verify the Workers subscription

1. Open https://dash.cloudflare.com/96cd418b32bd2e7f95b59c2bab8d7512.
2. Choose **Manage Account → Billing → Subscriptions** and check the Workers
   subscription. If needed, check the Workers plan shown under **Workers & Pages**.
3. Report whether Workers is **Free** or **Paid**. The website zone's Free plan
   is a different setting and does not establish the Workers subscription.

For production, Workers Paid is recommended for the server-rendered site and
portals. The current published minimum is **US$5 per account per month**, plus
usage above the included allowance and applicable taxes. If already active,
no purchase is needed. If Free, report that before purchasing or continuing the
domain cutover; a subscription change is the account holder's billing choice.

The account-settings API returns `default_usage_model: standard`; this alone
does not prove an active paid subscription. No billing change has been made.
The September 2026 bundle-size change permits a 64 MiB uncompressed bundle on
both plans; code size alone is not a reason to buy a paid plan.

Reference: https://developers.cloudflare.com/workers/platform/pricing/.

## 4. Change registrar nameservers after steps 1–3 are verified

The zone is still **Pending**. Public DNS still reports
`ns55.domaincontrol.com` and `ns56.domaincontrol.com`. The earlier registrar
screen was GoDaddy; this action belongs at the domain registrar, not the
Network Solutions mailbox/hosting screen and not Cloudflare's DNS-record editor.

For the GoDaddy registrar screen:

1. Sign into the **Domain Portfolio** at https://dcc.godaddy.com/control/portfolio.
2. Select **dynamicsolvents.co.za → DNS → Nameservers**.
3. Choose **I'll use my own nameservers**.
4. Replace the existing pair with exactly:

```text
cass.ns.cloudflare.com
charles.ns.cloudflare.com
```

5. Choose **Save**, then **Continue**, and complete any account verification.
6. Tell Codex the change has been saved. Codex will check authoritative DNS and
   Cloudflare activation. Propagation can take up to 48 hours; an immediate
   pending result does not mean the saved change failed.

The 12 imported Cloudflare DNS records were rechecked against the saved rollback
inventory and are unchanged. Apex A `66.96.147.106` and www-to-apex CNAME are
already DNS-only, keeping the old origin in place until the Worker is attached.
MX priority 30 `mx.ipage.com`, SPF, DKIM, DMARC and sender records remain intact
and DNS-only. No DNS edits were required in this check. The public DS response
contains no DNSSEC delegation. Codex will recheck these immediately before and
after the cutover.

References:
https://www.godaddy.com/help/change-my-domain-nameservers-664 and
https://developers.cloudflare.com/dns/zone-setups/full-setup/setup/.

## 5. Verify the final Auth origin after Codex confirms the company domain works

Codex first attaches both custom domains, sets the application's canonical
origin, completes HTTPS/redirect and runtime checks, and updates public enquiry
email links. Then:

1. Reopen the Supabase URL Configuration page from step 1.
2. Verify that the already configured **Site URL** remains
   `https://dynamicsolvents.co.za`. Retain the exact company-domain redirects and
   the existing Sites entries during transition. No repeat configuration is needed.
3. Sign in at https://dynamicsolvents.co.za/login, complete MFA and open the
   protected enquiry inbox again. Report any failure.

Codex finishes the production checks and records any remaining authenticated
workflow limitations accurately. No account keys need to be sent in chat.

## Existing mail and deferred work

Do not cancel Network Solutions while its nine mailboxes are still in use.
Nameserver activation does not migrate those mailboxes. Zoho mailbox migration
and any registrar transfer are separate work. The website's tested customer
acknowledgements and staff notices continue to use
`no-reply@dynamicsolvents.co.za`; staff notices and customer Reply-To use
`info@dynamicsolvents.co.za`.
