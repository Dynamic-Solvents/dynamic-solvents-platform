# Deployment checklist

## Release readiness

- [x] Resolve the dependency-audit blockers (9 December 2026, public launch PR). The earlier high-severity `image-size` and `esbuild` advisories no longer appear. Non-breaking fixes and two pins for the coverage tool (`test-exclude` → `glob` 14.0.9, `minimatch` 11.0.12) cut the full audit from 15 moderate findings to 3, and runtime dependencies audit clean. The 3 left (`vinext` → `@vercel/og` → `satori`) only matter for on-the-fly OG images, which this codebase never imports (no `next/og` or `ImageResponse`); the fix is a major `vinext` upgrade, left for a dedicated branch.
- [ ] Upgrade the GitHub organisation plan or approve an equivalent protected-review control for the private repository. GitHub currently rejects the requested private-repository branch ruleset with HTTP 403; do not make the repository public as a workaround.
- [x] Dynamic Solvents has approved factual copy, legal pages, contact details, services, claims, imagery, and logo use. Owner approval was recorded 9 December 2026 in the build session; the illustrative generated imagery, including the branded trucks, is approved for use as-is.
- [x] Privacy notice, website terms, cookie notice/consent behaviour, PAIA manual or access link, POPIA contact details, and accessibility statement have legal approval. The owner signed off on 9 December 2026. The cookie notice, its footer Cookie settings control and the storage table the policy describes are restored in the new design, so the published text matches the site; the preview disclaimer is removed.
- [ ] `npm ci`, lint, tests, coverage gate, production build, dependency audit, and CodeQL checks pass on the release commit.
- [ ] Desktop and mobile visual review covers navigation, header/footer logos, legal links, forms, videos, image crops, keyboard use, contrast, and reduced motion.
- [ ] No secret, personal information, customer record, or real shipment document is present in Git history, build artifacts, logs, fixtures, or browser bundles.

## Portal readiness

- [ ] Invitation-only passwordless access, privileged-role TOTP MFA, session revocation and staff/client offboarding are verified.
- [ ] Every role is tested against allowed and denied actions; clients see only their organisation's safe projection and drivers see only active assigned jobs.
- [ ] Readiness cannot be confirmed without source evidence, deadline, timezone, primary/backup owner, pickup task, and escalation policy.
- [ ] Fifteen-minute acknowledgement escalation is exercised end to end through in-app, email, and WhatsApp sandbox channels.
- [ ] Notification failures, untriaged inbox items, missing owners, unknown deadlines, stalled workers, and provider outages surface as actionable exceptions.
- [ ] Duplicate emails/uploads, malicious or oversized uploads, OCR uncertainty, manual overrides, evidence-required closure, and audit-event immutability are tested.
- [ ] Backup restoration meets the approved RPO/RTO in a timed staging exercise.

## Staging and production

- [ ] Apply database migrations and storage policies in staging; record forward and rollback commands.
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
