-- Editable contact details for an authenticated active portal member.
create table public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  phone_e164 text check (phone_e164 is null or phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;
revoke all on public.user_profiles from anon, authenticated;
grant select on public.user_profiles to authenticated;
grant all on public.user_profiles to service_role;

create policy user_profiles_self_read on public.user_profiles for select to authenticated
using (user_id = (select auth.uid()) and (
  exists (select 1 from public.organization_memberships m where m.user_id = public.user_profiles.user_id and m.is_active)
  or exists (select 1 from public.client_memberships m join public.client_organizations c
    on c.id = m.client_organization_id and c.operator_organization_id = m.operator_organization_id
    where m.user_id = public.user_profiles.user_id and m.is_active and m.revoked_at is null and c.is_active)
));

create function public.command_save_self_profile(new_full_name text, new_phone_e164 text)
returns void language plpgsql security definer set search_path = '' as $$
declare actor_id uuid := auth.uid(); cleaned_name text := regexp_replace(trim(new_full_name), '\s+', ' ', 'g');
  cleaned_phone text := nullif(trim(new_phone_e164), ''); audit_org_id uuid;
  prior_name text; prior_phone text;
begin
  if actor_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not (
    exists (select 1 from public.organization_memberships m where m.user_id = actor_id and m.is_active)
    or exists (select 1 from public.client_memberships m join public.client_organizations c
      on c.id = m.client_organization_id and c.operator_organization_id = m.operator_organization_id
      where m.user_id = actor_id and m.is_active and m.revoked_at is null and c.is_active)
  ) then raise exception 'Active membership required' using errcode = '42501'; end if;
  if coalesce(length(cleaned_name) between 2 and 160, false) = false
    or cleaned_name ~ '[[:cntrl:]]' then raise exception 'Invalid name' using errcode = '22023'; end if;
  if cleaned_phone is not null and cleaned_phone !~ '^\+[1-9][0-9]{7,14}$'
    then raise exception 'Invalid phone' using errcode = '22023'; end if;

  select full_name, phone_e164 into prior_name, prior_phone
  from public.user_profiles where user_id = actor_id;

  insert into public.user_profiles (user_id, full_name, phone_e164)
  values (actor_id, cleaned_name, cleaned_phone)
  on conflict (user_id) do update set full_name = excluded.full_name,
    phone_e164 = excluded.phone_e164, updated_at = now();

  -- Existing staff screens read names and contact numbers from membership rows.
  update public.organization_memberships set display_name = cleaned_name,
    phone_e164 = cleaned_phone, updated_at = now()
  where user_id = actor_id and is_active;

  select organization_id into audit_org_id from public.organization_memberships
    where user_id = actor_id and is_active order by created_at limit 1;
  if audit_org_id is null then
    select m.operator_organization_id into audit_org_id from public.client_memberships m
    join public.client_organizations c on c.id = m.client_organization_id
      and c.operator_organization_id = m.operator_organization_id
    where m.user_id = actor_id and m.is_active and m.revoked_at is null and c.is_active
    order by m.created_at limit 1;
  end if;
  insert into public.audit_events (organization_id, actor_user_id, event_type, entity_type, entity_id, metadata)
  values (audit_org_id, actor_id, 'profile.updated', 'user_profile', actor_id,
    jsonb_build_object('name_changed', prior_name is distinct from cleaned_name,
      'phone_changed', prior_phone is distinct from cleaned_phone));
end $$;

revoke all on function public.command_save_self_profile(text, text) from public, anon;
grant execute on function public.command_save_self_profile(text, text) to authenticated;
