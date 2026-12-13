# Public site go-live and rollback runbook

Public-first release on the October database. Only the owner may perform the remote actions below. Keep IDs, authentication details, logs and evidence in the private release record.

**Who's who**

| Role | Who | Does |
| --- | --- | --- |
| Owner | You (Grand Regent) | Holds the Cloudflare and Supabase accounts, runs every deploy and rollback step |
| Business sign-off | Named by you before the day | Says yes to go live, and yes to the rollback trigger list below |
| Builder | Kaeelo (Codex) | Code changes in the "Before the day" list, one draft PR each |
| Reviewer | Claude | Reviews those PRs and this runbook |

Agents never deploy, change production values or touch vendor accounts (AGENTS.md rule 6).

## Before the day

**B1. Verify the build.** CI runs the normal Sites build and browser checks first. Then `npm run test:cloudflare` rebuilds the standalone Worker, checks its bundle and runs rendered and enquiry tests under Node. It adds no cron trigger. Keep the existing public email service and schedule untouched. Do not deploy triggers, change DNS or redeploy backend functions.

**B2. Public first.** Keep the October schema. The separate workspace-closure change must be included and verified before release. Individual workspace flags alone do not close access. Defer the December migrations. Confirm the existing Contact and Quote RPC accepts five arguments including the server-supplied organisation. Keep `ENQUIRY_ORGANIZATION_ID` set throughout October operation and rollback.

For a later migration, first rehearse with synthetic data and a timed restore. Pause intake and drain in-flight requests before changing either contract. Verify the target lineage and the four-argument RPC, remove `ENQUIRY_ORGANIZATION_ID` in that same maintenance window, and verify the matching Worker version and routing before reopening. Never serve traffic across mismatched versions. If any step fails, keep intake paused and restore the matching database, Worker and binding set together. Do not retry failed requests against a different tenant.

**B3. Pick the release.** Require green checks on the exact combined commit and an isolated Worker smoke test with the October compatibility date. The locked local runtime currently rejects `2026-10-01`. Node tests do not exercise that runtime. Keep the date and lockfile fixed pending a reviewed compatible runner.

**B4. Change window and sign-off (you).** Pick a quiet hour, name the business sign-off, and tell staff the time.

## Pre-flight (day before, about 30 minutes, you)

| # | Do | It worked when |
| --- | --- | --- |
| P1 | Review the B3 commit in GitHub Actions | Quality including Cloudflare, dependency audit, database resets, source security and dependency policy are all green |
| P2 | Cloudflare → Workers & Pages → `dynamic-solvents-public` → Deployments. Copy the **active version ID** into your notes as `ROLLBACK_VERSION` | You have an ID written down. This is what you go back to |
| P3 | Verify a recoverable backup and record the rollback owner | Recovery point and restore rehearsal accepted privately |
| P4 | Record the current version’s binding **names and types only** using the checks below | Existing October routing and protected bindings confirmed by the owner |
| P5 | Same screen: these must be missing or not `1`: `WORKSPACE_ACCESS_ENABLED` (server-only; leave unset to close staff and client access, including careers administration and vacancy writes), `STAFF_WORKSPACE_ENABLED`, `DISPATCH_WORKSPACE_ENABLED`, `ENQUIRY_WORKSPACE_ENABLED`, `DIRECTOR_WORKSPACE_ENABLED`, `DRIVER_WORKSPACE_ENABLED`, `CLIENT_INVITATION_EMAIL_ENABLED`, `ENQUIRY_CRON_ENABLED` | None is `1` |
| P6 | Worker → Settings → Domains & Routes | `dynamicsolvents.co.za` and `www.dynamicsolvents.co.za` both listed, certificates active. Nothing in DNS changes on the day |
| P7 | Use the locked CLI in an approved private owner session after G1 | Correct account and Worker confirmed privately |
| P8 | Verify build inputs, preview protection and synthetic rehearsal | No runtime secrets in the build, no production test traffic |

### Binding check at P4 and after every action

Compare the selected version and active deployment against the private P4 inventory. In the dashboard inspect only binding names and types. Never reveal values, dump environment variables, print configuration responses or paste CLI output into shared logs.

- Plain text variables include `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. The bundle explicitly sets the canonical site URL. Verify its public origin through generated metadata in isolation.
- Require `ENQUIRY_ORGANIZATION_ID` with its existing October binding type and the separately approved closure configuration. Check `SUPABASE_SERVICE_ROLE_KEY` and `ENQUIRY_HASH_SECRET` remain secrets. Never regenerate the hash secret. Verify `ASSETS` is an assets binding. Compare the remaining names and types too.
- Confirm the expected traffic allocation, unchanged domains, absence of Worker cron triggers and unchanged backend email scheduling. If the candidate's bindings cannot be verified independently of the active version, stop. Metadata cannot prove secret values. Use existing health signals and isolated synthetic checks.

## Owner execution

**G1. Prepare a clean checkout.** Use a trusted machine without inherited local overrides, secret files or deployment credentials during the build. Supply only reviewed public build inputs. Set `RELEASE_SHA` to B3 in the private session.

```sh
git fetch origin
git checkout --detach "${RELEASE_SHA:?set reviewed release commit}"
npm ci
test "$(git rev-parse HEAD)" = "$RELEASE_SHA"
test "$(node -p 'require("./node_modules/wrangler/package.json").version')" = 4.131.0
```

**G2. Rehearse locally.** Stop on any failure. The two npm release wrappers deliberately require dry-run mode.

```sh
npm run test:cloudflare
npm run upload:cloudflare -- --dry-run
npm run deploy:cloudflare -- --dry-run
```

Use only an isolated, access-controlled test host with synthetic accounts, fake mail and no production bindings or provider access. Verify public pages, canonical links, FAQ redirect to the homepage, assets and both form paths including retry. Confirm the closure response for every protected page and API with signed-out and synthetic signed-in sessions. No authenticated workspace route may be available.

For comparison, before the separate closure guard, signed-out `/operations` redirects to `/login?next=/operations`. `/client` redirects to `/portal`, then `/portal/invitation`. The login page renders. These are underlying routes, not the closure acceptance criteria. The October database does not support the new staff role query or client projections.

**G3. Owner only, upload with zero traffic.** Before uploading, confirm the exact Worker, the rollback version and existing protection for all applicable workers.dev and Version URLs. [Version URLs](https://developers.cloudflare.com/workers/versions-and-deployments/version-urls/) can be public and share the version’s resources. Require owner-only Access or equivalent verified restrictions before exposing a candidate. Stop if unavailable. Upload does not establish protection or update triggers.

Use the same verified build and local Wrangler 4.131.0 in the private authenticated session. [Wrangler commands](https://developers.cloudflare.com/workers/wrangler/commands/workers/) distinguish retaining dashboard variables with `--keep-vars` from inheriting unchanged secrets. Do not pass secrets, variable overrides or a secrets file. Do not run a direct deploy.

```sh
./node_modules/.bin/wrangler versions upload --config dist/server/wrangler.json --name dynamic-solvents-public --keep-vars
```

Or run the same upload from GitHub: Actions → **Upload public release (no traffic)** → Run workflow on `main` with the full release commit. It builds that commit with no runtime secrets, checks the manifest, uploads with `--keep-vars` and confirms live traffic did not move. It reads `CLOUDFLARE_API_TOKEN` (Account → Workers Scripts → Edit, this account only) and `CLOUDFLARE_ACCOUNT_ID` from the `cloudflare-upload` environment, limited to `main`. It never deploys.

**G4. Hold at zero.** Record the returned version privately as `NEW_VERSION`. Confirm the old version still receives 100% and repeat the binding check on both. Confirm the protected URL is associated with the candidate through dashboard metadata. Do not send test requests, forms or sign-ins to the live domains or a production-bound Version URL. Complete all browser and mail-sink checks in isolated QA. If any gate is uncertain, leave traffic unchanged.

**G5. Owner only, promote after sign-off.** Confirm `NEW_VERSION` matches G4 and `ROLLBACK_VERSION` still matches P2. Run only after explicit business approval.

```sh
./node_modules/.bin/wrangler versions deploy "${NEW_VERSION:?set verified version}@100%" --config dist/server/wrangler.json --name dynamic-solvents-public
```

**G6. Validate and watch for 30 minutes.** Confirm the promoted version has 100% and repeat the binding check. Use passive, aggregate health signals only. Check error rates, existing redirect monitoring, access denials, enquiry acceptance and email queue age and failures. No production smoke traffic. Record results privately. Escalate unknowns before sign-off.

## Rollback

Stop and roll back on unplanned workspace access, binding drift, broken public pages, intake failure, rising errors or failed delivery. Follow the incident process for any access or privacy event. If still at zero traffic, withhold promotion and confirm the previous allocation.

**Owner only after promotion.** Verify the P2 version is compatible with the unchanged October database and the approved access restrictions are in place for rollback. If restoring it would reopen the workspace, hold access closed through the approved contingency before routing traffic. Agree that contingency before G3.

```sh
./node_modules/.bin/wrangler rollback "${ROLLBACK_VERSION:?set verified prior version}" --config dist/server/wrangler.json --name dynamic-solvents-public
```

Confirm the prior version serves 100%, repeat the binding check and passive monitoring, and reconcile outstanding enquiries without resending accepted notifications. No database, DNS or scheduler changes belong to this rollback. Record the decision privately.

## Not covered here

Repository visibility. GitHub shows this repository as **public**, while `github-and-environments.md` and the deployment checklist say it must stay private. That's your call, and it doesn't block the deploy. While it stays public, keep account IDs, project references and any customer details out of commits.
