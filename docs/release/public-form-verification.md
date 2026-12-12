# Public form launch checks

Hold launch until the owner verifies the widget and Careers counter. No secrets or real binding values belong in source, build variables, screenshots or logs.

## Runtime bindings

- Supply the public widget key as TURNSTILE_SITE_KEY and a Worker secret named TURNSTILE_SECRET_KEY. Only the former is served by GET /api/turnstile. Restrict the widget to the actual site hostnames. Use separate test credentials for isolated previews.
- Keep ENQUIRY_HASH_SECRET stable and private. Rotation changes rate keys. On Workers only CF-Connecting-IP is accepted. Leave PUBLIC_FORM_INGRESS unset. Only a non-Cloudflare origin behind an authenticated proxy that overwrites X-Forwarded-For with one address may set it to trusted-proxy. Block direct access to that origin.
- Preserve existing Supabase bindings and the server-owned ENQUIRY_ORGANIZATION_ID for the October five-argument RPC. The command stores the enquiry and queues notifications before delivery. Remove the organisation binding only during the coordinated later schema cutover.
- **QUESTION** — approve a SQLite-backed Durable Object namespace for the exported CareerLimit class with a CAREER_LIMIT binding? October has no standalone limiter command. This draft makes no configuration or migration changes. Owner-reviewed class registration and binding are required before release. Until bound, verified applications fail closed with 503 before CV upload.
- Contact and Quote share the existing rolling five per hour. Careers has its own rolling five per address with identical HMAC derivation. It reserves before vacancy lookup, upload or application command. Downstream failures consume capacity. Only timestamps are stored in each counter and cleared after an idle hour.

## Acceptance and rollback

1. Run npm run test:cloudflare and node tests/public-forms-worker.mjs using an October-compatible local workerd. The harness uses fake bindings, a local counter and intercepted outbound requests. The fake enquiry RPC verifies stable keys and 429 propagation. Hosted database behavior requires separate evidence.
2. On a protected isolated preview verify script-src and frame-src allow https://challenges.cloudflare.com. Test phone width and keyboard navigation. Check hostname and action matching. Missing, expired, rejected and wrong-action tokens must return 403 before writes. Retry with a fresh token.
3. Use only synthetic data and a fake mail sink. Test five accepted attempts then 429 per bucket, concurrent Careers requests and no sixth upload. Confirm private storage and notification order. Never exercise production forms for rehearsal.
4. If checks fail, keep intake paused. The owner restores the previous reviewed Worker and matching bindings together. Do not remove verification to restore availability.

Turnstile does not prove control of a supplied address. Confirmations remain enabled and can reach a third party. Monitor complaints and delivery volume. Decide separately whether to verify addresses.

See [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [Turnstile CSP](https://developers.cloudflare.com/turnstile/reference/content-security-policy/), [visitor IP headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/) and [Durable Object registration](https://developers.cloudflare.com/durable-objects/reference/durable-objects-migrations/).
