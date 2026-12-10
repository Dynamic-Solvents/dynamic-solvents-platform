# CI on your own machine (self-hosted runner)

GitHub-hosted minutes for this private repository are limited by the account's plan and billing. A self-hosted runner runs the same CI jobs on a machine you control, and those minutes are not billed.

The CI workflows read the repository variable `CI_RUNS_ON`:

| `CI_RUNS_ON` | Where CI runs |
|---|---|
| not set | GitHub-hosted `ubuntu-latest` (the default) |
| `ds-ci` (your runner's label) | your machine |

To switch back at any time, delete the variable. Nothing else changes.

The **Background workers** workflow is the exception: it always stays on GitHub-hosted runners, because it carries production secrets.

## Before you start: safety rules
- **Only for this private repository.** Never attach a self-hosted runner to a public repository: anyone who opens a pull request could run code on your machine.
- **Use a dedicated machine or virtual machine,** not your everyday laptop. It should have no personal files, no saved browser sessions and no cloud credentials. A small Linux VM (Ubuntu 24.04, 4 CPUs, 8 GB RAM, 40 GB disk) is enough.
- **Run the runner as its own non-admin user.** The CI jobs need `sudo apt-get` only to install browser libraries and the PostgreSQL client. Allow that user passwordless `sudo` for `apt-get` only, or pre-install those packages and allow no `sudo` at all.
- **Keep the machine updated,** and remove the runner when you stop using it.

## Setup (about 20 minutes)
1. **Prepare the machine.** On the VM, install Git, Docker (needed by the database-reset job, which starts Supabase in containers), Node.js 22.13 and Python 3. Add the runner user to the `docker` group.
2. **Download and register the runner.**
   - On GitHub, open the repository's **Settings → Actions → Runners → New self-hosted runner**, and choose **Linux x64**.
   - Follow the commands GitHub shows: download, then run `./config.sh`.
   - When it asks for labels, add `ds-ci`.
   - The registration token on that page expires after an hour. Don't paste it anywhere else.
3. **Install it as a service** so it survives reboots: `sudo ./svc.sh install <runner-user>`, then `sudo ./svc.sh start`.
4. **Point CI at it.**
   - On GitHub, open **Settings → Secrets and variables → Actions → Variables → New repository variable**.
   - Name it `CI_RUNS_ON` and set the value to `ds-ci`.
5. **Check it works.** Open the **Actions** tab, choose **CI → Run workflow**, and confirm the job shows your runner's name.

## Turning it off
1. Delete the `CI_RUNS_ON` variable. CI goes straight back to GitHub-hosted runners.
2. Remove the runner under **Settings → Actions → Runners**.
3. On the machine, run `sudo ./svc.sh uninstall`.

## Note on billing
Self-hosted jobs don't use GitHub-hosted minutes. If GitHub has locked Actions because a payment failed, rather than because the spending limit was reached, fix the payment under **Billing & plans** first. Confirm with one manual run.
