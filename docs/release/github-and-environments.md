# GitHub and environment setup

On 7 September 2026, the user selected the Dynamic-Solvents organisation and authorised the private repository. `origin` is now https://github.com/Dynamic-Solvents/dynamic-solvents-platform and the existing `sites` remote is preserved. The repository was created private; creation did not push the current worktree or deploy the site.

Development, staging and production GitHub environment records have been created, but they are not connected to hosting or live credentials. A request to enable the main-branch ruleset returned HTTP 403: the organisation's current plan does not support the requested private-repository protection. Do not change visibility to public as a workaround. Production reviewer protection is not configured; named approvers and an eligible GitHub plan must be confirmed before release.

## Private repository creation

1. Create a private repository in the approved Dynamic Solvents GitHub organisation.
2. Preserve the existing history and add the new repository as a separate `origin` remote. Keep the `sites` remote for the existing Sites deployment path.
3. Push `main` only after the dependency audit, CI, and secret scan pass.
4. Give staff named access through GitHub teams; do not use public visibility or broad outside-collaborator access.
5. Enable secret scanning, push protection, Dependabot alerts, dependency graph, and private vulnerability reporting.

## Branch protection for `main`

Create a ruleset targeting the default branch with these controls:

- Require pull requests and at least one approval.
- Dismiss stale approvals and require review after the last push.
- Require conversation resolution and prevent force pushes and deletion.
- Require signed commits if the organisation can support them consistently.
- Require the `Lint, test, and build`, `Dependency audit`, `Review dependency changes`, and CodeQL checks.
- Require branches to be up to date before merge and allow squash merging only.
- Restrict bypass to a small emergency-administrator team and audit every bypass.

## Environment separation

Use three isolated environments. Never copy production data into development or staging.

| Environment | Purpose | Data and integrations | Deployment control |
| --- | --- | --- | --- |
| Development | Local feature work | Synthetic shipments; sandbox/test providers | No approval |
| Staging | Integrated acceptance and training | Sanitised fixtures; provider sandboxes | CI success and designated reviewer |
| Production | Live public site and operations | Production tenant, database, storage, inbox, and messaging | Protected environment approval |

Use different Supabase projects, transactional-email/webhook credentials, Twilio credentials, storage buckets and encryption keys for each environment. Configure secrets in the deployment platform, not GitHub workflow YAML or repository files. Restrict production credentials to the production environment and require an approver for access or deployment.

Public-site and portal releases should be independently reversible even if they share a repository. Publish the public website and portal as separate deployment targets and DNS records. The portal must fail closed when authentication or role configuration is unavailable.

## Required environment values

`.env.example` is the non-secret inventory. Before enabling an integration:

- record the owner, purpose, rotation interval, and environments for each value;
- restrict the email provider and inbound mailbox integration to the approved sender, recipient and webhook permissions;
- keep Supabase service-role and Twilio tokens server-side;
- use approved POPIA operators and data-processing agreements;
- rotate webhook client-state values and provider credentials after suspected disclosure.

The committed defaults are development-only. Alert timing, upload limits, timezone, retention, recovery targets, and notification channels require operational sign-off before production.
