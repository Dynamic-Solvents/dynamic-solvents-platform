# CI on your own machine (self-hosted runner)

GitHub-hosted minutes for this private repository are limited by the account's plan and billing. A self-hosted runner runs the same CI jobs on a machine you control, and those minutes are not billed.

The CI workflows read the repository variable `CI_RUNS_ON`:

| `CI_RUNS_ON` | Where CI runs |
|---|---|
| not set | GitHub-hosted `ubuntu-latest` (the default) |
| `ds-ci` (your runner's label) | your machine |

The **Database reset** workflow has its own variable, `DB_RESET_RUNS_ON`, because it starts a full local Supabase stack in Docker and needs about 8 GB more disk. Leave it unset to keep that job on GitHub-hosted runners; set it to `ds-ci` only on a machine with 40 GB or more free.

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

## Windows PC (WSL2)
The jobs need Linux, so on Windows the runner lives in its own Ubuntu distribution under WSL2. That distribution is cut off from Windows files and programs, so CI code cannot reach them.

Disk: with **under 40 GB free**, run only CI, Source security and Dependency policy on the PC (about 10 GB) and leave `DB_RESET_RUNS_ON` unset.

1. **Install Ubuntu** (PowerShell as administrator), then restart if asked:
   ```powershell
   wsl --install -d Ubuntu-24.04
   ```
   Create the Linux user it asks for; use a password you don't use anywhere else.
2. **Isolate it from Windows.** In Ubuntu, write `/etc/wsl.conf`, then run `wsl --shutdown` in PowerShell and reopen Ubuntu:
   ```ini
   [automount]
   enabled = false
   [interop]
   enabled = false
   appendWindowsPath = false
   [boot]
   systemd = true
   ```
   Afterwards `ls /mnt/c` should be empty.
3. **Install the tools** in Ubuntu:
   ```bash
   sudo apt-get update && sudo apt-get install -y git curl python3 python3-venv postgresql-client
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash - && sudo apt-get install -y nodejs
   sudo npx -y playwright@latest install-deps chromium webkit msedge
   ```
   The CI job installs the browser libraries with `sudo`; because this distribution is isolated, the runner user may keep `sudo`.
4. **Register the runner** as in the main steps below (Linux x64, label `ds-ci`), inside Ubuntu in `~/actions-runner`, and install it as a service with `sudo ./svc.sh install $USER`.
5. **Keep Ubuntu running.** WSL stops a distribution when nothing is open. Leave an Ubuntu window open while you want CI to run, or start it at sign-in with a Task Scheduler task that runs `wsl -d Ubuntu-24.04 --exec sleep infinity`.
6. **Disk upkeep.** Run `docker system prune -f` (if you added Docker) and `npm cache clean --force` monthly. The WSL disk file does not shrink by itself.

## Turning it off
1. Delete the `CI_RUNS_ON` variable. CI goes straight back to GitHub-hosted runners.
2. Remove the runner under **Settings → Actions → Runners**.
3. On the machine, run `sudo ./svc.sh uninstall`.

## Note on billing
Self-hosted jobs don't use GitHub-hosted minutes. If GitHub has locked Actions because a payment failed, rather than because the spending limit was reached, fix the payment under **Billing & plans** first. Confirm with one manual run.
