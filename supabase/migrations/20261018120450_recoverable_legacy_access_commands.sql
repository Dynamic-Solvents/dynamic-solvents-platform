-- Legacy management surfaces use the same immutable logical command on explicit retry.
do $$ declare current_check text;begin
 select pg_get_expr(conbin,conrelid) into current_check from pg_constraint where conrelid='private.submission_receipts'::regclass and conname='submission_receipts_operation_check';
 alter table private.submission_receipts drop constraint submission_receipts_operation_check;
 execute format('alter table private.submission_receipts add constraint submission_receipts_operation_check check ((%s) or operation=%L)',current_check,'legacy.access');
end $$;
create function public.submit_legacy_access(p_actor uuid,p_submission_id uuid,p_kind text,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;fingerprint text;replay jsonb;result jsonb;target public.organization_memberships;client_member public.client_memberships;client public.client_organizations;grant_row public.movement_access;email text;result_id uuid;
begin
 a:=private.phase6_staff(p_actor);
 if a.role::text<>'administrator' then raise exception 'Administrator required' using errcode='42501';end if;
 perform 1 from public.organizations where id=a.organization_id for update;
 a:=private.phase6_staff(p_actor);if a.role::text<>'administrator' then raise exception 'Administrator required' using errcode='42501';end if;
 if p_kind not in ('client.create','client.revoke','staff.role','staff.revoke','external.link','external.revoke') or p_kind is null then raise exception 'Unknown management command' using errcode='22023';end if;
 fingerprint:=private.submission_fingerprint(jsonb_build_object('version',1,'kind',p_kind,'input',p_input));
 replay:=private.replay_submission(a.organization_id,a.user_id,'legacy.access',p_submission_id,fingerprint);
 -- A receipt confirms an earlier action, never reapplies it over a later administrator decision.
 if replay is not null then
  if p_kind='client.create' then
   if not exists(select 1 from public.client_organizations where id=(replay->>'id')::uuid and operator_organization_id=a.organization_id and display_name=p_input->>'name' and is_active) then raise exception 'Client changed; review current state' using errcode='40001';end if;
  elsif p_kind='client.revoke' then
   if not exists(select 1 from public.client_memberships where id=(p_input->>'membershipId')::uuid and operator_organization_id=a.organization_id and not is_active and revoked_at is not null) then raise exception 'Client access changed; review current state' using errcode='40001';end if;
  elsif p_kind in ('staff.role','staff.revoke','external.revoke') then
   select * into target from public.organization_memberships where id=(p_input->>'membershipId')::uuid and organization_id=a.organization_id;
   if not found or (p_kind='staff.role' and (not target.is_active or target.role::text is distinct from p_input->>'role')) or (p_kind<>'staff.role' and target.is_active) or (p_kind='external.revoke' and target.role::text<>'driver') or (p_kind='staff.revoke' and target.role::text is distinct from replay->>'role') then raise exception 'Account changed; review current state' using errcode='40001';end if;
  else
   if not exists(select 1 from public.movement_access g join public.organization_memberships m on m.id=g.assignee_membership_id and m.organization_id=g.organization_id where g.id=(p_input->>'accessId')::uuid and g.organization_id=a.organization_id and g.assignee_membership_id=(p_input->>'membershipId')::uuid and g.revoked_at is null and g.expires_at>now() and m.is_active and m.role::text='driver') then raise exception 'Assignment changed; review current state' using errcode='40001';end if;
  end if;
  return replay;
 end if;
 if p_kind='client.create' then
  if p_input->>'name' is null or length(trim(p_input->>'name')) not between 2 and 160 then raise exception 'Invalid client name' using errcode='22023';end if;
  insert into public.client_organizations(operator_organization_id,display_name) values(a.organization_id,trim(p_input->>'name')) returning * into client;
  result_id:=client.id;result:=jsonb_build_object('id',client.id,'client',jsonb_build_object('id',client.id,'display_name',client.display_name));
 elsif p_kind='client.revoke' then
  select * into client_member from public.client_memberships where id=(p_input->>'membershipId')::uuid and operator_organization_id=a.organization_id and is_active for update;
  if not found then raise exception 'Client membership unavailable' using errcode='P0002';end if;
  update public.client_memberships set is_active=false,revoked_at=now() where id=client_member.id;
  select lower(trim(u.email)) into email from auth.users u where u.id=client_member.user_id;
  update public.client_invitations set status='revoked',revoked_at=now() where operator_organization_id=a.organization_id and client_organization_id=client_member.client_organization_id and canonical_email=email and status='pending';
  update private.client_invitation_generation set status='superseded',lease_token=null,lease_until=null where organization_id=a.organization_id and client_organization_id=client_member.client_organization_id and canonical_email=email and status='generating';
  update public.client_invitation_delivery set delivery_status='superseded',token_hash=null,lease_token=null,lease_until=null where organization_id=a.organization_id and client_organization_id=client_member.client_organization_id and canonical_email=email and delivery_status in ('queued','failed','processing');
  result_id:=client_member.id;result:=jsonb_build_object('id',result_id,'revoked',true);
 elsif p_kind in ('staff.role','staff.revoke') then
  result_id:=(p_input->>'membershipId')::uuid;
  perform public.manage_staff_membership(a.id,result_id,case when p_kind='staff.role' then 'role' else 'revoke' end,(p_input->>'role')::public.portal_role,p_submission_id);
  select * into target from public.organization_memberships where id=result_id;
  result:=jsonb_build_object('id',result_id,'ok',true,'role',target.role::text);
 elsif p_kind='external.link' then
  result_id:=(p_input->>'accessId')::uuid;
  perform public.assign_external_membership(a.id,result_id,(p_input->>'membershipId')::uuid,p_submission_id);
  result:=jsonb_build_object('id',result_id,'ok',true);
 else
  result_id:=(p_input->>'membershipId')::uuid;
  perform public.revoke_external_membership(a.id,result_id,p_submission_id);
  result:=jsonb_build_object('id',result_id,'ok',true);
 end if;
 if p_kind like 'client.%' then
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,request_id,after_state) values(a.organization_id,a.user_id,a.id,'legacy.'||p_kind,'client_access',result_id,p_submission_id,result);
 end if;
 return private.complete_submission(a.organization_id,a.user_id,'legacy.access',p_submission_id,fingerprint,result);
end $$;
revoke all on function public.submit_legacy_access(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.submit_legacy_access(uuid,uuid,text,jsonb) to service_role;
