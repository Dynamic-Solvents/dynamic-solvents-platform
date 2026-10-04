# Public enquiry email activation — precise remaining gate

## Current result

Customer acknowledgement code, staff notices and a dedicated authenticated Supabase schedule are deployed. Automatic delivery remains blocked by the configured Resend key's sender-domain restriction. The schedule is deliberately paused; website submissions remain safely saved and queued.

The actual provider response, observed inside the deployed backend, is HTTP 403: `This API key is not authorized to send emails from dynamicsolvents.co.za`. Domain verification and EMAIL_FROM are correct. Connecting the organisation is no longer the blocker.

The user has been asked to create a Resend Sending access key restricted to dynamicsolvents.co.za and set its value directly in Supabase EMAIL_PROVIDER_API_KEY. Existing key restrictions cannot be changed by renaming a key. Do not request or print the credential in chat.

## Completed and verified

- Backend readiness was checked through a temporary token-protected, time-limited function. It returned only booleans, never secret values. The sender and provider credential are configured; the old general worker invoke secret and portal setting are absent.
- Provisioned a separate random public-email scheduling token inside the backend. Its plaintext stayed inside the backend and was stored in Supabase Vault. Source contains only its SHA-256 digest. Visitors cannot read Vault, provision the token or invoke the private scheduling function.
- Deployed process-public-enquiry-notifications with custom digest authentication; it calls only the customer and staff enquiry queues. The general careers, operations, escalation, reminder and invitation queues remain unchanged.
- Provider calls are paced at 600 ms intervals. Failures return status counts and coarse error classifications, not provider content or credentials. Existing stable idempotency keys, leases and retry limits remain intact.
- Installed pg_cron and pg_net. Job `ds-public-enquiry-notifications` runs every two minutes when active. Its command references a private function; the token is obtained from Vault internally and is not embedded in the cron command.
- Empty authenticated invocation returned HTTP 200. Real cron runs succeeded at 00:54 and 00:56 UTC; the latter reached the worker but returned HTTP 503 because Resend rejected all four sends with HTTP 403.
- Removed public enquiry sending from the existing GitHub general-worker cycle and its added customer step. Supabase is the sole intended automatic public-email scheduler. Other GitHub worker jobs and gates remain unchanged.
- Live mobile Contact and desktop Quote forms returned HTTP 201 and showed successful receipt. Contact's exact retry returned the same enquiry ID; conflicting retry returned HTTP 409. No duplicate outbox row was created.
- 15 focused notification/database tests, 68 domain tests, typecheck and focused ESLint passed.
- Missing/wrong scheduler tokens return HTTP 401; GET returns 405. The temporary setup endpoint was retired to a minimal HTTP 410 response and its temporary local authentication file was removed.
- Supabase security advisories show private deny-all outboxes as informational and existing unrelated account/client-function warnings. New provisioning/invocation RPCs and Vault are inaccessible to anon and authenticated roles.

## Deployment and source

Backend: qotohycjxlygzckpuhxv. Dedicated worker latest version 6, bundle 110dcc5faaa060f192ac96d5c7466246ada9a9dd6d9bad7c2d7e53e032871345. Setup function retired at version 3. Cron job ID 1, inactive. Credential name ds_public_enquiry_worker; no credential value is stored in this record.

Migration files: 20261004004900_public_enquiry_scheduler.sql, 20261004005250_activate_public_enquiry_schedule.sql and 20261004010117_pause_public_enquiry_schedule_until_sender_verified.sql. The pause supersedes initial activation until acceptance succeeds.

GitHub source updates are on Dynamic-Solvents/dynamic-solvents-platform/main. Site version 19 and its public access were unchanged; backend scheduling requires no frontend deployment.

## Safe continuation after key replacement

1. Confirm the new root-domain Sending access key has been saved in EMAIL_PROVIDER_API_KEY. Keep EMAIL_FROM=no-reply@dynamicsolvents.co.za. Do not create or replace other keys, and do not change authentication SMTP.
2. Inspect only the two labelled synthetic records below and public-email queue health. Keep the schedule paused during the first credential validation. Do not invoke the general process-notifications worker.
3. Make only these test rows due, without resetting their attempt counters or changing their idempotency keys. Invoke private.invoke_public_enquiry_worker() and inspect its corresponding net._http_response. Expect customer accepted=2 and staff accepted=2 with no failures (already-sent rows must remain excluded).
4. Confirm matching provider deliveries to the approved Gmail test inbox and info@dynamicsolvents.co.za. Inspect references and Reply-To, not merely provider acceptance. If a real mailbox bounces, record that specific failure before declaring staff delivery complete.
5. Enable only cron job ds-public-enquiry-notifications. Observe its next real cron/HTTP run and confirm sent rows are not resent. If necessary add a fresh labelled form test, taking account of the existing five-per-hour intake limit.
6. Remove only exact synthetic enquiry/customer/staff outbox records after acceptance. Preserve rate-limit/security records and any real enquiries. Update this result with safe request/run/provider IDs and delivery times.

Synthetic records currently retained for controlled retry:

- Contact enquiry 1e61e187-915c-4866-bc2c-afffac48da73; idempotency key 9d071f4d-3b19-416a-89d2-7e1bf41cac22.
- Quote enquiry ef6275b8-81a3-49ce-a35c-fcfbb5a41db1; idempotency key 11d472ca-5199-4827-bd33-6749c7c61d92.

Both are clearly labelled synthetic records using the previously approved Gmail recipient. No provider message was accepted or sent during these rejected scheduled/manual retries. Do not add role grants or weaken queue permissions to complete testing.

Evidence: docs/release/qa-public-email-activation-2026-10-04/LIVE-SUBMISSIONS.json and form success captures. Earlier independent template receipts are recorded in customer-confirmations-result-2026-10-04.md; they do not prove the configured worker key has root-domain sending permission.

Rollback: keep the named job inactive, or unschedule that named job. Existing public intake remains available and queued messages are retained. Do not remove the customer trigger/outbox, Vault credential or other business schedules merely to pause sending.
