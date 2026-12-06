-- Serialize Auth link generation per organisation and email. A lease makes a
-- crashed request recoverable without allowing two current links to race.
create table public.invitation_generation (
  organization_id uuid not null references public.organizations(id) on delete restrict,
  canonical_email text not null,
  request_id uuid not null,
  requested_role public.portal_role not null,
  requested_name text,
  status text not null check(status in ('generating','queued')),
  lease_token uuid,
  lease_until timestamptz,
  updated_at timestamptz not null default now(),
  primary key(organization_id,canonical_email),
  unique(request_id)
);
alter table public.invitation_generation enable row level security;
revoke all on public.invitation_generation from public,anon,authenticated;

create function public.reserve_invitation_generation(p_actor uuid,p_email text,p_role public.portal_role,
  p_name text,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare org_id uuid; current_row public.invitation_generation; prior_delivery public.staff_invitation_delivery; new_token uuid;
begin
  if p_request_id is null or p_email<>lower(trim(p_email)) or length(p_email)>254 or
     (p_role::text in ('driver','subcontractor') and length(trim(coalesce(p_name,''))) not between 2 and 160) or
     (p_role::text not in ('driver','subcontractor') and p_name is not null) then
    raise exception 'Invalid invitation reservation' using errcode='22023'; end if;
  select organization_id into org_id from public.organization_memberships where id=p_actor and is_active
    and (role::text in ('administrator','portal_admin') or
      (role::text='director_manager' and p_role::text in ('driver','subcontractor')));
  if org_id is null then raise exception 'Invitation access required' using errcode='42501'; end if;
  perform 1 from public.organizations where id=org_id for update;
  select * into prior_delivery from public.staff_invitation_delivery where request_id=p_request_id;
  if found then
    if prior_delivery.organization_id<>org_id or prior_delivery.canonical_email<>p_email or
       prior_delivery.requested_role<>p_role or prior_delivery.requested_name is distinct from p_name then
      raise exception 'Request ID conflict' using errcode='23505'; end if;
    if prior_delivery.delivery_status in ('superseded','expired','dead_letter') then
      return jsonb_build_object('state','superseded'); end if;
    return jsonb_build_object('state','queued');
  end if;
  select * into current_row from public.invitation_generation
    where organization_id=org_id and canonical_email=p_email for update;
  if found then
    if current_row.request_id=p_request_id then
      if current_row.requested_role<>p_role or current_row.requested_name is distinct from p_name then
        raise exception 'Request ID conflict' using errcode='23505'; end if;
      if current_row.status='queued' then return jsonb_build_object('state','queued'); end if;
      if current_row.lease_until>now() then return jsonb_build_object('state','busy'); end if;
    elsif current_row.status='generating' and current_row.lease_until>now() then
      return jsonb_build_object('state','busy');
    end if;
  end if;
  new_token:=gen_random_uuid();
  insert into public.invitation_generation(organization_id,canonical_email,request_id,requested_role,requested_name,status,lease_token,lease_until)
  values(org_id,p_email,p_request_id,p_role,p_name,'generating',new_token,now()+interval '2 minutes')
  on conflict(organization_id,canonical_email) do update set request_id=excluded.request_id,
    requested_role=excluded.requested_role,requested_name=excluded.requested_name,status='generating',
    lease_token=excluded.lease_token,lease_until=excluded.lease_until,updated_at=now();
  update public.staff_invitation_delivery set delivery_status='superseded',token_hash=null,
    lease_token=null,lease_until=null where organization_id=org_id and canonical_email=p_email
    and delivery_status in ('queued','failed','processing');
  return jsonb_build_object('state','acquired','lease',new_token);
end $$;

create function public.finalize_staff_invitation_generation(p_actor uuid,p_user uuid,p_email text,
  p_role public.portal_role,p_account_confirmed boolean,p_request_id uuid,p_token_hash text,p_link_type text,p_lease uuid)
returns void language plpgsql security definer set search_path='' as $$
declare org_id uuid;
begin
  select organization_id into org_id from public.organization_memberships where id=p_actor and is_active
    and role::text in ('administrator','portal_admin');
  perform 1 from public.invitation_generation where organization_id=org_id and canonical_email=p_email
    and request_id=p_request_id and requested_role=p_role and requested_name is null
    and status='generating' and lease_token=p_lease and lease_until>now() for update;
  if not found then raise exception 'Invitation generation lease expired' using errcode='40001'; end if;
  perform public.grant_and_queue_staff_invitation(p_actor,p_user,p_email,p_role,p_account_confirmed,p_request_id,p_token_hash,p_link_type);
  update public.invitation_generation set status='queued',lease_token=null,lease_until=null,updated_at=now()
    where organization_id=org_id and canonical_email=p_email;
end $$;

create function public.finalize_external_invitation_generation(p_actor uuid,p_user uuid,p_email text,
  p_role public.portal_role,p_name text,p_account_confirmed boolean,p_request_id uuid,p_token_hash text,p_link_type text,p_lease uuid)
returns void language plpgsql security definer set search_path='' as $$
declare org_id uuid;
begin
  select organization_id into org_id from public.organization_memberships where id=p_actor and is_active
    and role::text in ('administrator','portal_admin','director_manager');
  perform 1 from public.invitation_generation where organization_id=org_id and canonical_email=p_email
    and request_id=p_request_id and requested_role=p_role and requested_name=trim(p_name)
    and status='generating' and lease_token=p_lease and lease_until>now() for update;
  if not found then raise exception 'Invitation generation lease expired' using errcode='40001'; end if;
  perform public.grant_and_queue_external_invitation(p_actor,p_user,p_email,p_role,p_name,p_account_confirmed,p_request_id,p_token_hash,p_link_type);
  update public.invitation_generation set status='queued',lease_token=null,lease_until=null,updated_at=now()
    where organization_id=org_id and canonical_email=p_email;
end $$;

revoke all on function public.reserve_invitation_generation(uuid,text,public.portal_role,text,uuid),
  public.finalize_staff_invitation_generation(uuid,uuid,text,public.portal_role,boolean,uuid,text,text,uuid),
  public.finalize_external_invitation_generation(uuid,uuid,text,public.portal_role,text,boolean,uuid,text,text,uuid)
  from public,anon,authenticated;
grant execute on function public.reserve_invitation_generation(uuid,text,public.portal_role,text,uuid),
  public.finalize_staff_invitation_generation(uuid,uuid,text,public.portal_role,boolean,uuid,text,text,uuid),
  public.finalize_external_invitation_generation(uuid,uuid,text,public.portal_role,text,boolean,uuid,text,text,uuid)
  to service_role;
