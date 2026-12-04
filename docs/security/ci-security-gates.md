# CI security gates for the private repository

GitHub CodeQL upload and native Dependency Review require GitHub Code Security
on this repository. We use checks that are available on private GitHub runners
without enabling that product, making the repository public, or provisioning a scanner key.

- **Dependency policy** verifies npm registry origins and integrity metadata,
  validates the locked install without package scripts, and fails the build
  for high or critical advisories anywhere in the lockfile, including dev
  dependencies. The only origin exception is a child bundled inside an
  explicitly listed, integrity-checked parent tarball. Install and audit
  use an isolated copy of the committed manifests, without project npm
  configuration, and explicitly send inventory only to the npm registry.
- **Secret scanning** uses the pinned, SHA-256-verified Gitleaks CLI on the
  raw tracked Git blobs (without export filters) and all introduced pull
  request commits. Matches are
  redacted. Inline ignore comments and repository ignore-file overrides are
  disabled. The only explicit exceptions are exact idempotency-UUID matches
  in named QA/test files and the named SHA-256 verifier in scheduler config.
  That verifier is compared to a hash of the supplied bearer credential; it
  is not the bearer credential. Do not add or broaden exceptions without review.
- **Static application scanning** runs pinned Semgrep Community Edition with
  a pinned set of community JS, browser, and React rules and local rule
  fixtures. It blocks findings and tool failures. Rules guard against
  sensitive browser-exposed names and client imports of the privileged
  Supabase API. Targeting does not read Git ignores; repository Semgrep
  ignore files fail the gate. The documented source paths and Semgrep's
  built-in language and file limits still apply. Scans run in the GitHub
  runner, with metrics disabled and no
  scan results uploaded to a third-party service.
- **Database permissions** are verified separately by the Supabase reset job
  with synthetic identities: own-client reads, cross-client isolation,
  revocation, audited staff writes, and safe legacy backfill.

Checks use read-only repository access and do not use production credentials.
Review modifications to workflow files, security rules, and exceptions in the
same way as application authorization changes. The architecture branch is
not protected by a server-side required-review rule. Treat exact-head CI
and independent owner-delegated review of gate changes as separate
merge requirements; a PR can modify its own workflow and cannot prove
the integrity of that workflow by a passing result alone.
Before any deployment, verify
the environment supplies the intended bare HTTPS site origin via
NEXT_PUBLIC_SITE_URL (loopback is only permitted in development or tests
on the matching loopback request). Confirm that the existing secret-bearing
workers environment is limited to trusted deployment branches, and keep
service-role and sender credentials in server settings only. Follow the private security reporting process if a raw
credential is found: revoke or rotate it, then investigate who could use it.

These are automated guardrails, not a penetration test or a guarantee that
access controls are correct. Static analysis does not provide all CodeQL data
flow capabilities; secret scanning does not audit all historic branches
or hosted secrets, and the database checks do not touch production.
The Semgrep package version is pinned; its PyPI artifact and transitive
dependencies are not hash-locked. Keep
manual review of API permissions, redirects, tenant boundaries and release
settings as a separate launch criterion.
