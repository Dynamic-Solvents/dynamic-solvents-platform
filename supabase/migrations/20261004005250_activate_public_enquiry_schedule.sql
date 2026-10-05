-- Credential and deployed worker verified before activation. Only public intake emails are processed.
select cron.schedule(
  'ds-public-enquiry-notifications',
  '*/2 * * * *',
  'select private.invoke_public_enquiry_worker();'
);
