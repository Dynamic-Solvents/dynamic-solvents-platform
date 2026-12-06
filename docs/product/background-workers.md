# Document background workers

The `Document background workers` GitHub Actions workflow checks the four quarantined document queues at minute 13 of each hour, every day. It installs ClamAV, current signatures, Python extraction support, and Node dependencies only when at least one document is waiting. It then makes one bounded pass through driver proofs, career CVs, operations documents, and source reports. A separate lightweight monitor runs even when all document queues are empty.

The workflow is **disabled by default**: its job runs only when the repository variable `WORKERS_ENABLED` is exactly `true`. `workflow_dispatch` uses the same gate. One GitHub concurrency group prevents overlapping runs of this workflow; each run has a 35 minute limit. Batch limits are three items per scan queue and two source reports. A failed queue does not prevent the remaining document queues from getting a pass. Scanner errors and unknown results leave files quarantined; only the existing database functions may record a clean or rejected result. Source reports remain staged for staff review after extraction.

Email delivery and alert escalation are outside this workflow. They require their own deployment, credentials, monitoring, and recovery path. The document workflow's monitor counts stale email work and dead letters, but it does not process email or retry expired email leases. The separate email worker's database claim function owns those retries. A `source_report_imports` row stuck in `processing` is reported as stale; this workflow does not automatically reset it.

## Before enabling

1. Apply the existing document and source report migrations to the approved Supabase project and confirm the scanner RPC permissions and storage buckets. Set the `workers` GitHub environment, secret `SUPABASE_SERVICE_ROLE_KEY`, and variable `NEXT_PUBLIC_SUPABASE_URL` to the approved HTTPS project. Keep the service role key out of repository files, variables, and logs.
2. On staging, upload synthetic clean and infected files for each scanner queue and a source report. Confirm quarantine before processing, clean or rejected results afterward, and staff review for extracted reports. Test scanner failure, a missed run, a stale processing report, and a queue count error. A queue count error must stop scanner setup and fail the run.
3. Check the repository or organisation Actions allowance and the billing control that blocks paid overage. YAML does not enforce an account billing cap. Confirm who will review failed runs and recover stale work before setting `WORKERS_ENABLED=true` on the repository.
4. Review the environment and variable values, then enable the workflow on the default branch. Publishing the workflow or changing GitHub variables is a separate action.

## Operations and limitations

- The first step prints only queue names and aggregate counts. The monitor prints aggregate counts for stale document work, stale email work, and email dead letters; any nonzero count fails the run. It never logs document contents, storage paths, recipient details, or provider responses.
- Check failed Actions runs and queue health at least daily. Investigate stale `source_report_imports.processing` rows manually before retrying; do not reset a row while another worker may still be processing it. For persistent failures, keep documents quarantined until the scanner or extractor is restored.
- GitHub scheduled runs may be delayed or skipped, and a budget block can stop them. This is periodic best-effort processing, not real-time scanning or a delivery guarantee. A heartbeat from this workflow proves only that a run reached the monitor; it does not prove future runs will occur. Keep an independent operational check for a missed run and a manual dispatch procedure for recovery.
- If the document backlog grows beyond the small hourly batches, older queued items trigger the two-hour stale alarm. Increase capacity only after measuring runner time and spending against the approved allowance.
