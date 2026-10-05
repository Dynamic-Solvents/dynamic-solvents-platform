-- A real delivery test returned Resend HTTP 403 for the configured sender domain.
-- Preserve queued work and avoid exhausting retries until a permitted sending key is configured.
select cron.alter_job(
  (select jobid from cron.job where jobname='ds-public-enquiry-notifications'),
  active := false
);
