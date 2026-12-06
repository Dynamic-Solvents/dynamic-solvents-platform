# Supabase notification worker runtime

`process-notifications` is a single bounded Supabase Edge Function for career acknowledgements, operations alerts, enquiry notices, and critical alert escalation. It is **not deployed or scheduled by this change**. Each invocation claims at most four items from each email queue and escalates at most four critical alerts. Each provider call has an eight second timeout, below the existing five minute database leases. Queues continue independently when one claim or send fails.

## Deployment prerequisites

1. Apply and verify the ordered migrations in this checkout, including the enquiry, invitation, and triage migrations, to an approved isolated project before production review. The function reports `claimFailed` and HTTP 503 when a queue RPC is missing. Do not enable the schedule with a missing queue contract.
2. Review the on-duty roster, backup members, absence coverage, email sender verification, and portal URL. The operations worker looks up an active membership in the same organization and reads its current Auth email immediately before a send. Escalation uses the existing database RPC and does not acknowledge an alert.
3. Configure these Edge Function secrets in the approved project: `EMAIL_PROVIDER_API_KEY` (Resend), `EMAIL_FROM` (a verified mailbox at `notify.dynamicsolvents.co.za`), `NEXT_PUBLIC_PORTAL_URL` (HTTPS origin), and `WORKER_INVOKE_SECRET` (at least 32 random characters). Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` as default server-side secrets. Never place these in browser variables, logs, source control, or a public Cron definition.
4. Deploy the function with its checked-in `supabase/config.toml`. That file sets `verify_jwt=false` only for this function. The handler requires a dedicated `x-worker-secret` header and validates it before creating the service-role client. The secret is an invocation credential, separate from the service-role database credential. A caller with the invocation secret can trigger bounded delivery, so restrict Vault access to the scheduling operator and rotate it if exposed.

The existing queue RPCs are granted to `service_role` only. This function needs that role for claim/finish RPCs and current Auth email lookup. Dedicated database credentials narrower than `service_role` would need new grants and a separate Auth lookup mechanism; do not use a publishable key as a replacement. The only external provider payload is the recipient address and fixed notice text. Enquiry subject, message, name, and contact details stay in the protected database.

## Disabled scheduling template

The following is a **template only**. It has no effect until an authorized operator supplies values and executes it in the approved project. Store the same invocation secret in Supabase Vault and Edge Function secrets. Do not store a service-role key in Vault for invocation.

```sql
-- Run only after deployment, migration checks, sender verification, and approval.
-- Replace placeholders with approved values; do not commit the filled version.
select vault.create_secret('https://PROJECT_REF.supabase.co', 'notification_worker_project_url');
select vault.create_secret('RANDOM_WORKER_INVOKE_SECRET', 'notification_worker_invoke_secret');

select cron.schedule(
  'process-notifications-every-minute',
  '* * * * *',
  $$
    select net.http_post(
      url := (select decrypted_secret from vault.decrypted_secrets where name = 'notification_worker_project_url') || '/functions/v1/process-notifications',
      headers := jsonb_build_object(
        'content-type', 'application/json',
        'x-worker-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'notification_worker_invoke_secret')
      ),
      body := '{}'::jsonb
    );
  $$
);
```

Enable `pg_cron` and `pg_net` through the approved database change process if absent. Verify Vault reads are limited to administrators and the database scheduling role. Unschedule with `select cron.unschedule('process-notifications-every-minute');` if response errors or dead letters rise. Review `cron.job_run_details`, `net._http_response`, queue statuses, and the function's count-only response. The response contains `accepted`, `failed`, `finishFailed`, and `claimFailed` counters without addresses or payloads. HTTP 503 signals any queue failure; a provider outage should lead to exponential retry or dead letter through the existing finish RPCs.

Resend HTTP 2xx means **provider acceptance**, recorded as `sent` by current RPCs. It does not prove delivery to a mailbox, and it never acknowledges an operations alert. The operations RPC leaves `delivered_at` null. A signed provider webhook and delivery receipt processing are a separate later change. Retried sends reuse the queue's stable idempotency key (`career-ack-<application id>`, the existing operations outbox key, or `enquiry-<enquiry id>`), including after an uncertain timeout or lost finish lease.

Current Supabase guidance: [securing Edge Functions](https://supabase.com/docs/guides/functions/auth), [scheduling Edge Functions](https://supabase.com/docs/guides/functions/schedule-functions), and [Edge Function secrets](https://supabase.com/docs/guides/functions/secrets).
