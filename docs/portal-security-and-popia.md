# Portal security and POPIA deployment notes

This is an engineering control checklist, not legal advice. Dynamic Solvents must confirm its controller/operator roles, lawful basis, notices and retention schedule with its Information Officer or legal adviser before production.

## Identity and access

- Use mailbox-verified, passwordless email links for invited staff and client users. A verified email identity without an active internal or client membership receives no portal data.
- Keep internal organisations and client organisations separate. Clients receive only the client-safe shipment projection and explicitly shared, clean documents for their organisation.
- Require TOTP MFA for administrators, directors and operational roles with privileged write access. Do not treat email links, SMS or WhatsApp as sufficient MFA for privileged users.
- Give drivers short-lived, one-time phone or WhatsApp links bound to an active assignment. WhatsApp is a delivery channel, not an identity provider or MFA factor.
- Revoke sessions before disabling or deleting users. Keep access-token lifetime short and test offboarding in every release.
- Review memberships and duty/escalation assignments quarterly and immediately after staff changes.

## Application and data controls

- Keep production, staging and development in separate projects with separate credentials and synthetic data outside production.
- Store secrets in the deployment platform's encrypted secret store. Rotate Graph, Twilio and database credentials on a schedule and after any suspected exposure.
- Enforce server-side role checks on every write even though clients cannot write tables directly. Use immutable request IDs and idempotency keys for retries.
- Validate all request bodies, upload size, extension, MIME type and file signature. Quarantine and malware-scan documents before operational users can open them.
- Encrypt in transit, retain Supabase encryption at rest, use private buckets and short-lived signed URLs, and never include sensitive document contents in analytics or notification text.
- Rate-limit sign-in, email-webhook, upload, driver-link and acknowledgement endpoints. Verify email-provider and Twilio webhook authenticity and reject replays.
- Send operational alerts with the minimum necessary information. WhatsApp and email should link to the authenticated portal rather than contain shipping documents or personal data.

## POPIA operations

- Maintain a processing register describing staff identity data, driver phone numbers, shipment contacts, document contents, audit events, notification providers, purpose, lawful basis, storage region and retention period.
- Sign and retain current data-processing terms with Supabase, the selected email provider, Twilio and any OCR/AI provider. Record approved subprocessors and cross-border transfer safeguards.
- Define deletion/anonymisation periods by record class. Legal holds override scheduled deletion and must themselves be audited.
- Provide documented access, correction, objection, deletion and breach-response procedures. Export only the data authorised by the requester and preserve third-party confidentiality.
- Do not use production work orders to train image, OCR or language models. Confirm provider data-retention and model-training settings before enabling extraction.

## Resilience and incident readiness

- Enable point-in-time recovery or backups sufficient for the provisional RPO of 15 minutes. Run a documented restore exercise proving the provisional four-hour RTO before launch and at least twice yearly.
- Monitor unprocessed inbox events, shipments lacking active owners/deadlines, overdue acknowledgements, outbox backlog, dead-letter notifications, webhook failures and database capacity.
- Alert through an independent fallback path when the primary notification provider or worker is unhealthy.
- Preserve append-only audit and notification-attempt records. Corrections are new events, never edits to history.
- Maintain incident contacts, vendor escalation paths and a POPIA breach-assessment runbook. Record detection, containment, notification decisions, remediation and evidence.

## Production gate

Do not launch until all of the following are evidenced: invitation-only passwordless access; client-organisation isolation; privileged MFA; role and driver isolation tests; verified webhook signatures; upload quarantine/scanning; notification fallback; alert escalation exercise; backup restoration; security-advisor review; dependency and secret scanning; retention approval; vendor DPAs; privacy notice; PAIA/POPIA documentation; and named Information Officer ownership.
