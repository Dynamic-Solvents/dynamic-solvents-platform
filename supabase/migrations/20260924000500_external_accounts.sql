-- Permanent external accounts are linked to grants explicitly. Existing one-time
-- grants remain usable; no names or email addresses are used to infer a link.
alter table public.staff_invitations drop constraint if exists staff_invitations_requested_role_check;
alter table public.staff_invitations add constraint staff_invitations_requested_role_check
  check (requested_role::text in ('administrator','director_manager','operations_controller','coordinator','portal_admin','staff','driver','subcontractor'));

alter table public.movement_access add column assignee_membership_id uuid;
alter table public.movement_access add constraint movement_access_assignee_member_fk
  foreign key (organization_id,assignee_membership_id)
  references public.organization_memberships(organization_id,id);
create index movement_access_assignee_membership_idx on public.movement_access(assignee_membership_id)
  where assignee_membership_id is not null;

-- Direct grants to a real, active account. Reassignment is explicit and audited.
create function public.assign_external_membership(p_actor uuid,p_access uuid,p_membership uuid,p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.organization_memberships; target public.organization_memberships; grant_row public.movement_access;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active
   and role::text in ('administrator','director_manager','portal_admin') for update;
 if not found then raise exception 'Manager access required' using errcode='42501'; end if;
 select * into grant_row from public.movement_access where id=p_access and organization_id=a.organization_id for update;
 if not found or grant_row.revoked_at is not null or grant_row.expires_at<=now() then
   raise exception 'Assignment unavailable' using errcode='42501'; end if;
 select * into target from public.organization_memberships where id=p_membership
   and organization_id=a.organization_id and is_active for update;
 if not found or target.role::text<>grant_row.assignee_type then
   raise exception 'Account unavailable' using errcode='42501'; end if;
 if grant_row.assignee_type='driver' and grant_row.driver_membership_id is distinct from target.id then
   raise exception 'Driver mismatch' using errcode='42501'; end if;
 update public.movement_access set assignee_membership_id=target.id where id=grant_row.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,request_id,after_state)
 values(a.organization_id,a.user_id,a.id,'external_assignment_linked','movement_access',grant_row.id,p_request_id,
   jsonb_build_object('membership_id',target.id));
end; $$;
revoke all on function public.assign_external_membership(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.assign_external_membership(uuid,uuid,uuid,uuid) to service_role;

create function public.grant_external_membership(p_actor uuid,p_user uuid,p_email text,p_role public.portal_role,
 p_name text,p_account_confirmed boolean,p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.organization_memberships; target_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active
   and role::text in ('administrator','director_manager','portal_admin') for update;
 if not found then raise exception 'Manager access required' using errcode='42501'; end if;
 if p_role::text not in ('driver','subcontractor') or p_email<>lower(trim(p_email))
   or length(trim(p_name)) not between 2 and 160 then raise exception 'Invalid external invitation' using errcode='22023'; end if;
 perform 1 from public.organizations where id=a.organization_id for update;
 if exists(select 1 from public.organization_memberships where organization_id=a.organization_id and user_id=p_user and is_active)
 then raise exception 'Account already active' using errcode='23505'; end if;
 if exists(select 1 from public.staff_invitations where organization_id=a.organization_id and canonical_email=p_email and invited_user_id<>p_user)
 then raise exception 'Email assigned to another account' using errcode='23505'; end if;
 insert into public.organization_memberships(organization_id,user_id,role,display_name,is_active,invited_by)
 values(a.organization_id,p_user,p_role,trim(p_name),p_account_confirmed,a.user_id)
 on conflict (organization_id,user_id) do update set role=excluded.role,display_name=excluded.display_name,
   is_active=excluded.is_active,updated_at=now() returning id into target_id;
 insert into public.staff_invitations(organization_id,canonical_email,requested_role,invited_user_id,
   invited_by_membership_id,status,expires_at)
 values(a.organization_id,p_email,p_role,p_user,a.id,
   case when p_account_confirmed then 'accepted' else 'pending' end,
   case when p_account_confirmed then null else now()+interval '1 hour' end)
 on conflict (organization_id,canonical_email) do update set requested_role=excluded.requested_role,
   invited_user_id=excluded.invited_user_id,invited_by_membership_id=excluded.invited_by_membership_id,
   status=excluded.status,expires_at=excluded.expires_at,updated_at=now();
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,request_id,after_state)
 values(a.organization_id,a.user_id,a.id,'external_access_granted','organization_membership',target_id,p_request_id,
   jsonb_build_object('role',p_role,'is_active',p_account_confirmed));
end; $$;
revoke all on function public.grant_external_membership(uuid,uuid,text,public.portal_role,text,boolean,uuid) from public,anon,authenticated;
grant execute on function public.grant_external_membership(uuid,uuid,text,public.portal_role,text,boolean,uuid) to service_role;

create function public.revoke_external_membership(p_actor uuid,p_membership uuid,p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.organization_memberships; target public.organization_memberships;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active
   and role::text in ('administrator','director_manager','portal_admin') for update;
 if not found then raise exception 'Manager access required' using errcode='42501'; end if;
 select * into target from public.organization_memberships where id=p_membership and organization_id=a.organization_id
   and role::text in ('driver','subcontractor') for update;
 if not found then raise exception 'External account unavailable' using errcode='42501'; end if;
 update public.organization_memberships set is_active=false,updated_at=now() where id=target.id;
 update public.staff_invitations set status='revoked',updated_at=now() where organization_id=a.organization_id
   and invited_user_id=target.user_id and requested_role=target.role;
 update public.movement_access set revoked_at=coalesce(revoked_at,now()),session_hash=null
   where assignee_membership_id=target.id and revoked_at is null;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,request_id)
 values(a.organization_id,a.user_id,a.id,'external_access_revoked','organization_membership',target.id,p_request_id);
end; $$;
revoke all on function public.revoke_external_membership(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.revoke_external_membership(uuid,uuid,uuid) to service_role;

create function public.accept_external_invitation(p_user uuid,p_email text)
returns integer language plpgsql security definer set search_path = '' as $$
declare invitation_row public.staff_invitations; membership_id uuid; accepted_count integer:=0;
begin
 for invitation_row in select * from public.staff_invitations where invited_user_id=p_user
   and canonical_email=lower(trim(p_email)) and requested_role::text in ('driver','subcontractor')
   and status='pending' and (expires_at is null or expires_at>=now()) for update loop
   update public.organization_memberships set is_active=true,updated_at=now()
   where organization_id=invitation_row.organization_id and user_id=p_user and role=invitation_row.requested_role
     and not is_active returning id into membership_id;
   if membership_id is not null then
     update public.staff_invitations set status='accepted',expires_at=null,updated_at=now() where id=invitation_row.id;
     insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id)
     values(invitation_row.organization_id,p_user,membership_id,'external_invitation_accepted','organization_membership',membership_id);
     accepted_count:=accepted_count+1;
   end if;
   membership_id:=null;
 end loop;
 return accepted_count;
end; $$;
revoke all on function public.accept_external_invitation(uuid,text) from public,anon,authenticated;
grant execute on function public.accept_external_invitation(uuid,text) to service_role;

-- Only the currently assigned user can list or open a grant. Membership and
-- assignment status are read from tables on every request, so revocation is immediate.
create function private.external_grant(p_user uuid,p_access uuid)
returns public.movement_access language plpgsql security definer set search_path = '' as $$
declare g public.movement_access; m public.organization_memberships; j public.operations_jobs;
begin
 select * into g from public.movement_access where id=p_access;
 if not found then raise exception 'Assignment unavailable' using errcode='42501'; end if;
 select * into m from public.organization_memberships where id=g.assignee_membership_id
   and user_id=p_user and organization_id=g.organization_id and is_active and role::text=g.assignee_type;
 if not found or g.revoked_at is not null or g.expires_at<=now() then
   raise exception 'Assignment unavailable' using errcode='42501'; end if;
 select job_row.* into j from public.operations_movements x join public.operations_jobs job_row on job_row.id=x.job_id
   where x.id=g.movement_id and x.organization_id=g.organization_id;
 if j.status in ('cancelled','closed') then raise exception 'Assignment unavailable' using errcode='42501'; end if;
 if g.assignee_type='driver' and (g.driver_membership_id is distinct from m.id or exists(
   select 1 from public.driver_absences where driver_membership_id=m.id and revoked_at is null and starts_at<=now() and ends_at>now()))
 then raise exception 'Assignment unavailable' using errcode='42501'; end if;
 return g;
end; $$;
revoke all on function private.external_grant(uuid,uuid) from public,anon,authenticated;
grant execute on function private.external_grant(uuid,uuid) to service_role;

create function public.list_external_assignments(p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
 return coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'assigneeType',g.assignee_type,
   'reference',j.job_number,'vehicle',g.vehicle_reference,'expiresAt',g.expires_at) order by g.created_at desc)
 from public.movement_access g join public.organization_memberships m on m.id=g.assignee_membership_id
 join public.operations_movements x on x.id=g.movement_id and x.organization_id=g.organization_id
 join public.operations_jobs j on j.id=x.job_id and j.organization_id=g.organization_id
 where m.user_id=p_user and m.is_active and m.organization_id=g.organization_id and m.role::text=g.assignee_type
   and g.revoked_at is null and g.expires_at>now() and j.status not in ('cancelled','closed')
   and (g.assignee_type<>'driver' or g.driver_membership_id=m.id)), '[]'::jsonb);
end; $$;
revoke all on function public.list_external_assignments(uuid) from public,anon,authenticated;
grant execute on function public.list_external_assignments(uuid) to service_role;

create function public.read_external_task(p_user uuid,p_access uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare g public.movement_access; m public.operations_movements; j public.operations_jobs;
begin
 g:=private.external_grant(p_user,p_access);
 select * into m from public.operations_movements where id=g.movement_id;
 select * into j from public.operations_jobs where id=m.job_id;
 return jsonb_build_object('grantId',g.id,'expiresAt',g.expires_at,'reference',j.job_number,'movementStatus',m.status,
 'assignee',g.assignee_name,'vehicle',g.vehicle_reference,'instructions',g.instructions,'operationsContact',g.operations_contact,
 'stops',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'address',address_text,'type',stop_type) order by sequence_number)
   from public.operations_stops where movement_id=m.id),'[]'::jsonb),
 'reports',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'review',review_status,'scan',scan_status,
   'hasProof',proof_path is not null,'observedAt',observed_at) order by received_at)
   from public.driver_reports where access_id=g.id),'[]'::jsonb));
end; $$;
revoke all on function public.read_external_task(uuid,uuid) from public,anon,authenticated;
grant execute on function public.read_external_task(uuid,uuid) to service_role;

-- Existing submit function can be reused after proving account authority in the
-- same transaction by a scoped private authority token. Only service_role can call it.
create or replace function private.driver_authority(p_hash text,p_redeem boolean default false)
returns public.movement_access language plpgsql security definer set search_path = '' as $$
declare g public.movement_access; m public.operations_movements; j public.operations_jobs;
 account_user uuid; account_access uuid;
begin
 if not p_redeem and p_hash ~ '^account:[0-9a-f-]{36}:[0-9a-f-]{36}$' then
   account_user:=split_part(p_hash,':',2)::uuid; account_access:=split_part(p_hash,':',3)::uuid;
   return private.external_grant(account_user,account_access);
 end if;
 select * into g from public.movement_access where case when p_redeem then token_hash=p_hash else session_hash=p_hash end;
 if not found then raise exception 'Task access unavailable' using errcode='42501'; end if;
 select * into m from public.operations_movements where id=g.movement_id;
 select * into j from public.operations_jobs where id=m.job_id for update;
 perform 1 from public.operations_movements where id=m.id for update;
 select * into g from public.movement_access where id=g.id for update;
 if g.revoked_at is not null or g.expires_at<=now() or j.status in ('cancelled','closed')
   or (p_redeem and g.redeemed_at is not null)
   or (not p_redeem and g.session_hash is distinct from p_hash)
   or (g.driver_membership_id is not null and not exists(select 1 from public.organization_memberships where id=g.driver_membership_id and is_active and role='driver'))
   or (g.assignee_membership_id is not null and not exists(select 1 from public.organization_memberships
     where id=g.assignee_membership_id and is_active and role::text=g.assignee_type))
   or exists(select 1 from public.driver_absences where driver_membership_id=g.driver_membership_id and revoked_at is null and starts_at<=now() and ends_at>now())
 then raise exception 'Task access unavailable' using errcode='42501'; end if;
 return g;
end; $$;
revoke all on function private.driver_authority(text,boolean) from public,anon,authenticated;
grant execute on function private.driver_authority(text,boolean) to service_role;
