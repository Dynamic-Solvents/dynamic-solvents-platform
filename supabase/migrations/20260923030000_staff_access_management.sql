alter table public.staff_invitations
  add column if not exists expires_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

-- Existing invitations retain their legacy role. New grants use the role
-- names already used by the operational permissions model.
alter table public.staff_invitations drop constraint if exists staff_invitations_requested_role_check;
alter table public.staff_invitations add constraint staff_invitations_requested_role_check
  check (requested_role::text in
    ('administrator', 'director_manager', 'operations_controller', 'coordinator', 'portal_admin', 'staff'));

create or replace function public.manage_staff_membership(
  p_actor uuid, p_target uuid, p_action text, p_role public.portal_role, p_request_id uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_row public.organization_memberships%rowtype;
  target_row public.organization_memberships%rowtype;
  remaining_admins integer;
begin
  select * into actor_row from public.organization_memberships where id = p_actor and is_active;
  if not found or actor_row.role::text not in ('portal_admin', 'administrator') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  perform 1 from public.organizations where id = actor_row.organization_id for update;
  select * into actor_row from public.organization_memberships where id = p_actor and is_active;
  if not found or actor_row.role::text not in ('portal_admin', 'administrator') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  select * into target_row from public.organization_memberships
    where id = p_target and organization_id = actor_row.organization_id for update;
  if not found or target_row.role::text not in
    ('administrator', 'director_manager', 'operations_controller', 'coordinator', 'staff', 'portal_admin') then
    raise exception 'Staff membership unavailable' using errcode = '42501';
  end if;
  if p_action not in ('role', 'revoke') then
    raise exception 'Invalid action' using errcode = '22023';
  end if;
  if p_action = 'role' and (p_role is null or p_role::text not in
    ('administrator', 'director_manager', 'operations_controller', 'coordinator') or not target_row.is_active) then
    raise exception 'Invalid role change' using errcode = '22023';
  end if;
  if target_row.is_active and target_row.role::text in ('portal_admin', 'administrator')
     and (p_action = 'revoke' or p_role::text <> 'administrator') then
    select count(*) into remaining_admins from public.organization_memberships
      where organization_id = actor_row.organization_id and is_active
        and role::text in ('portal_admin', 'administrator');
    if remaining_admins <= 1 then
      raise exception 'The last administrator cannot be removed' using errcode = '23514';
    end if;
  end if;
  if p_action = 'role' then
    update public.organization_memberships set role = p_role, updated_at = now() where id = p_target;
    update public.staff_invitations set requested_role = p_role, updated_at = now()
      where organization_id = actor_row.organization_id and invited_user_id = target_row.user_id;
  else
    update public.organization_memberships set is_active = false, updated_at = now() where id = p_target;
    update public.staff_invitations set status = 'revoked', updated_at = now()
      where organization_id = actor_row.organization_id and invited_user_id = target_row.user_id;
  end if;
  insert into public.audit_events (organization_id, actor_user_id, actor_membership_id,
    event_type, entity_type, entity_id, request_id, before_state, after_state)
  values (actor_row.organization_id, actor_row.user_id, actor_row.id,
    case when p_action = 'role' then 'staff_role_changed' else 'staff_access_revoked' end,
    'organization_membership', p_target, p_request_id,
    jsonb_build_object('role', target_row.role, 'is_active', target_row.is_active),
    jsonb_build_object('role', case when p_action = 'role' then p_role else target_row.role end,
      'is_active', case when p_action = 'role' then target_row.is_active else false end));
end;
$$;

revoke all on function public.manage_staff_membership(uuid, uuid, text, public.portal_role, uuid)
  from public, anon, authenticated;
grant execute on function public.manage_staff_membership(uuid, uuid, text, public.portal_role, uuid)
  to service_role;

create or replace function public.grant_staff_membership(
  p_actor uuid, p_user uuid, p_email text, p_role public.portal_role,
  p_account_confirmed boolean, p_request_id uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_row public.organization_memberships%rowtype;
  target_id uuid;
begin
  select * into actor_row from public.organization_memberships where id = p_actor and is_active;
  if not found or actor_row.role::text not in ('portal_admin', 'administrator') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_role is null or p_role::text not in
    ('administrator', 'director_manager', 'operations_controller', 'coordinator')
    or p_email <> lower(trim(p_email)) then
    raise exception 'Invalid staff grant' using errcode = '22023';
  end if;
  perform 1 from public.organizations where id = actor_row.organization_id for update;
  select * into actor_row from public.organization_memberships where id = p_actor and is_active;
  if not found or actor_row.role::text not in ('portal_admin', 'administrator') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if exists(select 1 from public.organization_memberships
    where organization_id = actor_row.organization_id and user_id = p_user and is_active) then
    raise exception 'Staff access already active' using errcode = '23505';
  end if;
  if exists(select 1 from public.staff_invitations
    where organization_id = actor_row.organization_id and canonical_email = p_email
      and invited_user_id <> p_user) then
    raise exception 'Email is already assigned to another account' using errcode = '23505';
  end if;
  insert into public.organization_memberships
    (organization_id, user_id, role, display_name, is_active, invited_by)
  values (actor_row.organization_id, p_user, p_role, left(split_part(p_email, '@', 1), 160),
    p_account_confirmed, actor_row.user_id)
  on conflict (organization_id, user_id) do update
    set role = excluded.role, is_active = excluded.is_active, updated_at = now()
  returning id into target_id;
  insert into public.staff_invitations
    (organization_id, canonical_email, requested_role, invited_user_id,
      invited_by_membership_id, status, expires_at)
  values (actor_row.organization_id, p_email, p_role, p_user, actor_row.id,
    case when p_account_confirmed then 'accepted' else 'pending' end,
    case when p_account_confirmed then null else now() + interval '1 hour' end)
  on conflict (organization_id, canonical_email) do update
    set requested_role = excluded.requested_role, invited_user_id = excluded.invited_user_id,
      invited_by_membership_id = excluded.invited_by_membership_id,
      status = excluded.status, expires_at = excluded.expires_at, updated_at = now();
  insert into public.audit_events
    (organization_id, actor_user_id, actor_membership_id, event_type,
      entity_type, entity_id, request_id, after_state)
  values (actor_row.organization_id, actor_row.user_id, actor_row.id,
    'staff_access_granted', 'organization_membership', target_id, p_request_id,
    jsonb_build_object('role', p_role, 'is_active', p_account_confirmed));
end;
$$;

revoke all on function public.grant_staff_membership(uuid, uuid, text, public.portal_role, boolean, uuid)
  from public, anon, authenticated;
grant execute on function public.grant_staff_membership(uuid, uuid, text, public.portal_role, boolean, uuid)
  to service_role;

create or replace function public.accept_staff_invitation(p_user uuid, p_email text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  invitation_row public.staff_invitations%rowtype;
  membership_id uuid;
  accepted_count integer := 0;
begin
  for invitation_row in
    select * from public.staff_invitations
    where invited_user_id = p_user and canonical_email = lower(trim(p_email))
      and status = 'pending' and (expires_at is null or expires_at >= now())
    for update
  loop
    update public.organization_memberships set is_active = true, updated_at = now()
      where organization_id = invitation_row.organization_id and user_id = p_user
        and role = invitation_row.requested_role and not is_active returning id into membership_id;
    if membership_id is not null then
      update public.staff_invitations set status = 'accepted', expires_at = null, updated_at = now()
        where id = invitation_row.id;
      insert into public.audit_events (organization_id, actor_user_id, actor_membership_id,
        event_type, entity_type, entity_id)
      values (invitation_row.organization_id, p_user, membership_id,
        'staff_invitation_accepted', 'organization_membership', membership_id);
      accepted_count := accepted_count + 1;
    end if;
    membership_id := null;
  end loop;
  return accepted_count;
end;
$$;

revoke all on function public.accept_staff_invitation(uuid, text) from public, anon, authenticated;
grant execute on function public.accept_staff_invitation(uuid, text) to service_role;
