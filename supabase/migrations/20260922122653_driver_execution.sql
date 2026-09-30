-- Phase 2. Task links contain a one-time secret; only hashes enter the database.
-- All commands use the server role and revalidate current authority under locks.
create table public.movement_access (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  movement_id uuid not null,
  assignee_type text not null check (assignee_type in ('driver','subcontractor')),
  assignee_name text not null check (length(assignee_name) between 1 and 160),
  driver_membership_id uuid,
  vehicle_reference text not null,
  instructions text not null default '',
  operations_contact text not null,
  token_hash text not null unique check (token_hash ~ '^[a-f0-9]{64}$'),
  session_hash text unique check (session_hash ~ '^[a-f0-9]{64}$'),
  redeemed_at timestamptz,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,movement_id) references public.operations_movements(organization_id,id),
  foreign key (organization_id,driver_membership_id) references public.organization_memberships(organization_id,id),
  check ((assignee_type = 'driver') = (driver_membership_id is not null)),
  check (expires_at > created_at)
);
create unique index movement_access_one_current on public.movement_access(movement_id) where revoked_at is null;
create table public.driver_reports (
  id uuid primary key,
  organization_id uuid not null,
  access_id uuid not null,
  kind text not null check (kind in ('acknowledge','arrived','collected','problem','reefer_check','completion')),
  observed_at timestamptz not null,
  received_at timestamptz not null default now(),
  payload jsonb not null,
  payload_hash text not null check (payload_hash ~ '^[a-f0-9]{64}$'),
  proof_path text,
  proof_sha256 text,
  scan_status text not null default 'quarantined' check (scan_status in ('quarantined','clean','rejected')),
  scanned_at timestamptz,
  scan_reference text,
  review_status text not null default 'pending' check (review_status in ('pending','verified','rejected')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text,
  unique (organization_id,id),
  foreign key (organization_id,access_id) references public.movement_access(organization_id,id),
  foreign key (organization_id,reviewed_by) references public.organization_memberships(organization_id,id),
  check (kind <> 'completion' or proof_path is not null),
  check (review_status <> 'verified' or proof_path is null or scan_status = 'clean')
);
create index driver_reports_access on public.driver_reports(access_id, received_at);
create table public.driver_absences (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, driver_membership_id uuid not null,
 starts_at timestamptz not null, ends_at timestamptz not null, created_by uuid not null, revoked_at timestamptz,
 foreign key(organization_id,driver_membership_id) references public.organization_memberships(organization_id,id),
 foreign key(organization_id,created_by) references public.organization_memberships(organization_id,id),
 check(ends_at > starts_at)
);
alter table public.driver_absences enable row level security;
revoke all on public.driver_absences from public,anon,authenticated;
grant all on public.driver_absences to service_role;
alter table public.movement_access enable row level security;
alter table public.driver_reports enable row level security;
revoke all on public.movement_access, public.driver_reports from public, anon, authenticated;
grant all on public.movement_access, public.driver_reports to service_role;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('driver-evidence','driver-evidence',false,2097152,array['image/jpeg','image/png','application/pdf'])
on conflict (id) do nothing;

create function private.execution_staff(p_actor uuid, p_user uuid)
returns public.organization_memberships language plpgsql security invoker set search_path = '' as $$
declare a public.organization_memberships;
begin
 select * into a from public.organization_memberships where id=p_actor and user_id=p_user and is_active
 and role::text in ('administrator','director_manager','portal_admin','operations_controller','coordinator','staff');
 if not found then raise exception 'Staff access required' using errcode='42501'; end if;
 return a;
end; $$;

create function public.issue_movement_access(p_actor uuid,p_user uuid,p_input jsonb,p_token_hash text)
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
 if j.status not in ('accepted','planned','ready','dispatched') then raise exception 'Job cannot be assigned' using errcode='23514'; end if;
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
create function private.driver_authority(p_hash text, p_redeem boolean default false)
returns public.movement_access language plpgsql security invoker set search_path = '' as $$
declare g public.movement_access; m public.operations_movements; j public.operations_jobs;
begin
 select * into g from public.movement_access where case when p_redeem then token_hash=p_hash else session_hash=p_hash end;
 if not found then raise exception 'Task access unavailable' using errcode='42501'; end if;
 select * into m from public.operations_movements where id=g.movement_id;
 select * into j from public.operations_jobs where id=m.job_id for update;
 perform 1 from public.operations_movements where id=m.id for update;
 select * into g from public.movement_access where id=g.id for update;
 if g.revoked_at is not null or g.expires_at <= now() or j.status in ('cancelled','closed')
   or (p_redeem and g.redeemed_at is not null)
   or (not p_redeem and g.session_hash is distinct from p_hash)
   or (g.driver_membership_id is not null and not exists(select 1 from public.organization_memberships where id=g.driver_membership_id and is_active and role='driver'))
   or exists(select 1 from public.driver_absences where driver_membership_id=g.driver_membership_id and revoked_at is null and starts_at<=now() and ends_at>now())
 then raise exception 'Task access unavailable' using errcode='42501'; end if;
 return g;
end; $$;

create function public.redeem_movement_access(p_token_hash text,p_session_hash text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.movement_access;
begin
 g := private.driver_authority(p_token_hash,true);
 update public.movement_access set redeemed_at=now(),session_hash=p_session_hash where id=g.id;
 return jsonb_build_object('id',g.id,'expiresAt',g.expires_at);
end; $$;

create function public.read_driver_task(p_session_hash text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.movement_access; m public.operations_movements; j public.operations_jobs;
begin
 g := private.driver_authority(p_session_hash);
 select * into m from public.operations_movements where id=g.movement_id;
 select * into j from public.operations_jobs where id=m.job_id;
 -- Explicit projection: no customer rates, raw work orders, staff IDs or GPS.
 return jsonb_build_object('grantId',g.id,'expiresAt',g.expires_at,'reference',j.job_number,'movementStatus',m.status,
 'assignee',g.assignee_name,'vehicle',g.vehicle_reference,'instructions',g.instructions,'operationsContact',g.operations_contact,
 'stops',coalesce((select jsonb_agg(jsonb_build_object('id',id,'name',name,'address',address_text,'type',stop_type) order by sequence_number) from public.operations_stops where movement_id=m.id),'[]'::jsonb),
 'reports',coalesce((select jsonb_agg(jsonb_build_object('id',id,'kind',kind,'review',review_status,'scan',scan_status,'hasProof',proof_path is not null,'observedAt',observed_at) order by received_at) from public.driver_reports where access_id=g.id),'[]'::jsonb));
end; $$;

create function public.submit_driver_report(p_session_hash text,p_report jsonb,p_hash text,p_proof_path text default null,p_proof_sha text default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare g public.movement_access; existing public.driver_reports; m public.operations_movements;
begin
 g := private.driver_authority(p_session_hash);
 if (p_report->>'grantId')::uuid is distinct from g.id then raise exception 'Assignment changed' using errcode='42501'; end if;
 select * into existing from public.driver_reports where id=(p_report->>'id')::uuid;
 if found then
   if existing.access_id <> g.id or existing.payload_hash <> p_hash then raise exception 'Submission conflict' using errcode='23505'; end if;
   return jsonb_build_object('id',existing.id,'received',true);
 end if;
 select * into m from public.operations_movements where id=g.movement_id;
 if m.status in ('cancelled','completed') then raise exception 'Movement no longer accepts reports' using errcode='23514'; end if;
 if (select count(*) from public.driver_reports where access_id=g.id) >= 200 then raise exception 'Report limit reached; contact operations' using errcode='23514'; end if;
 if p_report->>'kind' in ('arrived','collected') and not exists (select 1 from public.operations_stops where id=(p_report->>'stopId')::uuid and movement_id=g.movement_id) then raise exception 'Stop not assigned' using errcode='42501'; end if;
 if p_report->>'kind'='problem' and length(trim(coalesce(p_report->>'note',''))) = 0 then raise exception 'Problem details required'; end if;
 if p_report->>'kind'='reefer_check' and (p_report->>'unit' not in ('C','F') or p_report->>'unit' is null or p_report->>'temperature' is null) then raise exception 'Temperature and units required'; end if;
 if p_proof_path is not null and (p_proof_sha is null or p_proof_sha !~ '^[a-f0-9]{64}$' or p_proof_path <> g.id::text || '/' || (p_report->>'id') || '/' || p_proof_sha) then raise exception 'Invalid evidence scope'; end if;
 insert into public.driver_reports(id,organization_id,access_id,kind,observed_at,payload,payload_hash,proof_path,proof_sha256)
 values((p_report->>'id')::uuid,g.organization_id,g.id,p_report->>'kind',(p_report->>'occurredAt')::timestamptz,p_report,p_hash,p_proof_path,p_proof_sha);
 insert into public.audit_events(organization_id,event_type,entity_type,entity_id,metadata)
 values(g.organization_id,'driver.report_received','movement',g.movement_id,jsonb_build_object('report_id',p_report->>'id','access_id',g.id,'kind',p_report->>'kind'));
 return jsonb_build_object('id',p_report->>'id','received',true);
end; $$;

create function public.revoke_movement_access(p_actor uuid,p_user uuid,p_access uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare a public.organization_memberships; g public.movement_access; m public.operations_movements;
begin
 a := private.execution_staff(p_actor,p_user);
 select * into g from public.movement_access where id=p_access and organization_id=a.organization_id;
 if not found then raise exception 'Access unavailable' using errcode='42501'; end if;
 select * into m from public.operations_movements where id=g.movement_id;
 perform 1 from public.operations_jobs where id=m.job_id for update;
 perform 1 from public.operations_movements where id=m.id for update;
 update public.movement_access set revoked_at=coalesce(revoked_at,now()),session_hash=null where id=g.id;
 update public.operations_jobs set version=version+1 where id=m.job_id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id) values(a.organization_id,p_user,p_actor,'movement.access_revoked','movement_access',g.id);
end; $$;
create function public.end_driver_session(p_session_hash text)
returns void language sql security invoker set search_path = '' as $$
 update public.movement_access set session_hash=null where session_hash=p_session_hash;
$$;

create function public.review_driver_report(p_actor uuid,p_user uuid,p_report uuid,p_decision text,p_note text)
returns void language plpgsql security invoker set search_path = '' as $$
declare a public.organization_memberships; r public.driver_reports; g public.movement_access; m public.operations_movements;
begin
 a := private.execution_staff(p_actor,p_user);
 select * into r from public.driver_reports where id=p_report and organization_id=a.organization_id;
 if not found then raise exception 'Report unavailable' using errcode='42501'; end if;
 select * into g from public.movement_access where id=r.access_id;
 select * into m from public.operations_movements where id=g.movement_id;
 perform 1 from public.operations_jobs where id=m.job_id for update;
 select * into r from public.driver_reports where id=r.id for update;
 if p_decision not in ('verified','rejected') or length(trim(p_note)) < 3 then raise exception 'Review reason required' using errcode='23514'; end if;
 if r.review_status <> 'pending' then raise exception 'Already reviewed' using errcode='40001'; end if;
 if p_decision='verified' and r.proof_path is not null and r.scan_status <> 'clean' then raise exception 'Evidence must pass scanning first' using errcode='23514'; end if;
 if p_decision='verified' and r.kind='completion' and exists(select 1 from public.operations_jobs where id=m.job_id and (service_type='reefer' or 'reefer'=any(handling_requirements)))
 and not exists(select 1 from public.driver_reports c where c.access_id=g.id and c.kind='reefer_check' and c.review_status='verified')
 then raise exception 'Verified reefer check required' using errcode='23514'; end if;
 update public.driver_reports set review_status=p_decision,reviewed_by=p_actor,reviewed_at=now(),review_note=p_note where id=r.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,metadata)
 values(a.organization_id,p_user,p_actor,'driver.report_reviewed','driver_report',r.id,jsonb_build_object('decision',p_decision,'reason',p_note));
end; $$;

create function public.set_driver_absence(p_actor uuid,p_user uuid,p_driver uuid,p_start timestamptz,p_end timestamptz)
returns void language plpgsql security invoker set search_path = '' as $$
declare a public.organization_memberships;
begin
 a := private.execution_staff(p_actor,p_user);
 perform 1 from public.organizations where id=a.organization_id for update;
 if not exists(select 1 from public.organization_memberships where id=p_driver and organization_id=a.organization_id and role='driver' and is_active) then raise exception 'Driver unavailable' using errcode='42501'; end if;
 insert into public.driver_absences(organization_id,driver_membership_id,starts_at,ends_at,created_by) values(a.organization_id,p_driver,p_start,p_end,p_actor);
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id) values(a.organization_id,p_user,p_actor,'driver.absence_recorded','membership',p_driver);
end; $$;

create function public.cancel_driver_absence(p_actor uuid,p_user uuid,p_absence uuid)
returns void language plpgsql security invoker set search_path = '' as $$
declare a public.organization_memberships;
begin
 a := private.execution_staff(p_actor,p_user);
 perform 1 from public.organizations where id=a.organization_id for update;
 update public.driver_absences set revoked_at=now() where id=p_absence and organization_id=a.organization_id and revoked_at is null;
 if not found then raise exception 'Absence unavailable' using errcode='42501'; end if;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id) values(a.organization_id,p_user,p_actor,'driver.absence_cancelled','driver_absence',p_absence);
end; $$;

-- Trusted scanner integration only. There is deliberately no browser scan bypass.
create function public.record_driver_scan(p_report uuid,p_sha text,p_clean boolean,p_reference text)
returns void language plpgsql security invoker set search_path = '' as $$
begin
 if p_reference is null or length(trim(p_reference)) < 3 then raise exception 'Scanner reference required'; end if;
 update public.driver_reports set scan_status=case when p_clean then 'clean' else 'rejected' end,scanned_at=now(),scan_reference=p_reference
 where id=p_report and proof_sha256=p_sha and scan_status='quarantined';
 if not found then raise exception 'Scan target changed' using errcode='40001'; end if;
 insert into public.audit_events(organization_id,event_type,entity_type,entity_id,metadata)
 select organization_id,'driver.proof_scanned','driver_report',id,jsonb_build_object('clean',p_clean,'reference',p_reference) from public.driver_reports where id=p_report;
end; $$;

-- Driver reports never directly complete jobs. Closure requires reviewed,
-- scan-clean proof for every movement, replacing the free-text-only shortcut.
create function private.enforce_driver_closure() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 if new.status in ('completed','closed') and old.status <> new.status and (
   not exists(select 1 from public.operations_movements where job_id=new.id)
   or exists(select 1 from public.operations_movements m where m.job_id=new.id and not exists(
    select 1 from public.driver_reports r join public.movement_access a on a.id=r.access_id
    where a.movement_id=m.id and r.kind='completion' and r.review_status='verified' and r.scan_status='clean'))
 ) then raise exception 'Reviewed completion proof is required for each movement' using errcode='23514'; end if;
 if new.status='dispatched' and old.status <> 'dispatched' and exists(
   select 1 from public.operations_movements m where m.job_id=new.id and not exists(
     select 1 from public.movement_access a where a.movement_id=m.id and a.revoked_at is null and a.expires_at > now())
 ) then raise exception 'Current assignment required before dispatch' using errcode='23514'; end if;
 return new;
end; $$;
create trigger operations_jobs_driver_guards before update of status on public.operations_jobs for each row execute function private.enforce_driver_closure();

revoke all on function private.execution_staff(uuid,uuid),private.driver_authority(text,boolean),private.enforce_driver_closure() from public,anon,authenticated;
grant execute on function private.execution_staff(uuid,uuid),private.driver_authority(text,boolean),private.enforce_driver_closure() to service_role;
grant usage on schema private to service_role;
revoke all on function public.set_driver_absence(uuid,uuid,uuid,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.set_driver_absence(uuid,uuid,uuid,timestamptz,timestamptz) to service_role;
revoke all on function public.cancel_driver_absence(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.cancel_driver_absence(uuid,uuid,uuid) to service_role;
revoke all on function public.issue_movement_access(uuid,uuid,jsonb,text),public.redeem_movement_access(text,text),public.read_driver_task(text),public.submit_driver_report(text,jsonb,text,text,text),public.revoke_movement_access(uuid,uuid,uuid),public.end_driver_session(text),public.review_driver_report(uuid,uuid,uuid,text,text),public.record_driver_scan(uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function public.issue_movement_access(uuid,uuid,jsonb,text),public.redeem_movement_access(text,text),public.read_driver_task(text),public.submit_driver_report(text,jsonb,text,text,text),public.revoke_movement_access(uuid,uuid,uuid),public.end_driver_session(text),public.review_driver_report(uuid,uuid,uuid,text,text),public.record_driver_scan(uuid,text,boolean,text) to service_role;
