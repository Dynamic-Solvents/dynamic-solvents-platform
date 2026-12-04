# Deployment checklist

## Release readiness

- [x] The local `npm audit --audit-level=high` check reported zero vulnerabilities on 24 September 2026. Repeat it against the release lockfile before publication.
- [ ] Upgrade the GitHub organisation plan or approve an equivalent protected-review control for the private repository. GitHub currently rejects the requested private-repository branch ruleset with HTTP 403; do not make the repository public as a workaround.
- [ ] Dynamic Solvents has approved factual copy, legal pages, contact details, services, claims, imagery, and logo use.
- [ ] Privacy notice, website terms, cookie notice/consent behaviour, PAIA manual or access link, POPIA contact details, and accessibility statement have legal approval.
- [ ] `npm ci`, lint, tests, coverage gate, production build, dependency audit, and CodeQL checks pass on the release commit.
- [ ] Desktop and mobile visual review covers navigation, header/footer logos, legal links, forms, videos, image crops, keyboard use, contrast, and reduced motion.
- [ ] No secret, personal information, customer record, or real shipment document is present in Git history, build artifacts, logs, fixtures, or browser bundles.

## Portal readiness

- [ ] Invitation-only email and password setup, email-authenticated recovery, privileged-role TOTP MFA, session revocation and staff/client/external offboarding are verified on the deployed version.
- [ ] Every role is tested against allowed and denied actions; clients see only their organisation's safe projection and drivers see only active assigned jobs.
- [ ] Readiness cannot be confirmed without source evidence, deadline, timezone, primary/backup owner, pickup task, and escalation policy.
- [ ] Fifteen-minute acknowledgement escalation is exercised through the implemented in-app and email paths. Keep WhatsApp unavailable until its provider, permission, delivery and recovery paths are separately approved.
- [ ] Notification failures, untriaged inbox items, missing owners, unknown deadlines, stalled workers, and provider outages surface as actionable exceptions.
- [ ] Duplicate emails/uploads, malicious or oversized uploads, OCR uncertainty, manual overrides, evidence-required closure, and audit-event immutability are tested.
- [ ] Backup restoration meets the approved RPO/RTO in a timed staging exercise.

## Staging and production

- [ ] Replay the ordered migration chain, including the separate subcontractor enum migration, and verify storage policies in isolated staging. Record forward and rollback commands.
- [ ] Run smoke tests with synthetic import and export shipments, including deadline breach and escalation scenarios.
- [ ] Confirm production domain, TLS, DNS, CSP/security headers, rate limits, authorised origins, short-lived file URLs, monitoring, and alert ownership.
- [ ] Take a pre-release backup and confirm the previous application artifact remains deployable.
- [ ] Obtain production approval from the business owner and technical owner.
- [ ] Deploy during the agreed change window, then run public quote/contact and private portal smoke tests.
- [ ] Monitor authentication, intake, notification-outbox health, failed sends, overdue acknowledgements, errors, latency, and Core Web Vitals.

## Rollback and follow-up

- [ ] Roll back when authentication, authorisation, shipment state, notification delivery, or document access is incorrect; do not continue on a partially working safety control.
- [ ] Restore the previous application artifact, roll back only reversible migrations, and disable affected integrations if needed.
- [ ] Notify operational owners of any manual fallback procedure and record affected shipments.
- [ ] Complete a post-deployment review, resolve alerts, rotate temporary credentials, and record evidence for the release.
