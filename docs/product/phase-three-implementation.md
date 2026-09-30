# Phase 3 — careers administration

Local implementation, 22 September 2026. Covers R09 and the core of A11. This module is separate from transport jobs and does not publish applicant data through public or driver APIs.

## Workflow

- An administrator or director with an active membership and AAL2 session opens `/operations/careers`, creates a draft, edits it and publishes, closes or archives it. Database version checks reject stale commands. Publication and closure take effect on the next request because public careers pages render dynamically and the listing API revalidates every response.
- The public listing reads `published_career_vacancies`, a projection containing only vacancy fields. An expired closing date removes the vacancy. A direct closed link shows a closed state.
- Applicants submit contact details and a PDF CV (5 MB maximum) with consent. The server checks the file signature and size, uploads to a private `career-cvs` bucket and invokes a database command. That command locks the vacancy row, rejects closure/expiry races and creates an application plus acknowledgement outbox record in one transaction. A failed command removes the uploaded object.
- CVs remain quarantined until the trusted ClamAV scanner records a clean result. Admin downloads are blocked before then. Staff can move applicants through received, reviewing, shortlisted, declined and hired; there are no automated hiring decisions.
- A trusted scheduled acknowledgement process claims rows with leases, sends via Resend with a stable idempotency key, and records sent or retry state. Failed sends back off and eventually enter `dead_letter` for manual attention. A provider acceptance is only an email send, not proof of delivery.

## Setup and release gate

1. Apply `20260922130000_careers.sql` to an approved Supabase environment after the preceding migrations. Keep `SUPABASE_SERVICE_ROLE_KEY`, `EMAIL_PROVIDER_API_KEY` and `CLAMSCAN_PATH` server-side. `EMAIL_FROM` must be an approved sender.
2. On an approved trusted machine with current ClamAV signatures, schedule `npm run scan:careers` frequently enough for the desired review time. Schedule `npm run send:career-acknowledgements` with the same cadence. Neither script is invoked by a public route. Configure monitoring for failed runs and `career_email_outbox.dead_letter` records.
3. Verify a hosted admin AAL2 session, publish/edit/close flow, fresh public listing and closed-link response; submit a synthetic application with a harmless PDF, scan it, retrieve it as admin, confirm unauthorised users cannot retrieve it, and exercise a provider failure/retry. Do not use real applicant details for this check.
4. Obtain the separate release approval before deploying the migration, scheduling workers, configuring the email provider or accepting real applications.

Local checks: `node --import tsx --test tests/careers.test.ts`, `npm run typecheck`, `npm run lint` and `npm run build` passed. The database test uses PGlite platform fixtures; it does not prove a hosted Storage bucket, ClamAV installation, email provider or scheduled run.
