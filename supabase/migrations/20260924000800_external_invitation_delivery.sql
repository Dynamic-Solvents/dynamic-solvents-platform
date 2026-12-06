-- Grant an external account and queue its invitation in one transaction.
alter table public.staff_invitation_delivery add column requested_name text;
create function public.grant_and_queue_external_invitation(
  p_actor uuid, p_user uuid, p_email text, p_role public.portal_role,
  p_name text, p_account_confirmed boolean, p_request_id uuid,
  p_token_hash text, p_link_type text
) returns void language plpgsql security definer set search_path = '' as $$
declare org_id uuid; prior public.staff_invitation_delivery%rowtype;
begin
  if p_request_id is null or p_user is null or p_role::text not in ('driver','subcontractor')
     or p_account_confirmed is null or
     (not p_account_confirmed and (p_token_hash is null or length(p_token_hash)>2048 or p_link_type not in ('invite','recovery'))) or
     (p_account_confirmed and (p_token_hash is not null or p_link_type is not null)) then
    raise exception 'Invalid external invitation delivery' using errcode='22023';
  end if;
  select organization_id into org_id from public.organization_memberships
    where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin');
  if org_id is null then raise exception 'Manager access required' using errcode='42501'; end if;
  perform 1 from public.organizations where id=org_id for update;
  select * into prior from public.staff_invitation_delivery where request_id=p_request_id;
  if found then
    if prior.organization_id<>org_id or prior.canonical_email<>p_email or
       prior.requested_role<>p_role or prior.invited_user_id<>p_user or prior.requested_name is distinct from trim(p_name) then
      raise exception 'Request ID conflict' using errcode='23505';
    end if;
    return;
  end if;
  perform public.grant_external_membership(p_actor,p_user,p_email,p_role,p_name,p_account_confirmed,p_request_id);
  update public.staff_invitation_delivery set delivery_status='superseded',token_hash=null,
    lease_token=null,lease_until=null where organization_id=org_id and canonical_email=p_email
    and delivery_status in ('queued','processing','failed');
  insert into public.staff_invitation_delivery
    (request_id,organization_id,canonical_email,requested_role,requested_name,invited_user_id,account_confirmed,token_hash,link_type)
  values (p_request_id,org_id,p_email,p_role,trim(p_name),p_user,p_account_confirmed,p_token_hash,p_link_type);
end; $$;
revoke all on function public.grant_and_queue_external_invitation(uuid,uuid,text,public.portal_role,text,boolean,uuid,text,text)
  from public,anon,authenticated;
grant execute on function public.grant_and_queue_external_invitation(uuid,uuid,text,public.portal_role,text,boolean,uuid,text,text)
  to service_role;
