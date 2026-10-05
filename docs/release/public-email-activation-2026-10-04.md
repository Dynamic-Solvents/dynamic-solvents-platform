# Public enquiry email activation — completed

## Current result

The root-domain sender key is corrected. The deployed worker successfully delivered Contact and Quote customer acknowledgements to the approved Gmail test inbox and both staff notices to info@dynamicsolvents.co.za. Provider receipts verify delivered status, sender no-reply@dynamicsolvents.co.za, Reply-To info@dynamicsolvents.co.za and matching enquiry references.

The public-email schedule is active every two minutes. Backend request 7 returned HTTP 200 with customer accepted=2, staff accepted=2 and zero failures. The automatic run at 01:14 UTC (run ID 3, HTTP request 8) also returned HTTP 200 with no claims or sends, confirming the already-sent rows were not resent.

The previous key restriction produced HTTP 403 and was resolved by the user's key replacement. No plaintext key was obtained or saved in this workspace. The schedule was paused during that failure and resumed only after delivered receipts were verified.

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

Backend: qotohycjxlygzckpuhxv. Dedicated worker latest version 7, bundle 110dcc5faaa060f192ac96d5c7466246ada9a9dd6d9bad7c2d7e53e032871345. Setup function retired at version 3. Cron job ID 1, active every two minutes. Credential name ds_public_enquiry_worker; no credential value is stored in this record.

Migration files: 20261004004900_public_enquiry_scheduler.sql, 20261004005250_activate_public_enquiry_schedule.sql and 20261004010117_pause_public_enquiry_schedule_until_sender_verified.sql. Resume migration 20261004011250_resume_public_enquiry_schedule_after_sender_verification.sql supersedes the earlier pause after actual delivery acceptance.

GitHub source updates are on Dynamic-Solvents/dynamic-solvents-platform/main. Site version 19 and its public access were unchanged; backend scheduling requires no frontend deployment.

## Delivery receipts

Backend request 7 delivered all four messages at 01:11 UTC:

- Contact customer: 01a10477-38c7-7e70-8f47-a39e6c7f4bd1.
- Quote customer: 01a10477-3b12-76d2-915f-47c9e75d6ffb.
- Contact staff: 01a10477-3d68-7a2a-b6ef-51e154a3a813.
- Quote staff: 01a10477-3fc2-7ad8-a63e-9adcca36b9f7.

The two original labelled synthetic enquiries and their customer/staff outbox rows were removed after delivery and the duplicate-exclusion check. Guarded cleanup required exact IDs, idempotency keys, synthetic name and sent states. Zero original test enquiries remain; rate-limit/security records and real enquiries were preserved.

A fresh real Contact form submission, 4e236f07-2018-4636-ad8c-d30f378716e4, was saved at 01:16:09 UTC and picked up automatically at 01:18 UTC (cron run 5, HTTP request 10). Customer accepted=1 and staff accepted=1, with zero failures and one attempt per notice. No manual worker invocation or connector send was used for this submission.

Both corresponding provider messages were delivered and their sender, Reply-To, recipient and reference checked:

- Scheduled customer receipt: 01a1047d-44ae-744e-8964-55d257fa23e5.
- Scheduled staff receipt: 01a1047d-46f8-722c-ab64-c7fecd3c5b8c.

This final labelled enquiry and its two sent outbox rows were removed with exact ID/idempotency/name/sent-state guards. Final verification confirms zero remaining synthetic enquiries, zero pending/processing/failed public-email queue rows, and the schedule active. Rate-limit/security records and real submissions were preserved.

## Operations and rollback

Customer confirmations go to the submitted email address. Staff notices go to info@dynamicsolvents.co.za and contain a reference and a protected portal link. Replies go to info@dynamicsolvents.co.za. Direct email/phone/WhatsApp links retain their normal behavior. The cadence is two minutes, with bounded retry backoff on temporary failures; it is not an immediate-delivery SLA.

Only process-public-enquiry-notifications is scheduled for public emails. The general process-notifications worker and other business queues are not newly activated. Keep the existing credential in EMAIL_PROVIDER_API_KEY permitted for the root domain. For rotation, replace it privately and repeat a controlled delivery check before removing a prior key used elsewhere. Authentication SMTP is separate.

Health checks use the named cron job, cron.job_run_details, net._http_response and status counts in the two private outboxes. Monitor failed/dead_letter counts without dumping customer content or secrets. A cron run enqueues an HTTP request; verify the corresponding HTTP response and queue result as well as cron status.

Evidence: docs/release/qa-public-email-activation-2026-10-04/FINAL-VALIDATION.json, DELIVERY-RECEIPTS.json, LIVE-SUBMISSIONS.json, SCHEDULED-SUBMISSION.json and form success captures. Earlier independent template receipts are recorded in customer-confirmations-result-2026-10-04.md; they do not prove the configured worker key has root-domain sending permission.

Rollback: keep the named job inactive, or unschedule that named job. Existing public intake remains available and queued messages are retained. Do not remove the customer trigger/outbox, Vault credential or other business schedules merely to pause sending.
