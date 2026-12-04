# CI security gates for the private repository

GitHub CodeQL upload and native Dependency Review require GitHub Code Security
on this repository. We use checks that are available on private GitHub runners
without enabling that product, making the repository public, or provisioning a scanner key.

- **Dependency policy** verifies npm registry origins and integrity metadata,
  validates the locked install without package scripts, and fails the build
  for high or critical advisories anywhere in the lockfile, including dev
  dependencies. The only origin exception is a child bundled inside an
  explicitly listed, integrity-checked parent tarball. npm audit sends the
  locked package inventory to the configured registry.
- **Secret scanning** uses the pinned, SHA-256-verified Gitleaks CLI on the
  tracked snapshot and all introduced pull request commits. Matches are
  redacted. Inline ignore comments and repository ignore-file overrides are
  disabled. The only explicit exceptions are exact idempotency-UUID matches
  in named QA/test files and the named SHA-256 verifier in scheduler config.
  That verifier is compared to a hash of the supplied bearer credential; it
  is not the bearer credential. Do not add or broaden exceptions without review.
- **Static application scanning** runs pinned Semgrep Community Edition with
  a pinned set of community JS, browser, and React rules and local rule
  fixtures. It blocks findings and tool failures. Rules guard against
  sensitive browser-exposed names and client imports of the privileged
  Supabase API. Scans run in the GitHub runner, with metrics disabled and no
  scan results uploaded to a third-party service.
- **Database permissions** are verified separately by the Supabase reset job
  with synthetic identities: own-client reads, cross-client isolation,
  revocation, audited staff writes, and safe legacy backfill.

Checks use read-only repository access and do not use production credentials.
Review modifications to workflow files, security rules, and exceptions in the
same way as application authorization changes. Before any deployment, verify
the environment supplies the intended bare HTTPS site origin via
NEXT_PUBLIC_SITE_URL and keep service-role and sender credentials in server
secret settings only. Follow the private security reporting process if a raw
credential is found: revoke or rotate it, then investigate who could use it.

These are automated guardrails, not a penetration test or a guarantee that
access controls are correct. Static analysis does not provide all CodeQL data
flow capabilities; secret scanning does not audit all historic branches
or hosted secrets, and the database checks do not touch production. Keep
manual review of API permissions, redirects, tenant boundaries and release
settings as a separate launch criterion.
