-- Look up the latest account-setup state by its scoped Auth identity, without
-- truncating invitation history or treating pending access as ready.
create index client_invitation_delivery_membership_idx
  on public.client_invitation_delivery(organization_id,client_organization_id,invited_user_id,created_at desc);
