-- Phase 4 local ingestion and fleet foundations. Live provider adapters start disabled.
create table public.source_report_imports (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 uploaded_by uuid not null, source_name text not null check(length(source_name) between 2 and 120),
 storage_path text not null unique, sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 status text not null default 'quarantined' check(status in ('quarantined','processing','review','invalid','rejected')),
 scan_status text not null default 'quarantined' check(scan_status in ('quarantined','clean','rejected')),
 scan_reference text, parser_version text, reported_at timestamptz, reported_at_raw text, retrieved_at timestamptz not null default now(),
 expected_rows integer, extracted_rows integer, page_numbers integer[], issues jsonb not null default '[]'::jsonb, warnings jsonb not null default '[]'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(organization_id,sha256), unique(organization_id,id),
 foreign key(organization_id,uploaded_by) references public.organization_memberships(organization_id,id)
);
create table public.source_report_rows (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, report_id uuid not null,
 line_number integer not null, container_number text not null, terminal_code text not null,
 booking_reference text, visit_reference text, raw_status text not null, raw_hold text, raw_last_free text,
 raw_line text not null, fingerprint text not null check(fingerprint ~ '^[a-f0-9]{64}$'),
 review_status text not null default 'pending' check(review_status in ('pending','matched','rejected','duplicate','conflict','stale')),
 job_id uuid, supersedes_row_id uuid references public.source_report_rows(id), reviewed_by uuid, reviewed_at timestamptz, review_note text,
 unique(organization_id,id), unique(organization_id,report_id,line_number),
 foreign key(organization_id,report_id) references public.source_report_imports(organization_id,id),
 foreign key(organization_id,job_id) references public.operations_jobs(organization_id,id),
 foreign key(organization_id,reviewed_by) references public.organization_memberships(organization_id,id)
);
create index source_report_rows_review_idx on public.source_report_rows(organization_id,review_status,report_id);
create table public.operations_source_refs (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, job_id uuid not null,
 container_number text not null check(container_number ~ '^[A-Z]{4}[0-9]{7}$'), terminal_code text not null,
 booking_reference text, visit_reference text, active boolean not null default true, created_at timestamptz not null default now(),
 foreign key(organization_id,job_id) references public.operations_jobs(organization_id,id),
 check(booking_reference is not null or visit_reference is not null)
);
create index operations_source_refs_match_idx on public.operations_source_refs(organization_id,container_number,terminal_code) where active;
create table public.fleet_vehicles (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 reference text not null check(length(trim(reference)) between 2 and 80), tracker_identifier text,
 active boolean not null default true, created_at timestamptz not null default now(),
 unique(organization_id,id), unique(organization_id,reference), unique(organization_id,tracker_identifier)
);
create table public.fleet_observations (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, vehicle_id uuid not null,
 provider text not null, provider_observation_id text not null, observed_at timestamptz not null,
 received_at timestamptz not null default now(), latitude numeric(9,6) not null check(latitude between -90 and 90),
 longitude numeric(9,6) not null check(longitude between -180 and 180),
 movement_id uuid, assignment_id uuid, raw_sha256 text not null check(raw_sha256 ~ '^[a-f0-9]{64}$'),
 unique(organization_id,provider,provider_observation_id),
 foreign key(organization_id,vehicle_id) references public.fleet_vehicles(organization_id,id),
 foreign key(organization_id,movement_id) references public.operations_movements(organization_id,id),
 foreign key(organization_id,assignment_id) references public.movement_access(organization_id,id)
);
create index fleet_observations_latest_idx on public.fleet_observations(organization_id,vehicle_id,observed_at desc);
create table public.phase4_adapter_controls (
 organization_id uuid not null references public.organizations(id), provider text not null check(provider in ('navis','ezitrack')),
 enabled boolean not null default false, last_success_at timestamptz, last_attempt_at timestamptz,
 last_error text, expected_interval_minutes integer check(expected_interval_minutes>0),
 primary key(organization_id,provider)
);
alter table public.source_report_imports enable row level security;
alter table public.source_report_rows enable row level security;
alter table public.operations_source_refs enable row level security;
alter table public.fleet_vehicles enable row level security;
alter table public.fleet_observations enable row level security;
alter table public.phase4_adapter_controls enable row level security;
revoke all on public.source_report_imports,public.source_report_rows,public.operations_source_refs,
 public.fleet_vehicles,public.fleet_observations,public.phase4_adapter_controls from public,anon,authenticated;
grant all on public.source_report_imports,public.source_report_rows,public.operations_source_refs,
 public.fleet_vehicles,public.fleet_observations,public.phase4_adapter_controls to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('source-reports','source-reports',false,10485760,array['application/pdf']) on conflict(id) do nothing;

create function public.create_source_report(p_actor uuid,p_sha text,p_path text,p_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin','operations_controller','coordinator','staff');
 if not found then raise exception 'staff required' using errcode='42501'; end if;
 if p_sha !~ '^[a-f0-9]{64}$' or p_path !~ '^[a-f0-9-]{36}/[a-f0-9]{64}\.pdf$' or length(trim(p_name)) not between 2 and 120 then raise exception 'invalid report'; end if;
 insert into public.source_report_imports(organization_id,uploaded_by,source_name,storage_path,sha256)
 values(a.organization_id,a.id,p_name,p_path,p_sha) on conflict(organization_id,sha256) do nothing returning id into v_id;
 if v_id is null then select id into v_id from public.source_report_imports where organization_id=a.organization_id and sha256=p_sha; end if;
 return v_id;
end; $$;

create function public.add_operations_source_ref(p_actor uuid,p_job uuid,p_container text,p_terminal text,p_booking text,p_visit text)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin','operations_controller','coordinator','staff');
 if not found or not exists(select 1 from public.operations_jobs where id=p_job and organization_id=a.organization_id) then raise exception 'job unavailable'; end if;
 if p_container !~ '^[A-Z]{4}[0-9]{7}$' or length(trim(p_terminal))<2 or (nullif(trim(p_booking),'') is null and nullif(trim(p_visit),'') is null) then raise exception 'container and matching context required'; end if;
 insert into public.operations_source_refs(organization_id,job_id,container_number,terminal_code,booking_reference,visit_reference)
 values(a.organization_id,p_job,p_container,upper(trim(p_terminal)),nullif(trim(p_booking),''),nullif(trim(p_visit),'')) returning id into v_id;
 return v_id;
end; $$;

create function public.register_fleet_vehicle(p_actor uuid,p_reference text,p_tracker text)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin');
 if not found then raise exception 'admin required' using errcode='42501'; end if;
 if length(trim(p_reference)) not between 2 and 80 or (p_tracker is not null and length(trim(p_tracker)) not between 2 and 120) then raise exception 'invalid vehicle'; end if;
 insert into public.fleet_vehicles(organization_id,reference,tracker_identifier) values(a.organization_id,trim(p_reference),nullif(trim(p_tracker),'')) returning id into v_id;
 return v_id;
end; $$;

create function public.record_fleet_observation(p_org uuid,p_tracker text,p_provider_id text,p_observed timestamptz,p_lat numeric,p_lon numeric,p_sha text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v public.fleet_vehicles; assignment public.movement_access; v_id uuid;
begin
 select * into v from public.fleet_vehicles where organization_id=p_org and tracker_identifier=p_tracker and active;
 if not found then raise exception 'unregistered tracker'; end if;
 if p_observed>now()+interval '5 minutes' or p_observed<now()-interval '30 days' or p_lat not between -90 and 90 or p_lon not between -180 and 180
   or length(trim(p_provider_id))<3 or p_sha !~ '^[a-f0-9]{64}$' then raise exception 'invalid observation'; end if;
 select * into assignment from public.movement_access a where a.organization_id=p_org and upper(trim(a.vehicle_reference))=upper(trim(v.reference))
   and a.created_at<=p_observed and a.expires_at>p_observed and (a.revoked_at is null or a.revoked_at>p_observed)
   order by a.created_at desc limit 1;
 insert into public.fleet_observations(organization_id,vehicle_id,provider,provider_observation_id,observed_at,latitude,longitude,movement_id,assignment_id,raw_sha256)
 values(p_org,v.id,'ezitrack',p_provider_id,p_observed,p_lat,p_lon,assignment.movement_id,assignment.id,p_sha)
 on conflict(organization_id,provider,provider_observation_id) do nothing returning id into v_id;
 if v_id is null then select id into v_id from public.fleet_observations where organization_id=p_org and provider='ezitrack' and provider_observation_id=p_provider_id and raw_sha256=p_sha;
   if v_id is null then raise exception 'observation replay conflict'; end if;
 end if;
 return v_id;
end; $$;

create view public.fleet_latest_observations as
 select v.organization_id,v.id vehicle_id,v.reference,v.tracker_identifier,v.active,o.id observation_id,o.observed_at,o.received_at,o.latitude,o.longitude,o.movement_id,o.assignment_id
 from public.fleet_vehicles v left join lateral
 (select * from public.fleet_observations where vehicle_id=v.id and organization_id=v.organization_id order by observed_at desc limit 1) o on true;
revoke all on public.fleet_latest_observations from public,anon,authenticated;
grant select on public.fleet_latest_observations to service_role;

alter table public.notification_outbox add column if not exists lease_token uuid;
alter table public.notification_outbox add column if not exists lease_until timestamptz;
create function public.claim_operations_notifications(p_limit integer default 20)
returns table(id uuid,organization_id uuid,alert_id uuid,recipient_membership_id uuid,idempotency_key text,payload jsonb,lease_token uuid)
language sql security definer set search_path='' as $$
 with due as (select o.id from public.notification_outbox o where o.channel='email'
   and ((o.status in ('pending','failed') and o.available_at<=now()) or (o.status='processing' and o.lease_until<now()))
   order by o.available_at for update skip locked limit least(greatest(p_limit,1),20)),
 claim as (update public.notification_outbox o set status='processing',locked_at=now(),locked_by='phase4-worker',
   lease_until=now()+interval '5 minutes',lease_token=gen_random_uuid(),attempt_count=attempt_count+1
   from due where o.id=due.id returning o.*)
 select c.id,c.organization_id,c.alert_id,c.recipient_membership_id,c.idempotency_key,c.payload,c.lease_token from claim c;
$$;
create function public.finish_operations_notification(p_id uuid,p_token uuid,p_sent boolean,p_provider_id text default null)
returns void language plpgsql security definer set search_path='' as $$
declare o public.notification_outbox;
begin
 select * into o from public.notification_outbox where id=p_id and lease_token=p_token and status='processing' for update;
 if not found then raise exception 'notification lease expired'; end if;
 insert into public.notification_attempts(organization_id,outbox_id,attempt_number,provider,provider_message_id,status,error_code)
 values(o.organization_id,o.id,o.attempt_count,'resend',p_provider_id,case when p_sent then 'sent'::public.delivery_status else 'failed'::public.delivery_status end,case when p_sent then null else 'provider_failure' end);
 update public.notification_outbox set status=case when p_sent then 'sent'::public.delivery_status when attempt_count>=8 then 'dead_letter'::public.delivery_status else 'failed'::public.delivery_status end,
   -- Provider acceptance is 'sent'; delivered_at is reserved for a delivery receipt.
   delivered_at=null,
   available_at=case when p_sent then available_at else now()+make_interval(mins=>least(60,(2^least(attempt_count,6))::integer)) end,
   lease_token=null,lease_until=null,locked_at=null,locked_by=null,last_error=case when p_sent then null else 'provider_failure' end
 where id=o.id;
end; $$;

create function public.stage_source_report(p_id uuid,p_sha text,p_clean boolean,p_scan_reference text,p_report jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare r public.source_report_imports; item jsonb; v_count integer:=0; v_issues jsonb; v_conflict boolean;
begin
 select * into r from public.source_report_imports where id=p_id and sha256=p_sha for update;
 if not found or r.status<>'quarantined' then raise exception 'report unavailable'; end if;
 if length(trim(p_scan_reference))<3 then raise exception 'scan reference required'; end if;
 if not p_clean then
   update public.source_report_imports set status='rejected',scan_status='rejected',scan_reference=p_scan_reference,updated_at=now() where id=p_id; return;
 end if;
 v_issues:=coalesce(p_report->'issues','["Parser did not return issues"]'::jsonb);
 if jsonb_typeof(v_issues)<>'array' or jsonb_typeof(p_report->'rows')<>'array' or jsonb_array_length(p_report->'rows')>5000 then raise exception 'invalid parser result'; end if;
 update public.source_report_imports set status=case when p_report->>'complete'='true' then 'review' else 'invalid' end,
   scan_status='clean',scan_reference=p_scan_reference,parser_version=p_report->>'parserVersion',
   reported_at=nullif(p_report->>'reportedAt','')::timestamptz,reported_at_raw=p_report->>'reportedAtRaw',
   expected_rows=nullif(p_report->>'expectedRows','')::integer,
   extracted_rows=jsonb_array_length(p_report->'rows'),
   page_numbers=array(select jsonb_array_elements_text(coalesce(p_report->'pages','[]'::jsonb))::integer),
   issues=v_issues,warnings=coalesce(p_report->'warnings','[]'::jsonb),updated_at=now() where id=p_id;
 for item in select value from jsonb_array_elements(p_report->'rows') loop
   v_count:=v_count+1;
   select exists(select 1 from public.source_report_rows old where old.organization_id=r.organization_id and old.review_status='matched'
     and old.container_number=item->>'container' and old.terminal_code=item->>'terminal'
     and ((item->>'visit' is not null and old.visit_reference=item->>'visit') or (item->>'booking' is not null and old.booking_reference=item->>'booking'))
     and (old.raw_status is distinct from item->>'status' or old.raw_hold is distinct from item->>'hold' or old.raw_last_free is distinct from item->>'lastFree')) into v_conflict;
   insert into public.source_report_rows(organization_id,report_id,line_number,container_number,terminal_code,booking_reference,visit_reference,raw_status,raw_hold,raw_last_free,raw_line,fingerprint,review_status)
   values(r.organization_id,p_id,(item->>'line')::integer,item->>'container',item->>'terminal',item->>'booking',item->>'visit',item->>'status',item->>'hold',item->>'lastFree',item->>'raw',item->>'fingerprint',case when v_conflict then 'conflict' else 'pending' end);
 end loop;
end; $$;

create function public.review_source_report_row(p_actor uuid,p_row uuid,p_job uuid,p_decision text,p_note text,p_supersedes uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; row_data public.source_report_rows; report_data public.source_report_imports; prior public.source_report_rows;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin','operations_controller','coordinator','staff');
 if not found then raise exception 'staff required' using errcode='42501'; end if;
 select * into row_data from public.source_report_rows where id=p_row and organization_id=a.organization_id for update;
 if not found or row_data.review_status not in ('pending','conflict') then raise exception 'row unavailable'; end if;
 select * into report_data from public.source_report_imports where id=row_data.report_id;
 if report_data.status<>'review' or report_data.scan_status<>'clean' then raise exception 'report incomplete or unscanned'; end if;
 if p_decision='matched' then
   if p_job is null or not exists(select 1 from public.operations_source_refs ref where ref.organization_id=a.organization_id and ref.job_id=p_job and ref.active
     and ref.container_number=row_data.container_number and ref.terminal_code=row_data.terminal_code
     and ((row_data.booking_reference is not null and ref.booking_reference=row_data.booking_reference)
       or (row_data.visit_reference is not null and ref.visit_reference=row_data.visit_reference)))
   then raise exception 'job context does not match'; end if;
   select old.* into prior from public.source_report_rows old join public.source_report_imports older on older.id=old.report_id
    where old.organization_id=a.organization_id and old.id<>row_data.id and old.job_id=p_job and old.container_number=row_data.container_number
      and old.terminal_code=row_data.terminal_code and old.review_status='matched'
      and not exists(select 1 from public.source_report_rows newer where newer.supersedes_row_id=old.id and newer.review_status='matched')
    order by older.reported_at desc limit 1;
   if found then
     if p_supersedes is distinct from prior.id or length(trim(coalesce(p_note,'')))<10 then raise exception 'explicit correction reference and reason required'; end if;
     if report_data.reported_at is not null and (select reported_at from public.source_report_imports where id=prior.report_id)>report_data.reported_at then raise exception 'newer verified observation exists'; end if;
   elsif p_supersedes is not null then raise exception 'correction target unavailable'; end if;
 elsif p_decision not in ('rejected','duplicate') or length(trim(coalesce(p_note,'')))<3 then raise exception 'review reason required'; end if;
 update public.source_report_rows set review_status=p_decision,job_id=p_job,supersedes_row_id=p_supersedes,reviewed_by=a.id,reviewed_at=now(),review_note=p_note where id=p_row;
end; $$;

create view public.current_verified_source_rows as
 select row_data.* from public.source_report_rows row_data where row_data.review_status='matched'
 and not exists(select 1 from public.source_report_rows correction where correction.supersedes_row_id=row_data.id and correction.review_status='matched');
revoke all on public.current_verified_source_rows from public,anon,authenticated;
grant select on public.current_verified_source_rows to service_role;

revoke all on function public.create_source_report(uuid,text,text,text),public.stage_source_report(uuid,text,boolean,text,jsonb),
 public.review_source_report_row(uuid,uuid,uuid,text,text,uuid),public.add_operations_source_ref(uuid,uuid,text,text,text,text),
 public.register_fleet_vehicle(uuid,text,text),public.record_fleet_observation(uuid,text,text,timestamptz,numeric,numeric,text),
 public.claim_operations_notifications(integer),public.finish_operations_notification(uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.create_source_report(uuid,text,text,text),public.stage_source_report(uuid,text,boolean,text,jsonb),
 public.review_source_report_row(uuid,uuid,uuid,text,text,uuid),public.add_operations_source_ref(uuid,uuid,text,text,text,text),
 public.register_fleet_vehicle(uuid,text,text),public.record_fleet_observation(uuid,text,text,timestamptz,numeric,numeric,text),
 public.claim_operations_notifications(integer),public.finish_operations_notification(uuid,uuid,boolean,text) to service_role;

-- Critical escalation is separate from provider delivery state.
create table public.phase4_duty_roster (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 director_membership_id uuid not null, starts_at timestamptz not null, ends_at timestamptz not null,
 created_by uuid not null, created_at timestamptz not null default now(),
 foreign key(organization_id,director_membership_id) references public.organization_memberships(organization_id,id),
 foreign key(organization_id,created_by) references public.organization_memberships(organization_id,id),
 check(ends_at>starts_at)
);
create table public.phase4_staff_absences (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 membership_id uuid not null, starts_at timestamptz not null, ends_at timestamptz not null,
 created_by uuid not null, revoked_at timestamptz,
 foreign key(organization_id,membership_id) references public.organization_memberships(organization_id,id),
 foreign key(organization_id,created_by) references public.organization_memberships(organization_id,id),
 check(ends_at>starts_at)
);
create table public.phase4_escalation_issues (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id),
 alert_id uuid not null, escalation_level integer not null, reason text not null, created_at timestamptz not null default now(),
 unique(alert_id,escalation_level), foreign key(organization_id,alert_id) references public.alerts(organization_id,id)
);
alter table public.phase4_duty_roster enable row level security;
alter table public.phase4_staff_absences enable row level security;
alter table public.phase4_escalation_issues enable row level security;
revoke all on public.phase4_duty_roster,public.phase4_staff_absences,public.phase4_escalation_issues from public,anon,authenticated;
grant all on public.phase4_duty_roster,public.phase4_staff_absences,public.phase4_escalation_issues to service_role;
alter table public.alerts add column if not exists escalation_level smallint not null default 0;
alter table public.alerts add column if not exists next_escalation_at timestamptz;
update public.alerts set next_escalation_at=acknowledgement_due_at where severity='critical' and next_escalation_at is null;

create function public.schedule_phase4_duty(p_actor uuid,p_director uuid,p_start timestamptz,p_end timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin');
 if not found or p_end<=p_start or p_end>p_start+interval '31 days' then raise exception 'invalid duty schedule'; end if;
 if not exists(select 1 from public.organization_memberships where id=p_director and organization_id=a.organization_id and is_active and role::text in ('administrator','director_manager')) then raise exception 'active director required'; end if;
 insert into public.phase4_duty_roster(organization_id,director_membership_id,starts_at,ends_at,created_by)
 values(a.organization_id,p_director,p_start,p_end,a.id) returning id into v_id; return v_id;
end; $$;
create function public.record_phase4_absence(p_actor uuid,p_member uuid,p_start timestamptz,p_end timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin');
 if not found or p_end<=p_start or p_end>p_start+interval '90 days' then raise exception 'invalid absence'; end if;
 if not exists(select 1 from public.organization_memberships where id=p_member and organization_id=a.organization_id) then raise exception 'member unavailable'; end if;
 insert into public.phase4_staff_absences(organization_id,membership_id,starts_at,ends_at,created_by)
 values(a.organization_id,p_member,p_start,p_end,a.id) returning id into v_id; return v_id;
end; $$;

create function public.escalate_due_critical_alerts(p_limit integer default 20)
returns integer language plpgsql security definer set search_path='' as $$
declare a public.alerts; recipient uuid; count_done integer:=0; next_level integer;
begin
 for a in select * from public.alerts where severity='critical' and status='open' and acknowledged_at is null
   and coalesce(next_escalation_at,acknowledgement_due_at)<=now() and escalation_level<2
   order by coalesce(next_escalation_at,acknowledgement_due_at) for update skip locked limit least(greatest(p_limit,1),20)
 loop
   next_level:=a.escalation_level+1; recipient:=null;
   if next_level=1 then
     select m.id into recipient from public.shipments s join public.organization_memberships m on m.id=s.backup_owner_membership_id and m.organization_id=s.organization_id
     where s.id=a.shipment_id and s.organization_id=a.organization_id and m.is_active
       and not exists(select 1 from public.phase4_staff_absences x where x.organization_id=a.organization_id and x.membership_id=m.id and x.revoked_at is null and x.starts_at<=now() and x.ends_at>now());
   else
     select m.id into recipient from public.phase4_duty_roster d join public.organization_memberships m on m.id=d.director_membership_id and m.organization_id=d.organization_id
     where d.organization_id=a.organization_id and d.starts_at<=now() and d.ends_at>now() and m.is_active and m.role::text in ('administrator','director_manager')
       and not exists(select 1 from public.phase4_staff_absences x where x.organization_id=a.organization_id and x.membership_id=m.id and x.revoked_at is null and x.starts_at<=now() and x.ends_at>now())
     order by d.starts_at desc limit 1;
   end if;
   if recipient is null then
     insert into public.phase4_escalation_issues(organization_id,alert_id,escalation_level,reason)
     values(a.organization_id,a.id,next_level,'No active available recipient') on conflict(alert_id,escalation_level) do nothing;
   else
     insert into public.notification_outbox(organization_id,alert_id,channel,recipient_membership_id,escalation_level,idempotency_key,payload)
     values(a.organization_id,a.id,'email',recipient,next_level,'alert:'||a.id||':escalation:'||next_level,
       jsonb_build_object('alert_id',a.id,'escalation_level',next_level)) on conflict(idempotency_key) do nothing;
   end if;
   update public.alerts set escalation_level=next_level,next_escalation_at=now()+interval '15 minutes' where id=a.id;
   count_done:=count_done+1;
 end loop;
 return count_done;
end; $$;

create function public.acknowledge_phase4_alert(p_actor uuid,p_alert uuid)
returns void language plpgsql security definer set search_path='' as $$
declare m public.organization_memberships; a public.alerts;
begin
 select * into m from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director_manager','portal_admin','operations_controller','coordinator','staff');
 if not found then raise exception 'staff required' using errcode='42501'; end if;
 select * into a from public.alerts where id=p_alert and organization_id=m.organization_id for update;
 if not found or a.status<>'open' then raise exception 'alert unavailable'; end if;
 if not exists(select 1 from public.shipments s where s.id=a.shipment_id and s.organization_id=m.organization_id
   and (s.primary_owner_membership_id=m.id or s.backup_owner_membership_id=m.id))
   and m.role::text not in ('administrator','director_manager') then raise exception 'alert owner required' using errcode='42501'; end if;
 update public.alerts set status='acknowledged',acknowledged_at=now(),acknowledged_by_membership_id=m.id where id=a.id;
end; $$;

revoke all on function public.schedule_phase4_duty(uuid,uuid,timestamptz,timestamptz),
 public.record_phase4_absence(uuid,uuid,timestamptz,timestamptz),public.escalate_due_critical_alerts(integer),
 public.acknowledge_phase4_alert(uuid,uuid) from public,anon,authenticated;
grant execute on function public.schedule_phase4_duty(uuid,uuid,timestamptz,timestamptz),
 public.record_phase4_absence(uuid,uuid,timestamptz,timestamptz),public.escalate_due_critical_alerts(integer),
 public.acknowledge_phase4_alert(uuid,uuid) to service_role;
