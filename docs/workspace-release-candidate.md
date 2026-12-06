# Dynamic Solvents — historical version 27 release review

> Superseded on 18 October 2026. Published baseline is version 28 (`f09a5169ebb07898744c62764d3a326eac89c978`). Current local candidate and open release gates are recorded in [workspace-completion-review.md](workspace-completion-review.md) and [workspace-requirements.json](workspace-requirements.json). Counts and authorisation statements below describe the historical candidate only.

Prepared for owner review; timezone Africa/Johannesburg. Authorization is pending. No source commit/push, hosted migration, runtime secret change, worker activation, email send or publication was performed.

Target: `appgprj_6a52571252248191ae1882054fb6d504`, [Dynamic Solvents](https://dynamic-solvents-logistics.gerrardlewu.chatgpt.site). Hosted version remains **27**. Preserve the public marketing-site audience; workspace data remains protected by Supabase identity, active membership, company/assignment scope and required MFA.

## What is implemented

| Role | Workspace and controls in this candidate |
|---|---|
| Administrator | Access overview; people/organisations; Administrator-only user invitations/revocation; fleet/administration; partner verification and contact lifecycle; operational preparation; shared inbox. Cannot approve outsourcing. |
| Director | Leadership reports; recorded accepted partner commitments by currency; exclusive exact-revision outsourcing approval/rejection/change requests; operational/partner visibility; shared inbox. No user-administration grants. |
| Coordinator | Work queue and shipment context; client/public booking queues; versioned review/decline and accepted-shipment handover; movement readiness, evidence review and dispatch; outsourcing preparation; shared inbox. Cannot grant platform access or approve outsourcing. |
| Driver | Assigned movement cards; branded responsive task/reporting screen; authoritative next-stop progress when available; optional cargo classification/quantities; offline drafts, submission queue and recovery; personal inbox. No commercial or company-wide access. |
| Client | All company-published shipments and updates; searchable, paged shipment/booking/document history; booking requests and review messages; approved documents; personal read state over the shared company feed. No internal notes, rates, staff administration or raw source records. |

Partners remain company/contact records, not platform users. Director approval, frozen formal offer, named partner response, readiness, scoped execution access and dispatch are separate gates. Changes revoke stale capabilities and require fresh review. Client receivables and subcontractor payables remain separate; no automatic payment or accounting is introduced.

Route geography and trade/customs process are separate. Quantified cargo supports packages, pallets, containers, kg, tonnes, litres and units. Declared UN numbers require dangerous-goods evidence even without a handling checkbox. Legacy unknown classification/quantities are not invented. Pre-execution classification amendments are versioned, require a reason, clear readiness and invalidate affected outsourcing approvals/links; existing active assignments must first be resolved.

Shared inbox reading never acknowledges a critical alert or approves work. Critical alerts remain a separate destination. Email intentions commit with publication/review/assignment events. Messages contain an authenticated workspace link, excluding shipment contents and commercial terms; recipients and access are checked again before sending. Provider receipt, inbox delivery, staff acknowledgement and partner acceptance are separate facts. Body hashes, leases, stable provider keys, bounded attempts and a 23-hour uncertainty cutoff govern retries. Withdrawing a source link also withdraws its shared client file.

## Verification evidence

- Integrated domain run: **208 passed, zero failed, zero skipped**, including the real PostgreSQL retry test. A final extra source-withdrawal regression was subsequently added; the full six-test email boundary file passes, including that regression.
- UI/source contract suite: **54 passed**.
- Built public/login server HTML: **13 passed**. These are server-render checks, not browser/device evidence.
- Final type check and production build: passed. Existing Vinext route-classification/config warnings remain.
- Scoped ESLint over **119 changed source/test files**: passed. Final diff whitespace check: passed.
- New worker entry points: Deno checks passed. Real worker handlers returned expected method/authentication rejections without external requests or server ports.
- Isolated PostgreSQL 17: **42 operational migrations** applied with a transaction boundary per file; concurrent identical booking review returned one result plus its durable replay. Separate concurrent job/invitation transaction checks passed.
- Focused regulated cargo tests: four passed. Focused email boundary tests: six passed. Intercepted provider tests send no actual email.
- Independent read-only review found two issues (UN-number readiness and concurrent booking replay); both were fixed and regression-tested.

The local PostgreSQL platform fixture represents Auth/Storage schemas and excludes historical scheduling migrations. Its historical duplicate `enquiries.payload_fingerprint` declaration is reconciled only in the test baseline. This is not a production database clone or a live migration rehearsal. The nine new rollout files themselves execute unchanged.

## Unverified release gates

Authenticated browser/device comparison against the ten approved PC/mobile role images remains blocked: no supported Browser tool is available. The Product Design image-to-code skill says, “If source capture, prototype capture, or visual comparison is blocked, stop. `design-qa.md` must say `final result: blocked`.” This report is source/release preparation, not a visual acceptance pass or a claim of pilot readiness. A delegated unsupported browser fixture was stopped; its screenshots/results are excluded from release evidence.

12ui authenticated and generated an inbox image, but rejected both package conversions and a single-image admission attempt with a concurrent-conversion limit. No converted code was returned. The inbox was implemented within existing application components using that image as guidance under the user's broad implementation authority; exact image fidelity is unverified. The generated draft's extra sidebar/search controls were not introduced.

Actual sender/inbox delivery, production Edge invocation and five-role authenticated acceptance remain unverified. Existing hosted worker credentials must be checked through the approved secret manager without exposing or rotating them incidentally.

## Changes requiring owner authorization

1. Commit and push the reviewed source through the retained Sites source workflow. Do not independently push GitHub `main`; its head is an ancestor of this checkout, not a conflicting newer Site source. Preserve unrelated source history.
2. Apply only the nine new database files listed below, in order, each as its own committed migration. Do not run a blind `supabase db push`: historical hosted migration timestamps differ from the retained local baseline.
3. Provision missing configuration and deploy the two reviewed worker functions. Do not start delivery schedules until configuration, gates and queued recipients are reviewed.
4. Build/package the exact pushed commit through the Sites source helper, save its version and deploy to the existing public Site. Keep commit/version/archive identifiers together and preserve the current audience.
5. Perform controlled authenticated acceptance across the five roles and partner scopes. Actual test emails require authorization; client data must not be used as test fixtures.

### Database order

1. `20261017120000_canonical_director_role.sql` — commit the enum addition before the next file.
2. `20261017120100_canonical_workspace_access.sql`
3. `20261017200000_outsourcing_proposals.sql`
4. `20261017200100_outsourcing_offer_lifecycle.sql`
5. `20261017203847_partner_contact_controls.sql`
6. `20261017204112_workspace_notification_inbox.sql`
7. `20261017211345_cargo_trade_classification.sql`
8. `20261017211718_client_booking_review.sql`
9. `20261017211900_workspace_update_email_delivery.sql`

Read-only production preflight: one active Administrator, no pending staff invitations, no active legacy partner tasks, and no Director enum/outsourcing/inbox additions yet. Recheck immediately before activation because this is a point-in-time observation. No role remapping is currently needed. Abort on newly discovered legacy conflicts rather than infer permissions.

### Configuration and workers

Site server: `NEXT_PUBLIC_PORTAL_URL` must be the canonical HTTPS origin with no path; `OUTSOURCING_LINK_SECRET` must be a new cryptographically random 32-byte lowercase hex secret. Keep it identical in the trusted outsourcing worker and stable while deliveries are pending. Neither private secret may use `NEXT_PUBLIC_`.

Workers: Supabase service configuration, `EMAIL_PROVIDER_API_KEY`, verified `EMAIL_FROM`, canonical `NEXT_PUBLIC_PORTAL_URL`, and `WORKER_INVOKE_SECRET`. `process-outsourcing-notifications` additionally needs `OUTSOURCING_LINK_SECRET`. Preserve any existing invocation secret used by other deployed workers; do not rotate a shared secret merely to activate this release. The Sites environment currently declares neither the new portal-origin setting nor the new link-signing secret. Supabase worker secret values were not inspected.

Deploy `process-outsourcing-notifications` and `process-workspace-updates`. Both accept POST only, require the trusted `x-worker-secret` gate before privileged client creation and use `verify_jwt=false` paired with that explicit gate. No browser-triggered send endpoint is added. A trusted scheduler should invoke bounded passes about once per minute after approval. Exact cron/secret-manager activation is an environment step, not silently enabled by these migrations.

Trusted manual equivalents, only after authorization: `npm run send:outsourcing-notifications` and `npm run send:workspace-updates`. Their `-- --help` modes do not send. Do not add email sending to the document-worker cycle.

## Recovery and release records

Keep version 27 available as the last known hosted version. Prefer fixing forward after additive schema changes. Rolling application code back does not undo invitations, publications or provider-accepted mail. Stop new delivery invocations first during an incident; do not blindly retry review-state deliveries or rotate link keys. Preserve audit/receipt/history rows and reconcile uncertain provider outcomes before explicit revoke/reissue.

The local review snapshot under `outputs/release-candidate/` records source/build/migration hashes and check evidence. It is not a source-pushed Sites publication archive. Final native packaging must happen from the authorized exact commit; changes after review require fresh relevant checks and an updated snapshot.
