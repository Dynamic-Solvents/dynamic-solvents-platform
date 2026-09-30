# Background worker rollout

The `Background workers` GitHub Actions workflow makes one bounded pass through the enquiry and career email queues, operations email and escalation, three evidence scanners, source report extraction, and queue health every hour at minute 13 UTC. A maintainer can run `workflow_dispatch` for recovery. GitHub schedules may be delayed or dropped; this is best-effort processing, not a guaranteed 15-minute escalation service. Keep the staffed phone escalation procedure active for critical alerts.

## Before enabling

1. Apply `20260923020000_enquiry_workers.sql` after the existing migrations on the approved backend. Do not run the worker before the migration. Confirm the protected `/operations/enquiries` inbox with a permitted staff account and deny an unauthenticated or client session.
2. Verify `dynamicsolvents.co.za` in Resend and approve `info@dynamicsolvents.co.za` for outbound transactional mail. Do not set `RESEND_SENDER_VERIFIED=true` until a synthetic send succeeds.
3. In the private GitHub repository, create the `workers` environment. Set secrets `SUPABASE_SERVICE_ROLE_KEY` and `EMAIL_PROVIDER_API_KEY`. Set variables `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_PORTAL_URL` to the approved backend and HTTPS portal. The service key and email key must never be repository variables or committed files.
4. The Dynamic-Solvents GitHub organisation already has a $0 Actions product budget with `prevent_further_usage=true` (checked 23 September 2026). Reconfirm this setting and check the organisation's current included allowance and other Actions usage before enabling. Do not permit paid overage. The hourly workflow itself does not enforce the billing cap.
5. Confirm the Phase 4 duty roster, backup owners, absences, and staffed phone path. Set repository variables `RESEND_SENDER_VERIFIED=true` and `WORKERS_ENABLED=true` only after all checks pass. The workflow runs on the default branch; publishing the workflow there is a separate repository action.

## Staging verification

- Run the workflow manually against an approved staging backend with synthetic enquiry and career submissions, one operations alert, one clean and one rejected upload in each scanner queue, and a source report. Confirm Resend acceptance, inbox access, staged report review, and queue transitions. Provider acceptance is not proof of delivery or alert acknowledgement.
- Simulate a provider failure, worker restart, expired lease, missed hourly run, and duty handover. Confirm retries, dead letters, recovery, phone escalation, and alert ownership. Keep the workflow disabled against production until those checks pass.
- Review Actions output for failed jobs. `monitor:worker-queues` emits only aggregate stale and dead-letter counts; it exits unsuccessfully when work is older than two hours or a recent escalation issue exists. Review failed runs and queue counts at least daily. Do not print submission content, addresses, source text, secrets, or private file paths.

If the Actions budget stops runs, turn off the affected automated feature, use manual dispatch only when allowance is available, and use the staffed phone process for urgent alerts. Resume only after queue health and a recovery run pass. The public enquiry and career acceptance messages describe durable queueing; they do not promise delivery time. Do not mark the portal operationally released until the separate Phase 6 readiness gates pass.
