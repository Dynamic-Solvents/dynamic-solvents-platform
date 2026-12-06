-- The dedicated worker is deployed and both historical invitation queues are empty.
-- Deliver only invitations explicitly requested through the access management UI.
select cron.schedule('ds-access-invitations', '*/2 * * * *',
  'select private.invoke_access_invitation_worker();');
