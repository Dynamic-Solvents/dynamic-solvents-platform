# Public form launch checks

Hold launch until the owner verifies the widget and Careers counter. No secrets or real binding values belong in source, build variables, screenshots or logs.

## Runtime bindings

- Supply the public widget key as TURNSTILE_SITE_KEY and a Worker secret named TURNSTILE_SECRET_KEY. Only the former is served by GET /api/turnstile. Restrict the widget to the actual site hostnames. Use separate test credentials for isolated previews.
- Keep ENQUIRY_HASH_SECRET stable and private. Rotation changes rate keys. On Workers only CF-Connecting-IP is accepted. Leave PUBLIC_FORM_INGRESS unset. Only a non-Cloudflare origin behind an authenticated proxy that overwrites X-Forwarded-For with one address may set it to trusted-proxy. Block direct access to that origin.
- Preserve existing Supabase bindings and the server-owned ENQUIRY_ORGANIZATION_ID for the October five-argument RPC. The command stores the enquiry and queues notifications before delivery. Remove the organisation binding only during the coordinated later schema cutover.
- Contact and Quote share the existing rolling five per hour. Careers has its own rolling five per address with identical HMAC derivation. It reserves before vacancy lookup, upload or application command. Downstream failures consume capacity. Only timestamps are stored in each counter and cleared after an idle hour.

## Private limiter rollout and rollback

The public Worker references the private Worker's SQLite-backed CareerLimit class through the external CAREER_LIMIT binding. Until bound, verified applications fail closed with 503 before upload. The private Worker has no routes, workers.dev endpoint, version URLs, mail credentials or Supabase bindings. Only that Worker owns class registration. The public release must have no class lifecycle changes.

### Offline checks

From the reviewed commit and locked dependencies with Wrangler 4.131.0, run the following locally without credentials. Use an October-compatible workerd for the synthetic split-Worker rehearsal. The locked September runtime cannot serve the configured date. Neither dry run proves hosted registration or access.

```sh
npm run test:cloudflare
node tests/public-forms-worker.mjs
./node_modules/.bin/wrangler deploy --config wrangler.career-limit.jsonc --name dynamic-solvents-career-limit --dry-run
./node_modules/.bin/wrangler versions upload --config dist/server/wrangler.json --name dynamic-solvents-public --keep-vars --dry-run
```

### Owner-only actions after separate release approval

1. Confirm account, reviewed commit and private name. Stop if an unrelated Worker owns that name. Record the serving public version as ROLLBACK_VERSION and note existing binding names and types privately. Confirm SQLite quota headroom and applicable plan. Free-tier limits can interrupt intake. Each accepted attempt can consume multiple writes and cleanup also uses quota.
2. Review the initial SQLite class registration. Deploy only the route-free private Worker. Confirm the class exists and routes, workers.dev and version URLs are disabled. If it already exists, review the current class and compatibility before any update.

```sh
./node_modules/.bin/wrangler deploy --config wrangler.career-limit.jsonc --name dynamic-solvents-career-limit
```

3. Before upload, verify restricted version URL access and the exact public manifest, including the external script name, both domains, no cron and no migrations. Preserve October bindings per the runbook. A public version URL can share live resources. Do not send test requests to it. Rehearse only on an isolated equivalent with separate synthetic resources. Stop if isolation or access is unverified.

```sh
./node_modules/.bin/wrangler versions upload --config dist/server/wrangler.json --name dynamic-solvents-public --keep-vars
```

4. Leave traffic unchanged until acceptance passes. Compare binding names and types, including secrets, with the inventory without printing values. Confirm CAREER_LIMIT targets the private Worker. Set NEW_VERSION to the verified upload. Only the owner may promote.

```sh
./node_modules/.bin/wrangler versions deploy "${NEW_VERSION:?set verified upload}@100%" --config dist/server/wrangler.json --name dynamic-solvents-public
```

5. After promotion verify traffic, binding names and types, closed workspace and passive error counts. If rollback is needed, pause intake and confirm the previous version keeps workspace access closed. The owner restores that public version and its matching bindings. Preserve the private namespace and counters. Never delete or recreate the class for rollback. Recheck the serving version, traffic and bindings before resuming.

```sh
./node_modules/.bin/wrangler rollback "${ROLLBACK_VERSION:?set verified previous version}" --config dist/server/wrangler.json --name dynamic-solvents-public
```

## Synthetic acceptance

1. Run npm run test:cloudflare and node tests/public-forms-worker.mjs using an October-compatible local workerd. The harness uses fake bindings, a local counter and intercepted outbound requests. The fake enquiry RPC verifies stable keys and 429 propagation. Hosted database behavior requires separate evidence.
2. On a protected isolated preview verify script-src and frame-src allow https://challenges.cloudflare.com. Test keyboard navigation and resize from 320px to 390px and back. Contact, Quote and Careers should display one compact widget below 300px available width and one flexible widget otherwise. Check hostname and action matching. Missing, expired, rejected and wrong-action tokens must return 403 before writes. Retry with a fresh token.
3. Use only synthetic data and a fake mail sink. Test five accepted attempts then 429 per bucket, concurrent Careers requests and no sixth upload. Confirm private storage and notification order. Never exercise production forms for rehearsal.

Turnstile does not prove control of a supplied address. Confirmations remain enabled and can reach a third party. Monitor complaints and delivery volume. Decide separately whether to verify addresses.

See [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [Turnstile CSP](https://developers.cloudflare.com/turnstile/reference/content-security-policy/), [visitor IP headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/) and [Durable Object registration](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/).
