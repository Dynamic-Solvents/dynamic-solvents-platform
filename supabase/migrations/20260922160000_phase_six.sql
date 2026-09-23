-- Phase 6: independent movements, verified dispatch facts and sourced charges.
alter table public.operations_jobs drop constraint if exists operations_jobs_status_check;
alter table public.operations_jobs add constraint operations_jobs_status_check
  check (status in ('draft','accepted','planned','ready','dispatched','partially_completed','completed','closed','cancelled'));
alter table public.operations_movements add column version integer not null default 1 check (version > 0);
alter table public.operations_movements add column handling_requirements text[] not null default '{}';
alter table public.operations_movements add column container_reference text;

create table public.operations_job_documents (
  organization_id uuid not null, job_id uuid not null, document_id uuid not null,
  linked_by uuid not null, linked_at timestamptz not null default now(),
  primary key(organization_id,job_id,document_id),
  foreign key(organization_id,job_id) references public.operations_jobs(organization_id,id),
  foreign key(organization_id,document_id) references public.source_documents(organization_id,id),
  foreign key(organization_id,linked_by) references public.organization_memberships(organization_id,id)
);
alter table public.operations_job_documents enable row level security;
revoke all on public.operations_job_documents from anon,authenticated;
grant all on public.operations_job_documents to service_role;

create table public.operations_readiness_facts (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null,
  movement_id uuid not null, code text not null check (code in
    ('cargo_checked','carrier_release','customs_cleared','terminal_available','empty_container_collected',
     'vgm_cutoff','terminal_acceptance','reefer_setpoint','dangerous_goods_docs','bonded_docs')),
  source_document_id uuid, review_note text not null check (length(trim(review_note)) between 3 and 500),
  verified_by uuid not null, verified_at timestamptz not null default now(), revoked_at timestamptz,
  unique(organization_id,movement_id,code),
  foreign key(organization_id,movement_id) references public.operations_movements(organization_id,id),
  foreign key(organization_id,source_document_id) references public.source_documents(organization_id,id),
  foreign key(organization_id,verified_by) references public.organization_memberships(organization_id,id),
  check (code='cargo_checked' or source_document_id is not null)
);
create index operations_readiness_movement_idx on public.operations_readiness_facts(movement_id) where revoked_at is null;

create table public.operations_internal_charges (
  id uuid primary key default gen_random_uuid(), organization_id uuid not null, job_id uuid not null,
  movement_id uuid, amount_minor bigint not null check (amount_minor >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  source_document_id uuid not null, description text not null check (length(trim(description)) between 3 and 240),
  recorded_by uuid not null, recorded_at timestamptz not null default now(), supersedes_id uuid,
  foreign key(organization_id,job_id) references public.operations_jobs(organization_id,id),
  foreign key(organization_id,movement_id) references public.operations_movements(organization_id,id),
  foreign key(organization_id,source_document_id) references public.source_documents(organization_id,id),
  foreign key(organization_id,recorded_by) references public.organization_memberships(organization_id,id),
  foreign key(supersedes_id) references public.operations_internal_charges(id)
);
create index operations_charges_job_idx on public.operations_internal_charges(job_id,recorded_at desc);
alter table public.operations_readiness_facts enable row level security;
alter table public.operations_internal_charges enable row level security;
revoke all on public.operations_readiness_facts,public.operations_internal_charges from anon,authenticated;
grant all on public.operations_readiness_facts,public.operations_internal_charges to service_role;

create function public.record_operations_document_scan(p_document uuid,p_sha text,p_clean boolean,p_reference text)
returns void language plpgsql security definer set search_path='' as $$
declare d public.source_documents;
begin
 select * into d from public.source_documents where id=p_document and sha256_hex=p_sha and source='upload' for update;
 if not found or d.scan_status<>'quarantined' then raise exception 'Scan target changed' using errcode='40001'; end if;
 update public.source_documents set scan_status=case when p_clean then 'clean' else 'rejected' end,
   scanned_at=now(),status=case when p_clean then 'needs_review' else 'rejected' end,
   rejection_reason=case when p_clean then null else 'Security scan rejected this file' end where id=d.id;
 insert into public.audit_events(organization_id,event_type,entity_type,entity_id,metadata)
 values(d.organization_id,'operations_document.scanned','source_document',d.id,jsonb_build_object('clean',p_clean,'reference',p_reference));
end $$;

create function public.link_operations_document(p_actor uuid,p_job uuid,p_document uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;
begin
 a:=private.phase6_staff(p_actor);
 if not exists(select 1 from public.operations_jobs where id=p_job and organization_id=a.organization_id)
   or not exists(select 1 from public.source_documents where id=p_document and organization_id=a.organization_id)
   then raise exception 'Job or document unavailable' using errcode='P0002'; end if;
 insert into public.operations_job_documents(organization_id,job_id,document_id,linked_by)
 values(a.organization_id,p_job,p_document,a.id) on conflict do nothing;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
 values(a.organization_id,a.user_id,a.id,'operations_document.linked','source_document',p_document,jsonb_build_object('job_id',p_job));
 return p_document;
end $$;

create function private.phase6_client_share_scope() returns trigger language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.operations_job_documents d where d.organization_id=new.operator_organization_id
   and d.job_id=new.job_id and d.document_id=new.document_id) then
   raise exception 'Document is not linked to this job' using errcode='23514';
 end if;
 return new;
end $$;
create trigger phase6_client_share_scope before insert or update of job_id,document_id on public.client_document_shares
for each row execute function private.phase6_client_share_scope();

create function public.verify_operations_document(p_actor uuid,p_document uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; d public.source_documents;
begin
 a:=private.phase6_staff(p_actor);
 select * into d from public.source_documents where id=p_document and organization_id=a.organization_id and source='upload' for update;
 if not found or d.status<>'needs_review' or d.scan_status<>'clean' then raise exception 'Clean document review required' using errcode='23514'; end if;
 update public.source_documents set status='verified',verified_at=now(),verified_by_membership_id=a.id where id=d.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id)
 values(a.organization_id,a.user_id,a.id,'operations_document.verified','source_document',d.id);
 return d.id;
end $$;

create function private.phase6_staff(p_actor uuid) returns public.organization_memberships
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in
   ('administrator','director_manager','portal_admin','operations_controller','coordinator','staff');
 if not found then raise exception 'Staff access required' using errcode='42501'; end if;
 return a;
end $$;

create function public.add_operations_movement(p_actor uuid,p_job uuid,p_expected_version integer,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; j public.operations_jobs; m public.operations_movements;
  stop_value jsonb; n integer:=0;
begin
 a:=private.phase6_staff(p_actor);
 select * into j from public.operations_jobs where id=p_job and organization_id=a.organization_id for update;
 if not found then raise exception 'Job unavailable' using errcode='P0002'; end if;
 if j.version<>p_expected_version then raise exception 'Job version conflict' using errcode='40001'; end if;
 if j.status not in ('draft','accepted','planned') then raise exception 'Job cannot add movements' using errcode='23514'; end if;
 if jsonb_typeof(p_input->'stops')<>'array' or jsonb_array_length(p_input->'stops') not between 2 and 12
   then raise exception 'Two to twelve stops required' using errcode='23514'; end if;
 insert into public.operations_movements(organization_id,job_id,sequence_number,handling_requirements,container_reference)
 values(a.organization_id,j.id,(select coalesce(max(sequence_number),0)+1 from public.operations_movements where job_id=j.id),
   coalesce(array(select jsonb_array_elements_text(p_input->'handlingRequirements')),'{}'::text[]),nullif(trim(p_input->>'containerReference'),'')) returning * into m;
 for stop_value in select value from jsonb_array_elements(p_input->'stops') loop
   n:=n+1;
   insert into public.operations_stops(organization_id,movement_id,sequence_number,stop_type,name,address_text)
   values(a.organization_id,m.id,n,stop_value->>'type',stop_value->>'name',stop_value->>'address');
 end loop;
 update public.operations_jobs set version=version+1 where id=j.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
 values(a.organization_id,a.user_id,a.id,'operations_movement.created','operations_movement',m.id,to_jsonb(m));
 return to_jsonb(m);
end $$;

create function public.record_operations_readiness(p_actor uuid,p_movement uuid,p_code text,p_document uuid,p_note text)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; m public.operations_movements; result_id uuid;
begin
 a:=private.phase6_staff(p_actor);
 select * into m from public.operations_movements where id=p_movement and organization_id=a.organization_id for update;
 if not found then raise exception 'Movement unavailable' using errcode='P0002'; end if;
 if m.status not in ('planned','ready') then raise exception 'Movement cannot change readiness' using errcode='23514'; end if;
 if p_code<>'cargo_checked' and p_document is null then raise exception 'Verified source document required' using errcode='23514'; end if;
 if p_document is not null and not exists(select 1 from public.source_documents d join public.operations_job_documents l
   on l.organization_id=d.organization_id and l.document_id=d.id join public.operations_jobs j on j.id=l.job_id
   where d.id=p_document and d.organization_id=a.organization_id and j.id=m.job_id and d.status='verified' and d.scan_status='clean')
   then raise exception 'Verified clean source document required' using errcode='23514'; end if;
 insert into public.operations_readiness_facts(organization_id,movement_id,code,source_document_id,review_note,verified_by)
 values(a.organization_id,m.id,p_code,p_document,trim(p_note),a.id)
 on conflict(organization_id,movement_id,code) do update set source_document_id=excluded.source_document_id,
   review_note=excluded.review_note,verified_by=excluded.verified_by,verified_at=now(),revoked_at=null
 returning id into result_id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
 values(a.organization_id,a.user_id,a.id,'operations_movement.readiness_reviewed','operations_movement',m.id,
   jsonb_build_object('code',p_code,'source_document_id',p_document,'note',p_note));
 return result_id;
end $$;

create function private.phase6_requirements_met(m public.operations_movements,j public.operations_jobs) returns boolean
language plpgsql security definer set search_path='' as $$
declare required_codes text[]:=array['cargo_checked']; required_code text;
begin
 if j.direction='import' and j.service_type in ('containerised','reefer') then
   required_codes:=required_codes||array['carrier_release','customs_cleared','terminal_available'];
 elsif j.direction='export' and j.service_type in ('containerised','reefer') then
   required_codes:=required_codes||array['empty_container_collected','customs_cleared','vgm_cutoff','terminal_acceptance'];
 end if;
 if j.service_type='reefer' or 'reefer'=any(m.handling_requirements) or 'reefer'=any(j.handling_requirements) then required_codes:=required_codes||array['reefer_setpoint']; end if;
 if 'dangerous_goods'=any(m.handling_requirements) or 'dangerous_goods'=any(j.handling_requirements) then required_codes:=required_codes||array['dangerous_goods_docs']; end if;
 if 'bonded'=any(m.handling_requirements) or 'bonded'=any(j.handling_requirements) then required_codes:=required_codes||array['bonded_docs']; end if;
 foreach required_code in array required_codes loop
   if not exists(select 1 from public.operations_readiness_facts f where f.movement_id=m.id and f.code=required_code and f.revoked_at is null
      and (f.source_document_id is null or exists(select 1 from public.source_documents d join public.operations_job_documents l
        on l.organization_id=d.organization_id and l.document_id=d.id
        where d.id=f.source_document_id and l.job_id=j.id and d.status='verified' and d.scan_status='clean')))
   then return false; end if;
 end loop;
 return true;
end $$;

create function public.record_operations_charge(p_actor uuid,p_job uuid,p_movement uuid,p_amount_minor bigint,
  p_currency text,p_document uuid,p_description text,p_supersedes uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; result_id uuid;
begin
 a:=private.phase6_staff(p_actor);
 if not exists(select 1 from public.operations_jobs where id=p_job and organization_id=a.organization_id) then raise exception 'Job unavailable' using errcode='P0002'; end if;
 if p_movement is not null and not exists(select 1 from public.operations_movements where id=p_movement and job_id=p_job and organization_id=a.organization_id)
   then raise exception 'Movement unavailable' using errcode='P0002'; end if;
 if not exists(select 1 from public.source_documents d join public.operations_job_documents l
   on l.organization_id=d.organization_id and l.document_id=d.id
   where d.id=p_document and d.organization_id=a.organization_id and l.job_id=p_job and d.status='verified' and d.scan_status='clean')
   then raise exception 'Verified source document required' using errcode='23514'; end if;
 if p_supersedes is not null and not exists(select 1 from public.operations_internal_charges where id=p_supersedes and job_id=p_job and organization_id=a.organization_id)
   then raise exception 'Earlier charge unavailable' using errcode='P0002'; end if;
 insert into public.operations_internal_charges(organization_id,job_id,movement_id,amount_minor,currency,source_document_id,description,recorded_by,supersedes_id)
 values(a.organization_id,p_job,p_movement,p_amount_minor,upper(p_currency),p_document,trim(p_description),a.id,p_supersedes) returning id into result_id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
 values(a.organization_id,a.user_id,a.id,'operations_charge.recorded','operations_charge',result_id,
   jsonb_build_object('job_id',p_job,'movement_id',p_movement,'amount_minor',p_amount_minor,'currency',upper(p_currency),'source_document_id',p_document,'supersedes_id',p_supersedes));
 return result_id;
end $$;

create function public.command_operations_movement(p_actor uuid,p_movement uuid,p_expected_movement_version integer,p_expected_job_version integer,p_command text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; m public.operations_movements; j public.operations_jobs; next_status text;
begin
 a:=private.phase6_staff(p_actor);
 select * into m from public.operations_movements where id=p_movement and organization_id=a.organization_id;
 if not found then raise exception 'Movement unavailable' using errcode='P0002'; end if;
 select * into j from public.operations_jobs where id=m.job_id for update;
 select * into m from public.operations_movements where id=p_movement for update;
 if j.version<>p_expected_job_version or m.version<>p_expected_movement_version then raise exception 'Version conflict' using errcode='40001'; end if;
 if j.status in ('draft','closed','cancelled') then raise exception 'Job cannot progress' using errcode='23514'; end if;
 next_status:=case when p_command='mark_ready' and m.status='planned' then 'ready'
   when p_command='dispatch' and m.status='ready' then 'dispatched'
   when p_command='complete' and m.status='dispatched' then 'completed'
   when p_command='cancel' and m.status in ('planned','ready','dispatched') then 'cancelled' else null end;
 if next_status is null then raise exception 'Movement command not allowed' using errcode='23514'; end if;
 if next_status='ready' and not private.phase6_requirements_met(m,j) then raise exception 'Readiness requirements missing' using errcode='23514'; end if;
 if next_status='dispatched' and not exists(select 1 from public.movement_access x where x.movement_id=m.id and x.revoked_at is null and x.expires_at>now())
   then raise exception 'Current assignment required' using errcode='23514'; end if;
 if next_status='completed' and not exists(select 1 from public.driver_reports r join public.movement_access x on x.id=r.access_id
   where x.movement_id=m.id and r.kind='completion' and r.review_status='verified' and r.scan_status='clean')
   then raise exception 'Reviewed completion proof required' using errcode='23514'; end if;
 update public.operations_movements set status=next_status,version=version+1 where id=m.id returning * into m;
 if next_status='cancelled' then update public.movement_access set revoked_at=now(),session_hash=null where movement_id=m.id and revoked_at is null; end if;
 update public.operations_jobs set status=case
   when not exists(select 1 from public.operations_movements where job_id=j.id and status<>'cancelled') then 'cancelled'
   when not exists(select 1 from public.operations_movements where job_id=j.id and status not in ('completed','cancelled'))
     and exists(select 1 from public.operations_movements where job_id=j.id and status='completed') then 'completed'
   when exists(select 1 from public.operations_movements where job_id=j.id and status='completed') then 'partially_completed'
   when exists(select 1 from public.operations_movements where job_id=j.id and status='dispatched') then 'dispatched'
   when not exists(select 1 from public.operations_movements where job_id=j.id and status not in ('ready','cancelled')) then 'ready'
   else 'planned' end,version=version+1 where id=j.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
 values(a.organization_id,a.user_id,a.id,'operations_movement.'||p_command,'operations_movement',m.id,
   jsonb_build_object('status',case p_command when 'mark_ready' then 'planned' when 'dispatch' then 'ready' when 'complete' then 'dispatched' else null end,'version',p_expected_movement_version),to_jsonb(m));
 return to_jsonb(m);
end $$;

-- The Phase 2 job guard assumed one movement. Keep its proof gate while
-- checking assignment only for movements that actually dispatched.
create or replace function private.enforce_driver_closure() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.status in ('completed','closed') and old.status<>new.status and (
   not exists(select 1 from public.operations_movements x where x.job_id=new.id and x.status='completed')
   or exists(select 1 from public.operations_movements x where x.job_id=new.id and x.status not in ('completed','cancelled'))
   or exists(select 1 from public.operations_movements x where x.job_id=new.id and x.status='completed' and not exists(
     select 1 from public.driver_reports r join public.movement_access a on a.id=r.access_id
     where a.movement_id=x.id and r.kind='completion' and r.review_status='verified' and r.scan_status='clean'))
 ) then raise exception 'Reviewed completion proof is required for each completed movement' using errcode='23514'; end if;
 if new.status='dispatched' and old.status<>new.status and (
   not exists(select 1 from public.operations_movements x where x.job_id=new.id and x.status='dispatched')
   or exists(select 1 from public.operations_movements x where x.job_id=new.id and x.status='dispatched' and not exists(
     select 1 from public.movement_access a where a.movement_id=x.id and a.revoked_at is null and a.expires_at>now()))
 ) then raise exception 'Current assignment required before dispatch' using errcode='23514'; end if;
 return new;
end $$;

-- Job-level commands may not advance or complete sibling movements in a batch.
create or replace function public.command_operations_job(actor_membership_id uuid, job_id uuid, expected_version integer, command_name text, evidence_reference text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; j public.operations_jobs; next_status text;
begin
 a:=private.phase6_staff(actor_membership_id);
 select * into j from public.operations_jobs where id=job_id and organization_id=a.organization_id for update;
 if not found then raise exception 'Job unavailable' using errcode='P0002'; end if;
 if j.version<>expected_version then raise exception 'Job version conflict' using errcode='40001'; end if;
 next_status:=case when command_name='accept' and j.status='draft' then 'accepted'
   when command_name='plan' and j.status='accepted' then 'planned'
   when command_name='close' and j.status='completed' and length(trim(coalesce(evidence_reference,'')))>=3 then 'closed'
   when command_name='cancel' and j.status in ('draft','accepted','planned','ready','dispatched')
     and not exists(select 1 from public.operations_movements x where x.job_id=j.id and x.status='completed') then 'cancelled'
   else null end;
 if next_status is null then raise exception 'Job command not allowed' using errcode='23514'; end if;
 update public.operations_jobs set status=next_status,version=version+1,
   closure_evidence_reference=case when next_status='closed' then evidence_reference else closure_evidence_reference end
 where id=j.id returning * into j;
 if next_status='cancelled' then
   update public.operations_movements set status='cancelled',version=version+1 where operations_movements.job_id=j.id and operations_movements.status<>'cancelled';
   update public.movement_access set revoked_at=now(),session_hash=null where movement_id in
     (select x.id from public.operations_movements x where x.job_id=j.id) and revoked_at is null;
 end if;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
 values(a.organization_id,a.user_id,a.id,'operations_job.'||command_name,'operations_job',j.id,to_jsonb(j));
 return to_jsonb(j);
end $$;

revoke all on function private.phase6_staff(uuid),private.phase6_requirements_met(public.operations_movements,public.operations_jobs) from public,anon,authenticated;
revoke all on function public.add_operations_movement(uuid,uuid,integer,jsonb),public.record_operations_readiness(uuid,uuid,text,uuid,text),public.command_operations_movement(uuid,uuid,integer,integer,text),public.record_operations_charge(uuid,uuid,uuid,bigint,text,uuid,text,uuid),public.link_operations_document(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function private.phase6_staff(uuid),private.phase6_requirements_met(public.operations_movements,public.operations_jobs) to service_role;
grant execute on function public.add_operations_movement(uuid,uuid,integer,jsonb),public.record_operations_readiness(uuid,uuid,text,uuid,text),public.command_operations_movement(uuid,uuid,integer,integer,text),public.record_operations_charge(uuid,uuid,uuid,bigint,text,uuid,text,uuid),public.link_operations_document(uuid,uuid,uuid) to service_role;
revoke all on function private.phase6_client_share_scope() from public,anon,authenticated;
grant execute on function private.phase6_client_share_scope() to service_role;
revoke all on function public.record_operations_document_scan(uuid,text,boolean,text),public.verify_operations_document(uuid,uuid) from public,anon,authenticated;
grant execute on function public.record_operations_document_scan(uuid,text,boolean,text),public.verify_operations_document(uuid,uuid) to service_role;

-- A remaining movement must still be assignable after a sibling completes.
create or replace function public.issue_movement_access(p_actor uuid,p_user uuid,p_input jsonb,p_token_hash text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare a public.organization_memberships; m public.operations_movements; j public.operations_jobs; g public.movement_access;
begin
 a := private.execution_staff(p_actor,p_user);
 -- Serialize capacity checks within this small fleet before locking the job.
 perform 1 from public.organizations where id=a.organization_id for update;
 select * into m from public.operations_movements where id=(p_input->>'movementId')::uuid and organization_id=a.organization_id;
 if not found then raise exception 'Movement unavailable' using errcode='42501'; end if;
 select * into j from public.operations_jobs where id=m.job_id for update;
 perform 1 from public.operations_movements where id=m.id for update;
 if j.version <> (p_input->>'expectedVersion')::integer then raise exception 'Version conflict' using errcode='40001'; end if;
 if m.status in ('completed','cancelled') then raise exception 'Movement cannot be assigned' using errcode='23514'; end if;
 if j.status not in ('accepted','planned','ready','dispatched','partially_completed') then raise exception 'Job cannot be assigned' using errcode='23514'; end if;
 if (p_input->>'expiresAt')::timestamptz <= now() or (p_input->>'expiresAt')::timestamptz > now()+interval '7 days' then raise exception 'Invalid expiry' using errcode='23514'; end if;
 if p_input->>'assigneeType' = 'driver' and not exists (select 1 from public.organization_memberships where id=(p_input->>'driverMembershipId')::uuid and organization_id=a.organization_id and role='driver' and is_active) then raise exception 'Active driver required' using errcode='23514'; end if;
 if exists(select 1 from public.driver_absences where driver_membership_id=(p_input->>'driverMembershipId')::uuid and revoked_at is null and starts_at<(p_input->>'expiresAt')::timestamptz and ends_at>now()) then raise exception 'Driver unavailable' using errcode='23514'; end if;
 if exists(select 1 from public.movement_access occupied join public.operations_movements x on x.id=occupied.movement_id join public.operations_jobs y on y.id=x.job_id
   where occupied.organization_id=a.organization_id and occupied.movement_id<>m.id and occupied.revoked_at is null and occupied.expires_at>now() and y.status not in ('completed','closed','cancelled')
   and (upper(trim(occupied.vehicle_reference))=upper(trim(p_input->>'vehicleReference')) or occupied.driver_membership_id=(p_input->>'driverMembershipId')::uuid))
 then raise exception 'Driver or vehicle already assigned' using errcode='23514'; end if;
 update public.movement_access set revoked_at=now(), session_hash=null where movement_id=m.id and revoked_at is null;
 insert into public.movement_access(organization_id,movement_id,assignee_type,assignee_name,driver_membership_id,vehicle_reference,instructions,operations_contact,token_hash,expires_at)
 values(a.organization_id,m.id,p_input->>'assigneeType',p_input->>'assigneeName',(p_input->>'driverMembershipId')::uuid,p_input->>'vehicleReference',coalesce(p_input->>'instructions',''),p_input->>'operationsContact',p_token_hash,(p_input->>'expiresAt')::timestamptz) returning * into g;
 update public.operations_movements set assigned_driver_membership_id=g.driver_membership_id,vehicle_reference=g.vehicle_reference where id=m.id;
 update public.operations_jobs set version=version+1 where id=j.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,metadata)
 values(a.organization_id,p_user,p_actor,'movement.assigned','movement',m.id,jsonb_build_object('access_id',g.id,'assignee_type',g.assignee_type));
 return jsonb_build_object('id',g.id,'expiresAt',g.expires_at,'version',j.version+1);
end; $$;

-- Consistent lock order: job, movement, access. Reassignment and replay serialize.
