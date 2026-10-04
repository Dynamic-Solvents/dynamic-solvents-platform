-- Real Contact/Quote confirmations and staff notices were delivered after sender-key replacement.
-- Resume the sole public-email scheduler; other business queues are unchanged.
select cron.alter_job(
  (select jobid from cron.job where jobname='ds-public-enquiry-notifications'),
  active := true
);
