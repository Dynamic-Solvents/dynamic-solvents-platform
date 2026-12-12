# Public site go-live and rollback runbook

Written 12 December 2026 against `main` at `fbac740`. Follow it top to bottom on the day. Every step says who does it, what to run or click, and how to know it worked.

**Who's who**

| Role | Who | Does |
| --- | --- | --- |
| Owner | You (Grand Regent) | Holds the Cloudflare and Supabase accounts, runs every deploy and rollback step |
| Business sign-off | Named by you before the day | Says yes to go live, and yes to the rollback trigger list below |
| Builder | Kaeelo (Codex) | Code changes in the "Before the day" list, one draft PR each |
| Reviewer | Claude | Reviews those PRs and this runbook |

Agents never deploy, change production values or touch vendor accounts (AGENTS.md rule 6).

## Where things stand today

- The live site at https://dynamicsolvents.co.za is the Cloudflare Worker `dynamic-solvents-public`. It was last deployed on **6 October 2026** from the `cloudflare-production` branch (app source `5f9d9b0`, records up to `7df4794`). Both domains are attached and `www` and `http` redirect to `https://dynamicsolvents.co.za`.
- `main` and `cloudflare-production` have split: `main` is 35 commits ahead and 24 behind. The 24 commits only on `cloudflare-production` hold the Cloudflare deploy setup, so **`main` cannot be deployed to Cloudflare yet**. See B1.
- Public enquiry emails are sent by a Supabase scheduled function, not by the website. Go-live doesn't touch it.

## Before the day (blockers)

Go-live can't start until B1 to B4 are done.

**B1. Bring the Cloudflare deploy setup onto `main` (Kaeelo, one draft PR).** Port these from `cloudflare-production`, adjusted to today's code:

1. `wrangler.cloudflare.jsonc` with both custom domains, `NEXT_PUBLIC_SITE_URL`, the `ASSETS` binding and observability. Add `"preview_urls": true` so a new version can be checked on its own URL before it takes any traffic.
2. The `DS_HOSTING_TARGET=cloudflare` switch in `vite.config.ts`, `scripts/check-cloudflare-bundle.mjs`, and the `build:cloudflare`, `check:cloudflare-bundle` and `deploy:cloudflare` scripts. Add an `upload:cloudflare` script that uploads a version without sending it traffic and keeps the values set in the dashboard.
3. The modern secret-key fix in `app/api/enquiries/route.ts` (`5f9d9b0`) with its test `tests/enquiry-api-keys.test.ts`. **Without it the Contact and Quote forms fail on the live key.**
4. The `/_vinext/image` guard that returns 404 when the `IMAGES` binding is missing. `main` throws instead.
5. State in the PR which signed-in pages work against the October database (see B2), and whether the 5-minute cron trigger ships. It stays inert while `ENQUIRY_CRON_ENABLED` is unset.

**B2. Decide what happens to the database (you).** `main` holds the new staff workspace, which needs 13 migrations from 4 to 6 December (`20261204135746` to `20261206000700`). Production's last recorded migrations are from 4 October. Two of the December ones can't be undone without restoring a backup (the role merge and dropping the old shipments tables).

- **Recommended: public site first.** Apply no migrations on go-live day. Keep every workspace switch off. Tell the one staff admin the workspace is paused until the staging pilot (M9) has passed. Then the app rollback below is a clean one-minute step.
- Or apply the migrations too. Only after the staging pilot has rehearsed them, with a tested backup, because undoing them means restoring that backup and losing anything written after it.

**B3. Release commit picked (Kaeelo, launch plan card M1).** One `main` commit that includes B1, with every check green.

**B4. Change window and sign-off (you).** Pick a quiet hour, name the business sign-off, and tell staff the time.

## Pre-flight (day before, about 30 minutes, you)

| # | Do | It worked when |
| --- | --- | --- |
| P1 | In GitHub → Actions, open the release commit from B3 | Lint, test and build; Dependency audit; db-reset; Static security and secret scanning; Verify locked dependencies; and CodeQL are all green |
| P2 | Cloudflare → Workers & Pages → `dynamic-solvents-public` → Deployments. Copy the **active version ID** into your notes as `ROLLBACK_VERSION` | You have an ID written down. This is what you go back to |
| P3 | Back up the database: Supabase → Database → Backups, or `supabase db dump --linked -f ds-backup-<date>.sql` and `supabase db dump --linked --data-only -f ds-data-<date>.sql` | Two files saved **outside the repo**, opened once to check they aren't empty |
| P4 | Cloudflare → the Worker → Settings → Variables and Secrets. Check these names exist (don't open or copy values): `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and secrets `SUPABASE_SERVICE_ROLE_KEY`, `ENQUIRY_HASH_SECRET` | All five are there. **Never regenerate `ENQUIRY_HASH_SECRET`** |
| P5 | Same screen: these must be missing or not `1`: `WORKSPACE_ACCESS_ENABLED` (server-only; leave unset to close staff and client access), `STAFF_WORKSPACE_ENABLED`, `DISPATCH_WORKSPACE_ENABLED`, `ENQUIRY_WORKSPACE_ENABLED`, `DIRECTOR_WORKSPACE_ENABLED`, `DRIVER_WORKSPACE_ENABLED`, `CLIENT_INVITATION_EMAIL_ENABLED`, `ENQUIRY_CRON_ENABLED` | None is `1` |
| P6 | Worker → Settings → Domains & Routes | `dynamicsolvents.co.za` and `www.dynamicsolvents.co.za` both listed, certificates active. Nothing in DNS changes on the day |
| P7 | On the machine you'll deploy from: `npx wrangler login`, then `npx wrangler whoami` | Shows the Cloudflare account that holds `dynamicsolvents.co.za` |
| P8 | Put the three `NEXT_PUBLIC_*` values in an ignored `.env.production.local` on that machine (copied from the dashboard) | The file exists and `git status` doesn't list it |

Don't redeploy any Supabase function from `main` on the day. The live email function is newer than the copy in `main`.

## Go-live (about 45 minutes, you)

**G1. Get the exact release.**

```sh
git fetch origin
git checkout <release-sha>
npm ci
```

Check: `git rev-parse HEAD` prints the release SHA.

**G2. Build and check the bundle.**

```sh
npm run build:cloudflare
npm run check:cloudflare-bundle
```

Check: both finish without errors and the bundle check passes.

**G3. Upload the new version without traffic.**

```sh
npm run upload:cloudflare
```

Check: it prints a new **Version ID** and a **preview URL**. Write both down as `NEW_VERSION`.

**G4. Smoke-test the preview URL.** Don't submit any form here.

```sh
BASE=<preview-url>
for p in / /services /industries /safety-compliance /about /company-profile /resources \
  /request-a-quote /contact /careers /faqs /legal/privacy /legal/terms /legal/cookies \
  /legal/popia /legal/accessibility; do
  printf '%s %s\n' "$(curl -s -o /dev/null -w '%{http_code}' "$BASE$p")" "$p"
done
for p in /operations /portal /client; do
  printf '%s %s\n' "$(curl -s -o /dev/null -w '%{http_code} -> %{redirect_url}' "$BASE$p")" "$p"
done
```

Check: every public page shows `200`, `/faqs` shows a redirect to the home page, and `/operations`, `/portal` and `/client` redirect to the sign-in page. Open the home page on your phone and laptop: logo, photos, menu and footer look right.

**G5. Send traffic to the new version.**

```sh
npx wrangler versions deploy <NEW_VERSION>@100% --name dynamic-solvents-public
```

Or in the dashboard: Deployments → Deploy version → pick `NEW_VERSION` at 100%. Note the time. From here, start a 30-minute watch.

**G6. Live checks (within 10 minutes).**

1. Run the G4 loop again with `BASE=https://dynamicsolvents.co.za`.
2. `curl -sI "http://www.dynamicsolvents.co.za/contact?x=1"` shows `301` to `https://dynamicsolvents.co.za/contact?x=1`.
3. Send one Quote from your phone, marked TEST, with your own email. You should see the success screen, then a customer receipt in your inbox and a staff notice at info@dynamicsolvents.co.za within about 5 minutes.
4. Careers shows its normal "no vacancies" message.

**G7. Sign-in and data scoping (you, as the staff admin).**

1. Sign in at `/login` and complete MFA.
2. With the recommended B2 choice, the new workspace is off. Confirm you see either the old operations page or a clear paused state, and never an error page that shows internal details.
3. Signed out, `/client` and `/portal` must send you to sign-in.
4. If a test client account exists, sign in as it and confirm it sees only its own organisation. If none exists, write "no client accounts in production".

**G8. Watch, then sign off (30 minutes).**

- Cloudflare → Worker → Observability: no rise in errors or 5xx responses.
- Supabase → the public email outbox: no failed or stuck rows.
- When both stay clean, the business sign-off says yes. Record the release SHA, `NEW_VERSION` and `ROLLBACK_VERSION` in `docs/release/` (Kaeelo can write it up) and tick the Staging and production boxes in `deployment-checklist.md`.

## Rollback

**Roll back straight away if any of these happen:**

- Any signed-in person sees another organisation's records or internal staff data. Roll back first, then end all sessions in Supabase → Authentication.
- Contact or Quote fails, or the TEST Quote's emails don't arrive within 10 minutes.
- Sign-in or MFA is broken.
- Any public page returns a 5xx, or the home page is visibly broken.
- Errors keep rising in Cloudflare Observability.

Don't try a fix while the site is live. Roll back, then fix on a branch.

**R1. Put the previous version back (about 1 minute).**

```sh
npx wrangler rollback <ROLLBACK_VERSION> --name dynamic-solvents-public --message "Go-live rollback: <reason>"
```

Or in the dashboard: Deployments → the previous version → Rollback.

Check: run the G4 loop against `https://dynamicsolvents.co.za` and load the Quote form. Secrets and domains weren't changed, so the old version picks them straight back up.

**R2. The database.**

- **Public site first (recommended):** no migrations ran, so there's nothing to undo.
- **If the December migrations were applied:** the October version doesn't work against the new schema. Rolling back means restoring the P3 backup together with the old version. Anything saved after the backup is lost, so export enquiries received since then first.

**R3. Never touch DNS for a rollback.** The domains stay attached to the same Worker.

**R4. Afterwards.** Tell staff the site is back on the earlier version. Check the enquiry outbox for anything received during the window and make sure each one was answered. Write a short note of what happened in `docs/release/`.

## Not covered here

Repository visibility. GitHub shows this repository as **public**, while `github-and-environments.md` and the deployment checklist say it must stay private. That's your call, and it doesn't block the deploy. While it stays public, keep account IDs, project references and any customer details out of commits.
