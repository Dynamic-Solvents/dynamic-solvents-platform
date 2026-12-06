-- Privileged staff must present an AAL2 access token for direct Data API reads.
-- Service-role workers bypass RLS and are unaffected by this authenticated policy.
create or replace function private.has_org_role(
  requested_organization_id uuid,
  allowed_roles public.portal_role[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.organization_memberships membership
      where membership.organization_id = requested_organization_id
        and membership.user_id = (select auth.uid())
        and membership.is_active
        and membership.role = any(allowed_roles)
        and (
          membership.role::text not in ('administrator', 'portal_admin', 'director_manager')
          or (select auth.jwt()->>'aal') = 'aal2'
        )
    );
$$;

-- Keep the existing command's authenticated identity check in a private function.
-- A public wrapper rejects privileged AAL1 requests before calling it.
alter function public.command_client_publication(uuid, text, jsonb) set schema private;
alter function private.command_client_publication(uuid, text, jsonb) rename to command_client_publication_impl;
revoke all on function private.command_client_publication_impl(uuid, text, jsonb)
  from public, anon, authenticated;

create function public.command_client_publication(actor_membership_id uuid, command text, payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.organization_memberships%rowtype;
begin
  select * into actor from public.organization_memberships
    where id = actor_membership_id and is_active
      and role::text in ('administrator', 'director_manager', 'portal_admin', 'operations_controller', 'coordinator', 'staff');
  if not found or actor.user_id is distinct from auth.uid() then
    raise exception 'Staff access required' using errcode = '42501';
  end if;
  if actor.role::text in ('administrator', 'portal_admin', 'director_manager')
    and coalesce(auth.jwt()->>'aal', '') <> 'aal2' then
    raise exception 'Authenticator required' using errcode = '42501';
  end if;
  return private.command_client_publication_impl(actor_membership_id, command, payload);
end;
$$;

revoke all on function public.command_client_publication(uuid, text, jsonb)
  from public, anon;
grant execute on function public.command_client_publication(uuid, text, jsonb)
  to authenticated;
