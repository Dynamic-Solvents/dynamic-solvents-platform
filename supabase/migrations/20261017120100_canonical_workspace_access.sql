-- Canonical access contract. No membership or audit records are remapped.
-- Run AFTER the separate enum migration commits. Unexpected active legacy access
-- aborts this migration and requires roster review, never an automatic privilege union.
-- Explicit replacement bodies retain existing locks, audit writes, replay rules and ACLs.
do $$ begin
  if exists(select 1 from public.organization_memberships where is_active
      and role::text not in ('administrator','director','coordinator','driver'))
     or exists(select 1 from public.staff_invitations where status='pending'
      and requested_role::text not in ('administrator','director','coordinator','driver')) then
    raise exception 'Review legacy active memberships or pending invitations before canonical role migration';
  end if;
end $$;

alter table public.organization_memberships add constraint memberships_active_canonical_role
  check (not is_active or role::text in ('administrator','director','coordinator','driver'));
alter table public.staff_invitations drop constraint if exists staff_invitations_requested_role_check;
alter table public.staff_invitations add constraint staff_invitations_requested_role_check
  check (status <> 'pending' or requested_role::text in ('administrator','director','coordinator','driver'));


-- Retains the command from 20260924000200_privileged_mfa.sql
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
        and membership.role::text in ('administrator','director','coordinator','driver')
        and membership.role = any(allowed_roles)
        and (
          membership.role::text not in ('administrator', 'director')
          or (select auth.jwt()->>'aal') = 'aal2'
        )
    );
$$;

-- Retains the command from 202609060001_portal_foundation.sql
create or replace function private.can_read_shipment(
  requested_organization_id uuid,
  requested_shipment_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.has_org_role(
      requested_organization_id,
      array['administrator', 'director', 'coordinator']::public.portal_role[]
    )
    or private.is_assigned_driver(requested_shipment_id);
$$;

-- Retains the command from 202609110001_external_event_automation_foundation.sql
create or replace function public.mark_shipment_ready(
  requested_shipment_id uuid,
  expected_version integer,
  verified_deadline_id uuid,
  actor_membership_id uuid,
  request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  shipment_row public.shipments%rowtype;
  deadline_row public.deadline_clocks%rowtype;
  task_id uuid;
  alert_id uuid;
  policy_channels public.notification_channel[];
  channel public.notification_channel;
  recipient uuid;
begin
  if request_id is null then
    raise exception 'request_id is required' using errcode = '22004';
  end if;

  select * into shipment_row from public.shipments
  where id = requested_shipment_id for update;
  if not found then raise exception 'Shipment not found' using errcode = 'P0002'; end if;
  if shipment_row.version <> expected_version then
    raise exception 'Shipment version conflict' using errcode = '40001';
  end if;
  if shipment_row.status <> 'awaiting_prerequisites' then
    raise exception 'Shipment must be awaiting_prerequisites before readiness; current status is %', shipment_row.status using errcode = '23514';
  end if;
  if shipment_row.primary_owner_membership_id is null
     or shipment_row.backup_owner_membership_id is null
     or shipment_row.escalation_policy_id is null
     or shipment_row.verified_source_document_id is null then
    raise exception 'Verified evidence, primary/backup owners and escalation policy are required' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.organization_memberships m
    where m.id = actor_membership_id and m.organization_id = shipment_row.organization_id
      and m.is_active and m.role in ('administrator', 'director')
  ) then raise exception 'Actor is not permitted to mark readiness' using errcode = '42501'; end if;
  if (select count(*) from public.organization_memberships m
      where m.organization_id = shipment_row.organization_id and m.is_active
        and m.id in (shipment_row.primary_owner_membership_id, shipment_row.backup_owner_membership_id)) <> 2 then
    raise exception 'Both shipment owners must be active' using errcode = '23514';
  end if;
  if not exists (
    select 1 from public.source_documents d
    where d.id = shipment_row.verified_source_document_id
      and d.organization_id = shipment_row.organization_id
      and d.status = 'verified' and d.scan_status = 'clean'
  ) then raise exception 'Shipment evidence must be clean and verified' using errcode = '23514'; end if;

  select * into deadline_row from public.deadline_clocks d
  where d.id = verified_deadline_id and d.organization_id = shipment_row.organization_id
    and d.shipment_id = shipment_row.id and d.superseded_by_id is null
    and d.verified_at is not null and d.verified_by_membership_id is not null
    and d.source_document_id is not null and d.expires_at > now();
  if not found then raise exception 'A current verified future deadline is required' using errcode = '23514'; end if;
  if not exists (
    select 1 from public.source_documents d where d.id = deadline_row.source_document_id
      and d.organization_id = shipment_row.organization_id and d.status = 'verified' and d.scan_status = 'clean'
  ) then raise exception 'Deadline evidence must be clean and verified' using errcode = '23514'; end if;

  select p.channels into policy_channels from public.escalation_policies p
  where p.id = shipment_row.escalation_policy_id and p.organization_id = shipment_row.organization_id
    and p.is_active and p.acknowledgement_minutes = 15;
  if policy_channels is null then raise exception 'An active fifteen-minute escalation policy is required' using errcode = '23514'; end if;

  insert into public.operational_tasks (
    organization_id, shipment_id, task_type, title, priority,
    assigned_membership_id, backup_membership_id, due_at
  ) values (
    shipment_row.organization_id, shipment_row.id, 'pickup', 'Arrange and confirm shipment pickup', 1,
    shipment_row.primary_owner_membership_id, shipment_row.backup_owner_membership_id, deadline_row.expires_at
  ) returning id into task_id;

  insert into public.alerts (
    organization_id, shipment_id, task_id, severity, alert_type, title, details, acknowledgement_due_at
  ) values (
    shipment_row.organization_id, shipment_row.id, task_id, 'critical', 'shipment_ready',
    'Shipment ready for action', 'Pickup action requires acknowledgement within fifteen minutes', now() + interval '15 minutes'
  ) returning id into alert_id;

  foreach recipient in array array[shipment_row.primary_owner_membership_id, shipment_row.backup_owner_membership_id] loop
    foreach channel in array policy_channels loop
      insert into public.notification_outbox (
        organization_id, alert_id, channel, recipient_membership_id, idempotency_key, payload
      ) values (
        shipment_row.organization_id, alert_id, channel, recipient,
        request_id::text || ':' || recipient::text || ':' || channel::text,
        jsonb_build_object('shipment_id', shipment_row.id, 'task_id', task_id, 'alert_id', alert_id, 'deadline_at', deadline_row.expires_at)
      );
    end loop;
  end loop;

  insert into private.readiness_transition_capabilities (backend_pid, transaction_id, shipment_id)
  values (pg_backend_pid(), txid_current(), shipment_row.id);
  update public.shipments set status = 'ready_for_action', version = version + 1
  where id = shipment_row.id and version = expected_version;
  delete from private.readiness_transition_capabilities
  where backend_pid = pg_backend_pid() and transaction_id = txid_current() and shipment_id = shipment_row.id;

  insert into public.audit_events (
    organization_id, actor_user_id, actor_membership_id, event_type, entity_type,
    entity_id, request_id, before_state, after_state, metadata
  ) select
    shipment_row.organization_id, m.user_id, actor_membership_id, 'shipment.ready_for_action',
    'shipment', shipment_row.id, request_id,
    jsonb_build_object('status', shipment_row.status, 'version', shipment_row.version),
    jsonb_build_object('status', 'ready_for_action', 'version', shipment_row.version + 1),
    jsonb_build_object('deadline_id', deadline_row.id, 'task_id', task_id, 'alert_id', alert_id)
  from public.organization_memberships m where m.id = actor_membership_id;

  return jsonb_build_object('shipment_id', shipment_row.id, 'version', shipment_row.version + 1,
    'task_id', task_id, 'alert_id', alert_id, 'request_id', request_id);
end;
$$;

-- Retains the command from 202609220001_operations_phase_one.sql
create or replace function public.create_operations_job(actor_membership_id uuid, job_input jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare actor_row public.organization_memberships%rowtype;
declare created_job public.operations_jobs%rowtype;
declare movement_id uuid := gen_random_uuid();
declare stop_value jsonb;
declare stop_number integer := 0;
begin
  select * into actor_row from public.organization_memberships m
  where m.id = actor_membership_id and m.is_active
    and m.role::text in ('administrator','director','coordinator');
  if not found then raise exception 'Staff capability required' using errcode = '42501'; end if;
  if not exists (select 1 from public.organization_memberships m where m.id = (job_input->>'primaryOwnerId')::uuid and m.organization_id = actor_row.organization_id and m.is_active)
    or not exists (select 1 from public.organization_memberships m where m.id = (job_input->>'backupOwnerId')::uuid and m.organization_id = actor_row.organization_id and m.is_active)
  then raise exception 'Owners must be active organization members' using errcode = '23514'; end if;

  insert into public.operations_jobs (organization_id, job_number, client_name, customer_reference, service_type, direction, cargo_summary, container_reference, handling_requirements, primary_owner_membership_id, backup_owner_membership_id)
  values (actor_row.organization_id, 'DS-' || upper(substr(gen_random_uuid()::text, 1, 8)), job_input->>'clientName', nullif(job_input->>'customerReference',''), job_input->>'serviceType', job_input->>'direction', job_input->>'cargoSummary', nullif(job_input->>'containerReference',''), array(select jsonb_array_elements_text(coalesce(job_input->'handlingRequirements','[]'::jsonb))), (job_input->>'primaryOwnerId')::uuid, (job_input->>'backupOwnerId')::uuid)
  returning * into created_job;
  insert into public.operations_movements (id, organization_id, job_id, sequence_number) values (movement_id, actor_row.organization_id, created_job.id, 1);
  for stop_value in select value from jsonb_array_elements(job_input->'stops') loop
    stop_number := stop_number + 1;
    insert into public.operations_stops (organization_id, movement_id, sequence_number, stop_type, name, address_text)
    values (actor_row.organization_id, movement_id, stop_number, stop_value->>'type', stop_value->>'name', stop_value->>'address');
  end loop;
  if stop_number < 2 then raise exception 'At least two stops are required' using errcode = '23514'; end if;
  insert into public.audit_events (organization_id, actor_user_id, actor_membership_id, event_type, entity_type, entity_id, after_state)
  values (actor_row.organization_id, actor_row.user_id, actor_row.id, 'operations_job.created', 'operations_job', created_job.id, to_jsonb(created_job));
  return to_jsonb(created_job);
end; $$;

-- Retains the command from 20260922122653_driver_execution.sql
create or replace function private.execution_staff(p_actor uuid, p_user uuid)
returns public.organization_memberships language plpgsql security invoker set search_path = '' as $$
declare a public.organization_memberships;
begin
 select * into a from public.organization_memberships where id=p_actor and user_id=p_user and is_active
 and role::text in ('administrator','director','coordinator');
 if not found then raise exception 'Staff access required' using errcode='42501'; end if;
 return a;
end; $$;

-- Retains the command from 20260922130000_careers.sql
create or replace function private.career_admin(p_actor uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organization_memberships m where m.user_id=p_actor and m.is_active
   and m.role::text in ('administrator','director'));
$$;

-- Retains the command from 20260922140000_phase_four.sql
create or replace function public.create_source_report(p_actor uuid,p_sha text,p_path text,p_name text)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director','coordinator');
 if not found then raise exception 'staff required' using errcode='42501'; end if;
 if p_sha !~ '^[a-f0-9]{64}$' or p_path !~ '^[a-f0-9-]{36}/[a-f0-9]{64}\.pdf$' or length(trim(p_name)) not between 2 and 120 then raise exception 'invalid report'; end if;
 insert into public.source_report_imports(organization_id,uploaded_by,source_name,storage_path,sha256)
 values(a.organization_id,a.id,p_name,p_path,p_sha) on conflict(organization_id,sha256) do nothing returning id into v_id;
 if v_id is null then select id into v_id from public.source_report_imports where organization_id=a.organization_id and sha256=p_sha; end if;
 return v_id;
end; $$;

-- Retains the command from 20260922140000_phase_four.sql
create or replace function public.add_operations_source_ref(p_actor uuid,p_job uuid,p_container text,p_terminal text,p_booking text,p_visit text)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director','coordinator');
 if not found or not exists(select 1 from public.operations_jobs where id=p_job and organization_id=a.organization_id) then raise exception 'job unavailable'; end if;
 if p_container !~ '^[A-Z]{4}[0-9]{7}$' or length(trim(p_terminal))<2 or (nullif(trim(p_booking),'') is null and nullif(trim(p_visit),'') is null) then raise exception 'container and matching context required'; end if;
 insert into public.operations_source_refs(organization_id,job_id,container_number,terminal_code,booking_reference,visit_reference)
 values(a.organization_id,p_job,p_container,upper(trim(p_terminal)),nullif(trim(p_booking),''),nullif(trim(p_visit),'')) returning id into v_id;
 return v_id;
end; $$;

-- Retains the command from 20260922140000_phase_four.sql
create or replace function public.register_fleet_vehicle(p_actor uuid,p_reference text,p_tracker text)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director');
 if not found then raise exception 'admin required' using errcode='42501'; end if;
 if length(trim(p_reference)) not between 2 and 80 or (p_tracker is not null and length(trim(p_tracker)) not between 2 and 120) then raise exception 'invalid vehicle'; end if;
 insert into public.fleet_vehicles(organization_id,reference,tracker_identifier) values(a.organization_id,trim(p_reference),nullif(trim(p_tracker),'')) returning id into v_id;
 return v_id;
end; $$;

-- Retains the command from 20260924000600_source_review.sql
create or replace function public.review_source_report_row(p_actor uuid,p_row uuid,p_job uuid,p_decision text,p_note text,p_supersedes uuid default null)
returns void language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; row_data public.source_report_rows; report_data public.source_report_imports; prior public.source_report_rows;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director','coordinator');
 if not found then raise exception 'Controller or manager required' using errcode='42501'; end if;
 select * into row_data from public.source_report_rows where id=p_row and organization_id=a.organization_id for update;
 if not found or row_data.review_status not in ('pending','conflict') then raise exception 'Row unavailable' using errcode='P0002'; end if;
 select * into report_data from public.source_report_imports where id=row_data.report_id and organization_id=a.organization_id;
 if report_data.status<>'review' or report_data.scan_status<>'clean' then raise exception 'Report incomplete or unscanned' using errcode='23514'; end if;
 if p_decision='matched' then
   if p_job is null or not exists(select 1 from public.operations_source_refs ref where ref.organization_id=a.organization_id and ref.job_id=p_job and ref.active
     and ref.container_number=row_data.container_number and ref.terminal_code=row_data.terminal_code
     and ((row_data.booking_reference is not null and ref.booking_reference=row_data.booking_reference)
       or (row_data.visit_reference is not null and ref.visit_reference=row_data.visit_reference)))
   then raise exception 'Job context does not match' using errcode='23514'; end if;
   select old.* into prior from public.source_report_rows old join public.source_report_imports older on older.id=old.report_id and older.organization_id=old.organization_id
    where old.organization_id=a.organization_id and old.id<>row_data.id and old.job_id=p_job and old.container_number=row_data.container_number
      and old.terminal_code=row_data.terminal_code and old.review_status='matched'
      and not exists(select 1 from public.source_report_rows newer where newer.organization_id=old.organization_id and newer.supersedes_row_id=old.id and newer.review_status='matched')
    order by older.reported_at desc nulls last,old.reviewed_at desc limit 1;
   if found then
     if p_supersedes is distinct from prior.id or length(trim(coalesce(p_note,'')))<10 then raise exception 'Explicit correction reference and reason required' using errcode='23514'; end if;
     if a.role::text not in ('administrator','director') then raise exception 'Manager correction required' using errcode='42501'; end if;
     if report_data.reported_at is not null and (select reported_at from public.source_report_imports where id=prior.report_id)>report_data.reported_at then raise exception 'Newer verified observation exists' using errcode='23514'; end if;
   elsif p_supersedes is not null then raise exception 'Correction target unavailable' using errcode='23514'; end if;
 elsif p_decision not in ('rejected','duplicate') or length(trim(coalesce(p_note,'')))<3 then raise exception 'Review reason required' using errcode='23514'; end if;
 update public.source_report_rows set review_status=p_decision,job_id=case when p_decision='matched' then p_job else null end,
  supersedes_row_id=case when p_decision='matched' then p_supersedes else null end,reviewed_by=a.id,reviewed_at=now(),review_note=trim(p_note) where id=p_row;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
 values(a.organization_id,a.user_id,a.id,case when p_supersedes is null then 'source_row.reviewed' else 'source_row.corrected' end,'source_report_row',p_row,to_jsonb(row_data),
 jsonb_build_object('decision',p_decision,'job_id',p_job,'supersedes',p_supersedes,'reason',trim(p_note)));
end $$;

-- Retains the command from 20260922140000_phase_four.sql
create or replace function public.schedule_phase4_duty(p_actor uuid,p_director uuid,p_start timestamptz,p_end timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director');
 if not found or p_end<=p_start or p_end>p_start+interval '31 days' then raise exception 'invalid duty schedule'; end if;
 if not exists(select 1 from public.organization_memberships where id=p_director and organization_id=a.organization_id and is_active and role::text in ('administrator','director')) then raise exception 'active director required'; end if;
 insert into public.phase4_duty_roster(organization_id,director_membership_id,starts_at,ends_at,created_by)
 values(a.organization_id,p_director,p_start,p_end,a.id) returning id into v_id; return v_id;
end; $$;

-- Retains the command from 20260922140000_phase_four.sql
create or replace function public.record_phase4_absence(p_actor uuid,p_member uuid,p_start timestamptz,p_end timestamptz)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director');
 if not found or p_end<=p_start or p_end>p_start+interval '90 days' then raise exception 'invalid absence'; end if;
 if not exists(select 1 from public.organization_memberships where id=p_member and organization_id=a.organization_id) then raise exception 'member unavailable'; end if;
 insert into public.phase4_staff_absences(organization_id,membership_id,starts_at,ends_at,created_by)
 values(a.organization_id,p_member,p_start,p_end,a.id) returning id into v_id; return v_id;
end; $$;

-- Retains the command from 20260922140000_phase_four.sql
create or replace function public.escalate_due_critical_alerts(p_limit integer default 20)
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
     where d.organization_id=a.organization_id and d.starts_at<=now() and d.ends_at>now() and m.is_active and m.role::text in ('administrator','director')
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

-- Retains the command from 20260922140000_phase_four.sql
create or replace function public.acknowledge_phase4_alert(p_actor uuid,p_alert uuid)
returns void language plpgsql security definer set search_path='' as $$
declare m public.organization_memberships; a public.alerts;
begin
 select * into m from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director','coordinator');
 if not found then raise exception 'staff required' using errcode='42501'; end if;
 select * into a from public.alerts where id=p_alert and organization_id=m.organization_id for update;
 if not found or a.status<>'open' then raise exception 'alert unavailable'; end if;
 if not exists(select 1 from public.shipments s where s.id=a.shipment_id and s.organization_id=m.organization_id
   and (s.primary_owner_membership_id=m.id or s.backup_owner_membership_id=m.id))
   and m.role::text not in ('administrator','director') then raise exception 'alert owner required' using errcode='42501'; end if;
 update public.alerts set status='acknowledged',acknowledged_at=now(),acknowledged_by_membership_id=m.id where id=a.id;
end; $$;

-- Retains the command from 20260924000200_privileged_mfa.sql
create or replace function public.command_client_publication(actor_membership_id uuid, command text, payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.organization_memberships%rowtype;
begin
  select * into actor from public.organization_memberships
    where id = actor_membership_id and is_active
      and role::text in ('administrator', 'director', 'coordinator');
  if not found or actor.user_id is distinct from auth.uid() then
    raise exception 'Staff access required' using errcode = '42501';
  end if;
  if actor.role::text in ('administrator', 'director')
    and coalesce(auth.jwt()->>'aal', '') <> 'aal2' then
    raise exception 'Authenticator required' using errcode = '42501';
  end if;
  return private.command_client_publication_impl(actor_membership_id, command, payload);
end;
$$;

-- Retains the command from 20260922160000_phase_six.sql
create or replace function private.phase6_staff(p_actor uuid) returns public.organization_memberships
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in
   ('administrator','director','coordinator');
 if not found then raise exception 'Staff access required' using errcode='42501'; end if;
 return a;
end $$;

-- Retains the command from 20260923030000_staff_access_management.sql
create or replace function public.manage_staff_membership(
  p_actor uuid, p_target uuid, p_action text, p_role public.portal_role, p_request_id uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_row public.organization_memberships%rowtype;
  target_row public.organization_memberships%rowtype;
  remaining_admins integer;
begin
  select * into actor_row from public.organization_memberships where id = p_actor and is_active;
  if not found or actor_row.role::text not in ('administrator') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  perform 1 from public.organizations where id = actor_row.organization_id for update;
  select * into actor_row from public.organization_memberships where id = p_actor and is_active;
  if not found or actor_row.role::text not in ('administrator') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  select * into target_row from public.organization_memberships
    where id = p_target and organization_id = actor_row.organization_id for update;
  if not found or target_row.role::text not in
    ('administrator', 'director', 'coordinator') then
    raise exception 'Staff membership unavailable' using errcode = '42501';
  end if;
  if p_action not in ('role', 'revoke') then
    raise exception 'Invalid action' using errcode = '22023';
  end if;
  if p_action = 'role' and (p_role is null or p_role::text not in
    ('administrator', 'director', 'coordinator') or not target_row.is_active) then
    raise exception 'Invalid role change' using errcode = '22023';
  end if;
  if target_row.is_active and target_row.role::text in ('administrator')
     and (p_action = 'revoke' or p_role::text <> 'administrator') then
    select count(*) into remaining_admins from public.organization_memberships
      where organization_id = actor_row.organization_id and is_active
        and role::text in ('administrator');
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

-- Retains the command from 20260923030000_staff_access_management.sql
create or replace function public.grant_staff_membership(
  p_actor uuid, p_user uuid, p_email text, p_role public.portal_role,
  p_account_confirmed boolean, p_request_id uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare
  actor_row public.organization_memberships%rowtype;
  target_id uuid;
begin
  select * into actor_row from public.organization_memberships where id = p_actor and is_active;
  if not found or actor_row.role::text not in ('administrator') then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_role is null or p_role::text not in
    ('administrator', 'director', 'coordinator')
    or p_email <> lower(trim(p_email)) then
    raise exception 'Invalid staff grant' using errcode = '22023';
  end if;
  perform 1 from public.organizations where id = actor_row.organization_id for update;
  select * into actor_row from public.organization_memberships where id = p_actor and is_active;
  if not found or actor_row.role::text not in ('administrator') then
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

-- Retains the command from 20260924000300_enquiry_lifecycle.sql
create or replace function public.command_enquiry(
  p_actor_membership_id uuid,p_enquiry_id uuid,p_expected_version integer,p_action text,
  p_assignee_id uuid default null,p_followup_at timestamptz default null,p_note text default null,
  p_outcome text default null,p_conversion_key uuid default null,p_job_input jsonb default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_actor public.organization_memberships%rowtype; v_enquiry public.enquiries%rowtype;
declare v_before jsonb; v_job jsonb; v_config public.enquiry_triage_config%rowtype;
declare v_admin boolean; v_cover boolean;
begin
  select * into v_actor from public.organization_memberships m where m.id=p_actor_membership_id and m.is_active;
  if not found then raise exception 'Staff membership required' using errcode='42501'; end if;
  select * into v_enquiry from public.enquiries e where e.id=p_enquiry_id and e.organization_id=v_actor.organization_id for update;
  if not found then raise exception 'Enquiry not found' using errcode='P0002'; end if;
  -- An identical conversion retry returns the existing linked draft without creating another.
  if p_action='convert' and v_enquiry.outcome='converted' and v_enquiry.conversion_key=p_conversion_key and p_conversion_key is not null then
    if v_enquiry.conversion_payload is distinct from jsonb_build_object('job',p_job_input,'note',trim(p_note)) then
      raise exception 'Conversion request changed' using errcode='23505'; end if;
    return to_jsonb(v_enquiry);
  end if;
  if v_enquiry.version<>p_expected_version then raise exception 'Enquiry version conflict' using errcode='40001'; end if;
  v_admin:=v_actor.role::text in ('administrator','director');
  select * into v_config from public.enquiry_triage_config where organization_id=v_actor.organization_id;
  v_cover:=v_config.cover_membership_id=v_actor.id and now()>=v_config.cover_from and now()<v_config.cover_until;
  if p_action in ('assign','close','convert','reopen') and not (v_admin or v_cover) then
    raise exception 'Triage capability required' using errcode='42501'; end if;
  if p_action in ('note','progress','await_customer') and not (v_admin or v_cover or v_enquiry.assigned_membership_id=v_actor.id) then
    raise exception 'Enquiry assignment required' using errcode='42501'; end if;
  if p_note is not null and length(trim(p_note)) not between 1 and 4000 then raise exception 'Invalid note' using errcode='23514'; end if;
  if p_action in ('note','await_customer','close','reopen') and nullif(trim(coalesce(p_note,'')),'') is null then
    raise exception 'A note is required' using errcode='23514'; end if;
  v_before:=to_jsonb(v_enquiry);
  if p_action='assign' then
    if v_enquiry.status='closed' or p_followup_at is null or p_followup_at<=now() then
      raise exception 'A future follow-up is required' using errcode='23514'; end if;
    if not exists(select 1 from public.organization_memberships m where m.id=p_assignee_id and m.organization_id=v_actor.organization_id
      and m.is_active and m.role::text in ('administrator','director','coordinator')) then
      raise exception 'Active staff assignee required' using errcode='23514'; end if;
    update public.enquiries set assigned_membership_id=p_assignee_id,followup_at=p_followup_at,status='assigned',
      version=version+1,updated_at=now() where id=v_enquiry.id returning * into v_enquiry;
  elsif p_action='note' then
    if v_enquiry.status='closed' then raise exception 'Enquiry closed' using errcode='23514'; end if;
    update public.enquiries set version=version+1,updated_at=now() where id=v_enquiry.id returning * into v_enquiry;
  elsif p_action in ('progress','await_customer') then
    if v_enquiry.assigned_membership_id is null or v_enquiry.status='closed' then raise exception 'Assignment required' using errcode='23514'; end if;
    if p_followup_at is null or p_followup_at<=now() then raise exception 'A future follow-up is required' using errcode='23514'; end if;
    update public.enquiries set status=case when p_action='progress' then 'in_progress' else 'awaiting_customer' end,
      followup_at=p_followup_at,version=version+1,updated_at=now() where id=v_enquiry.id returning * into v_enquiry;
  elsif p_action='close' then
    if v_enquiry.status='closed' or p_outcome not in ('declined','spam','resolved') then
      raise exception 'Invalid closure outcome' using errcode='23514'; end if;
    update public.enquiries set status='closed',outcome=p_outcome,version=version+1,updated_at=now()
      where id=v_enquiry.id returning * into v_enquiry;
  elsif p_action='reopen' then
    if v_enquiry.status<>'closed' or v_enquiry.outcome='converted' or
      p_assignee_id is null or p_followup_at is null or p_followup_at<=now() or
      not exists(select 1 from public.organization_memberships m where m.id=p_assignee_id
        and m.organization_id=v_actor.organization_id and m.is_active and
        m.role::text in ('administrator','director','coordinator')) then
      raise exception 'Reopening requires an active assignee and future follow-up' using errcode='23514'; end if;
    update public.enquiries set status='assigned',outcome=null,assigned_membership_id=p_assignee_id,followup_at=p_followup_at,
      version=version+1,updated_at=now() where id=v_enquiry.id returning * into v_enquiry;
  elsif p_action='convert' then
    if v_enquiry.status='closed' or v_enquiry.assigned_membership_id is null or p_conversion_key is null or p_job_input is null then
      raise exception 'Conversion requires assignment, key and job' using errcode='23514'; end if;
    if nullif(trim(coalesce(p_note,'')),'') is null then raise exception 'A conversion note is required' using errcode='23514'; end if;
    v_job:=public.create_operations_job(v_actor.id,p_job_input);
    update public.enquiries set status='closed',outcome='converted',linked_job_id=(v_job->>'id')::uuid,
      conversion_key=p_conversion_key,conversion_payload=jsonb_build_object('job',p_job_input,'note',trim(p_note)),
      version=version+1,updated_at=now()
      where id=v_enquiry.id returning * into v_enquiry;
  else raise exception 'Invalid enquiry action' using errcode='23514'; end if;
  update public.enquiry_reminder_outbox set status='cancelled',lease_token=null,lease_until=null
    where enquiry_id=v_enquiry.id and status in ('pending','failed','processing') and
      ((recipient_role in ('primary','backup') and (v_enquiry.status<>'new' or v_enquiry.assigned_membership_id is not null))
        or (recipient_role='assignee' and (v_enquiry.status='closed' or
          recipient_membership_id is distinct from v_enquiry.assigned_membership_id or due_at is distinct from v_enquiry.followup_at)));
  insert into public.enquiry_history(organization_id,enquiry_id,actor_membership_id,action,note,before_state,after_state)
    values(v_actor.organization_id,v_enquiry.id,v_actor.id,p_action,nullif(trim(p_note),''),v_before,to_jsonb(v_enquiry));
  return to_jsonb(v_enquiry);
end $$;

-- Retains the command from 20260924000400_movement_readiness_stops.sql
create or replace function public.command_operations_stop(p_actor uuid,p_movement uuid,p_stop uuid,
  p_expected_movement_version integer,p_expected_job_version integer,p_command text,
  p_report uuid default null,p_exception_reason text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; m public.operations_movements; j public.operations_jobs;
  s public.operations_stops; r public.driver_reports; next_status text; prior_state jsonb;
begin
  a:=private.phase6_staff(p_actor);
  select * into m from public.operations_movements where id=p_movement and organization_id=a.organization_id;
  if not found then raise exception 'Movement unavailable' using errcode='P0002'; end if;
  select * into j from public.operations_jobs where id=m.job_id for update;
  select * into m from public.operations_movements where id=m.id for update;
  select * into s from public.operations_stops where id=p_stop and movement_id=m.id and organization_id=a.organization_id for update;
  if not found then raise exception 'Stop unavailable' using errcode='P0002'; end if;
  if m.version<>p_expected_movement_version or j.version<>p_expected_job_version then raise exception 'Version conflict' using errcode='40001'; end if;
  if m.status<>'dispatched' then raise exception 'Movement must be dispatched' using errcode='23514'; end if;
  next_status:=case when p_command='arrive' and s.progress_status='planned' then 'arrived'
    when p_command='complete' and s.progress_status in ('planned','arrived') then 'completed' else null end;
  if next_status is null then raise exception 'Stop command not allowed' using errcode='23514'; end if;
  if exists(select 1 from public.operations_stops earlier where earlier.movement_id=m.id
    and earlier.sequence_number<s.sequence_number and earlier.progress_status<>'completed')
    then raise exception 'Earlier stop incomplete' using errcode='23514'; end if;
  if p_exception_reason is not null then
    if p_command<>'complete' or p_report is not null or a.role::text not in ('administrator','director')
      or length(trim(p_exception_reason)) not between 10 and 500
      then raise exception 'Manager exception requires a reason and no report' using errcode='42501'; end if;
  else
    if p_report is null then raise exception 'Verified stop report required' using errcode='23514'; end if;
    select report.* into r from public.driver_reports report
      join public.movement_access access on access.id=report.access_id and access.organization_id=report.organization_id
      where report.id=p_report and report.organization_id=a.organization_id and access.movement_id=m.id
        and report.review_status='verified' and (report.proof_path is null or report.scan_status='clean');
    if not found then raise exception 'Verified movement report required' using errcode='23514'; end if;
    if p_command='arrive' and (r.kind<>'arrived' or r.payload->>'stopId' is distinct from s.id::text)
      then raise exception 'Arrival report must match stop' using errcode='23514'; end if;
    if p_command='complete' and exists(select 1 from public.operations_stops prior
      where prior.movement_id=m.id and prior.progress_report_id=p_report)
      then raise exception 'Report already used for another stop' using errcode='23514'; end if;
    if p_command='complete' and not (
      (s.stop_type='pickup' and r.kind='collected' and r.payload->>'stopId' is not distinct from s.id::text)
      or (s.stop_type='delivery' and r.kind='completion' and
        (r.payload->>'stopId' is not distinct from s.id::text or (r.payload->>'stopId' is null and
          (select count(*) from public.operations_stops d where d.movement_id=m.id and d.stop_type='delivery')=1)))
      or (s.stop_type not in ('pickup','delivery') and r.kind in ('arrived','collected') and r.payload->>'stopId' is not distinct from s.id::text))
      then raise exception 'Completion report must match stop type' using errcode='23514'; end if;
  end if;
  prior_state:=to_jsonb(s);
  update public.operations_stops set progress_status=next_status,progress_report_id=p_report,
    exception_reason=case when p_exception_reason is null then null else trim(p_exception_reason) end,
    progress_by=a.id,progress_at=now() where id=s.id returning * into s;
  update public.operations_movements set version=version+1 where id=m.id;
  update public.operations_jobs set version=version+1 where id=j.id;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
  values(a.organization_id,a.user_id,a.id,'operations_stop.'||p_command,'operations_stop',s.id,
    prior_state,to_jsonb(s));
  return to_jsonb(s);
end $$;

-- Retains the command from 20260924000500_external_accounts.sql
create or replace function public.assign_external_membership(p_actor uuid,p_access uuid,p_membership uuid,p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.organization_memberships; target public.organization_memberships; grant_row public.movement_access;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active
   and role::text in ('administrator','director','coordinator') for update;
 if not found then raise exception 'Manager access required' using errcode='42501'; end if;
 select * into grant_row from public.movement_access where id=p_access and organization_id=a.organization_id for update;
 if not found or grant_row.assignee_type <> 'driver' or grant_row.revoked_at is not null or grant_row.expires_at<=now() then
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

-- Retains the command from 20260924000500_external_accounts.sql
create or replace function public.grant_external_membership(p_actor uuid,p_user uuid,p_email text,p_role public.portal_role,
 p_name text,p_account_confirmed boolean,p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.organization_memberships; target_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active
   and role::text in ('administrator') for update;
 if not found then raise exception 'Manager access required' using errcode='42501'; end if;
 if p_role::text not in ('driver') or p_email<>lower(trim(p_email))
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

-- Retains the command from 20260924000500_external_accounts.sql
create or replace function public.revoke_external_membership(p_actor uuid,p_membership uuid,p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare a public.organization_memberships; target public.organization_memberships;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active
   and role::text in ('administrator') for update;
 if not found then raise exception 'Manager access required' using errcode='42501'; end if;
 select * into target from public.organization_memberships where id=p_membership and organization_id=a.organization_id
   and role::text in ('driver') for update;
 if not found then raise exception 'External account unavailable' using errcode='42501'; end if;
 update public.organization_memberships set is_active=false,updated_at=now() where id=target.id;
 update public.staff_invitations set status='revoked',updated_at=now() where organization_id=a.organization_id
   and invited_user_id=target.user_id and requested_role=target.role;
 update public.movement_access set revoked_at=coalesce(revoked_at,now()),session_hash=null
   where assignee_membership_id=target.id and revoked_at is null;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,request_id)
 values(a.organization_id,a.user_id,a.id,'external_access_revoked','organization_membership',target.id,p_request_id);
end; $$;

-- Retains the command from 20260924000600_source_review.sql
create or replace function public.record_source_verified_fact(p_actor uuid,p_report uuid,p_row uuid,p_movement uuid,p_code text,
 p_evidence text,p_container text,p_terminal text,p_booking text,p_visit text,p_deadline_date date default null,
 p_deadline_time time default null,p_timezone text default null,p_time_rule text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; r public.source_report_imports; sr public.source_report_rows;
 m public.operations_movements; f_id uuid; normalized_container text:=upper(trim(coalesce(p_container,'')));
 normalized_terminal text:=upper(trim(coalesce(p_terminal,'')));
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director','coordinator');
 if not found then raise exception 'Controller or manager required' using errcode='42501'; end if;
 select * into r from public.source_report_imports where id=p_report and organization_id=a.organization_id for update;
 select * into m from public.operations_movements where id=p_movement and organization_id=a.organization_id for update;
 if r.id is null or m.id is null or r.scan_status<>'clean' or r.status not in ('review','invalid') or m.status not in ('planned','ready')
 then raise exception 'Clean report and planned movement required' using errcode='23514'; end if;
 if p_code not in ('carrier_release','terminal_available','deadline') or length(trim(coalesce(p_evidence,''))) not between 10 and 500
 then raise exception 'Explicit source fact and evidence required' using errcode='23514'; end if;
 if p_row is not null then
   select * into sr from public.source_report_rows where id=p_row and report_id=r.id and organization_id=a.organization_id;
   if not found or sr.review_status<>'matched' or sr.job_id<>m.job_id
     or exists(select 1 from public.source_report_rows successor where successor.organization_id=a.organization_id and successor.supersedes_row_id=sr.id and successor.review_status='matched')
     or sr.container_number<>normalized_container or sr.terminal_code<>normalized_terminal
     or not ((p_booking is not null and sr.booking_reference=p_booking) or (p_visit is not null and sr.visit_reference=p_visit))
   then raise exception 'Current matched row required' using errcode='23514'; end if;
 else
   if r.status<>'invalid' then raise exception 'Manual entry requires unsupported or incomplete parsed report' using errcode='23514'; end if;
 end if;
 if normalized_container !~ '^[A-Z]{4}[0-9]{7}$' or length(normalized_terminal)<2
   or upper(coalesce(m.container_reference,''))<>normalized_container
   or not exists(select 1 from public.operations_source_refs ref where ref.organization_id=a.organization_id and ref.job_id=m.job_id and ref.active
      and ref.container_number=normalized_container and ref.terminal_code=normalized_terminal
      and ((p_booking is not null and ref.booking_reference=p_booking) or (p_visit is not null and ref.visit_reference=p_visit)))
 then raise exception 'Movement and source identity mismatch' using errcode='23514'; end if;
 if p_code='deadline' then
   if p_deadline_date is null or not exists(select 1 from pg_catalog.pg_timezone_names where name=p_timezone)
     or (p_deadline_time is null and p_time_rule<>'date_only')
     or (p_deadline_time is not null and p_time_rule not in ('source_printed','operator_confirmed'))
   then raise exception 'Deadline requires date, source timezone and time rule' using errcode='23514'; end if;
 elsif p_deadline_date is not null or p_deadline_time is not null or p_timezone is not null or p_time_rule is not null
 then raise exception 'Deadline metadata is only valid for a deadline' using errcode='23514'; end if;
 insert into public.source_verified_facts(organization_id,report_id,row_id,movement_id,code,evidence_text,container_number,terminal_code,
 booking_reference,visit_reference,deadline_date,deadline_time,deadline_timezone,deadline_time_rule,verified_by)
 values(a.organization_id,r.id,p_row,m.id,p_code,trim(p_evidence),normalized_container,normalized_terminal,
 nullif(trim(p_booking),''),nullif(trim(p_visit),''),p_deadline_date,p_deadline_time,nullif(trim(p_timezone),''),nullif(trim(p_time_rule),''),a.id) returning id into f_id;
 if p_code<>'deadline' then
   insert into public.operations_readiness_facts(organization_id,movement_id,code,source_fact_id,review_note,verified_by)
   values(a.organization_id,m.id,p_code,f_id,trim(p_evidence),a.id)
   on conflict(organization_id,movement_id,code) do update set source_document_id=null,source_fact_id=excluded.source_fact_id,
     review_note=excluded.review_note,verified_by=excluded.verified_by,verified_at=now(),revoked_at=null;
 end if;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
 values(a.organization_id,a.user_id,a.id,'source_fact.verified','source_verified_fact',f_id,
 jsonb_build_object('report_id',r.id,'row_id',p_row,'movement_id',m.id,'code',p_code,'evidence',trim(p_evidence),
 'deadline_date',p_deadline_date,'deadline_time',p_deadline_time,'timezone',p_timezone,'time_rule',p_time_rule));
 return f_id;
end $$;

-- Retains the command from 20260924000600_source_review.sql
create or replace function public.revoke_source_verified_fact(p_actor uuid,p_fact uuid,p_reason text)
returns void language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; f public.source_verified_facts;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator','director');
 if not found then raise exception 'Manager required' using errcode='42501'; end if;
 select * into f from public.source_verified_facts where id=p_fact and organization_id=a.organization_id and revoked_at is null for update;
 if not found or length(trim(coalesce(p_reason,'')))<10 then raise exception 'Active fact and reason required' using errcode='23514'; end if;
 update public.source_verified_facts set revoked_at=now() where id=f.id;
 update public.operations_readiness_facts set revoked_at=now() where source_fact_id=f.id and organization_id=a.organization_id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
 values(a.organization_id,a.user_id,a.id,'source_fact.revoked','source_verified_fact',f.id,to_jsonb(f),jsonb_build_object('reason',trim(p_reason)));
end $$;

-- Retains the command from 20260924000700_invitation_delivery.sql
create or replace function public.grant_and_queue_staff_invitation(
  p_actor uuid, p_user uuid, p_email text, p_role public.portal_role,
  p_account_confirmed boolean, p_request_id uuid, p_token_hash text, p_link_type text
) returns void language plpgsql security definer set search_path = '' as $$
declare org_id uuid; prior public.staff_invitation_delivery%rowtype;
begin
  if p_request_id is null or p_user is null or p_account_confirmed is null or
     (not p_account_confirmed and (p_token_hash is null or length(p_token_hash) > 2048 or p_link_type not in ('invite','recovery'))) or
     (p_account_confirmed and (p_token_hash is not null or p_link_type is not null)) then
    raise exception 'Invalid invitation delivery' using errcode = '22023';
  end if;
  select organization_id into org_id from public.organization_memberships
    where id = p_actor and is_active and role::text in ('administrator');
  if org_id is null then raise exception 'Administrator access required' using errcode = '42501'; end if;
  perform 1 from public.organizations where id = org_id for update;
  select * into prior from public.staff_invitation_delivery where request_id = p_request_id;
  if found then
    if prior.organization_id <> org_id or prior.canonical_email <> p_email or
       prior.requested_role <> p_role or prior.invited_user_id <> p_user then
      raise exception 'Request ID conflict' using errcode = '23505';
    end if;
    return;
  end if;
  perform public.grant_staff_membership(p_actor,p_user,p_email,p_role,p_account_confirmed,p_request_id);
  update public.staff_invitation_delivery set delivery_status='superseded',token_hash=null,
    lease_token=null,lease_until=null where organization_id=org_id and canonical_email=p_email
    and delivery_status in ('queued','processing','failed');
  insert into public.staff_invitation_delivery
    (request_id,organization_id,canonical_email,requested_role,invited_user_id,account_confirmed,token_hash,link_type)
  values (p_request_id,org_id,p_email,p_role,p_user,p_account_confirmed,p_token_hash,p_link_type);
end; $$;

-- Retains the command from 20260924000800_external_invitation_delivery.sql
create or replace function public.grant_and_queue_external_invitation(
  p_actor uuid, p_user uuid, p_email text, p_role public.portal_role,
  p_name text, p_account_confirmed boolean, p_request_id uuid,
  p_token_hash text, p_link_type text
) returns void language plpgsql security definer set search_path = '' as $$
declare org_id uuid; prior public.staff_invitation_delivery%rowtype;
begin
  if p_request_id is null or p_user is null or p_role::text not in ('driver')
     or p_account_confirmed is null or
     (not p_account_confirmed and (p_token_hash is null or length(p_token_hash)>2048 or p_link_type not in ('invite','recovery'))) or
     (p_account_confirmed and (p_token_hash is not null or p_link_type is not null)) then
    raise exception 'Invalid external invitation delivery' using errcode='22023';
  end if;
  select organization_id into org_id from public.organization_memberships
    where id=p_actor and is_active and role::text in ('administrator');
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

-- Retains the command from 20260924000900_invitation_generation.sql
create or replace function public.reserve_invitation_generation(p_actor uuid,p_email text,p_role public.portal_role,
  p_name text,p_request_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare org_id uuid; current_row public.invitation_generation; prior_delivery public.staff_invitation_delivery; new_token uuid;
begin
  if p_role is null or p_role::text not in ('administrator','director','coordinator','driver') or p_request_id is null or p_email<>lower(trim(p_email)) or length(p_email)>254 or
     (p_role::text in ('driver') and length(trim(coalesce(p_name,''))) not between 2 and 160) or
     (p_role::text not in ('driver') and p_name is not null) then
    raise exception 'Invalid invitation reservation' using errcode='22023'; end if;
  select organization_id into org_id from public.organization_memberships where id=p_actor and is_active
    and role::text = 'administrator';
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

-- Retains the command from 20260924000900_invitation_generation.sql
create or replace function public.finalize_staff_invitation_generation(p_actor uuid,p_user uuid,p_email text,
  p_role public.portal_role,p_account_confirmed boolean,p_request_id uuid,p_token_hash text,p_link_type text,p_lease uuid)
returns void language plpgsql security definer set search_path='' as $$
declare org_id uuid;
begin
  select organization_id into org_id from public.organization_memberships where id=p_actor and is_active
    and role::text in ('administrator');
  perform 1 from public.invitation_generation where organization_id=org_id and canonical_email=p_email
    and request_id=p_request_id and requested_role=p_role and requested_name is null
    and status='generating' and lease_token=p_lease and lease_until>now() for update;
  if not found then raise exception 'Invitation generation lease expired' using errcode='40001'; end if;
  perform public.grant_and_queue_staff_invitation(p_actor,p_user,p_email,p_role,p_account_confirmed,p_request_id,p_token_hash,p_link_type);
  update public.invitation_generation set status='queued',lease_token=null,lease_until=null,updated_at=now()
    where organization_id=org_id and canonical_email=p_email;
end $$;

-- Retains the command from 20260924000900_invitation_generation.sql
create or replace function public.finalize_external_invitation_generation(p_actor uuid,p_user uuid,p_email text,
  p_role public.portal_role,p_name text,p_account_confirmed boolean,p_request_id uuid,p_token_hash text,p_link_type text,p_lease uuid)
returns void language plpgsql security definer set search_path='' as $$
declare org_id uuid;
begin
  select organization_id into org_id from public.organization_memberships where id=p_actor and is_active
    and role::text in ('administrator');
  perform 1 from public.invitation_generation where organization_id=org_id and canonical_email=p_email
    and request_id=p_request_id and requested_role=p_role and requested_name=trim(p_name)
    and status='generating' and lease_token=p_lease and lease_until>now() for update;
  if not found then raise exception 'Invitation generation lease expired' using errcode='40001'; end if;
  perform public.grant_and_queue_external_invitation(p_actor,p_user,p_email,p_role,p_name,p_account_confirmed,p_request_id,p_token_hash,p_link_type);
  update public.invitation_generation set status='queued',lease_token=null,lease_until=null,updated_at=now()
    where organization_id=org_id and canonical_email=p_email;
end $$;

-- Retains the command from 20260924001000_enquiry_triage_settings.sql
create or replace function public.configure_enquiry_triage(
  p_actor uuid,p_primary uuid,p_backup uuid,p_cover uuid,p_cover_from timestamptz,p_cover_until timestamptz,
  p_calendar_from date,p_calendar_until date,p_holidays jsonb,p_calendar_reviewed boolean,p_enabled boolean
) returns void language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; person_id uuid; holiday jsonb; seen_holidays date[] := '{}'; holiday_date date;
begin
  select * into a from public.organization_memberships where id=p_actor and is_active
    and role::text in ('administrator','director');
  if not found then raise exception 'Manager access required' using errcode='42501'; end if;
  perform 1 from public.organizations where id=a.organization_id for update;
  if p_primary is null or p_backup is null or p_primary=p_backup or
    p_calendar_from is null or p_calendar_until is null or p_calendar_until<p_calendar_from or
    p_calendar_until>p_calendar_from+400 or p_holidays is null or jsonb_typeof(p_holidays)<>'array' or
    jsonb_array_length(p_holidays)>40 or p_calendar_reviewed is distinct from true or p_enabled is null or
    (p_enabled and (p_calendar_from>(now() at time zone 'Africa/Johannesburg')::date or
      p_calendar_until<(now() at time zone 'Africa/Johannesburg')::date+30)) or
    (p_cover is null and (p_cover_from is not null or p_cover_until is not null)) or
    (p_cover is not null and (p_cover_from is null or p_cover_until<=p_cover_from)) then
    raise exception 'Incomplete triage calendar or ownership' using errcode='23514'; end if;
  foreach person_id in array array[p_primary,p_backup,p_cover] loop
    if person_id is not null and not exists(select 1 from public.organization_memberships m
      where m.id=person_id and m.organization_id=a.organization_id and m.is_active
        and m.role::text in ('administrator','director','coordinator')) then
      raise exception 'Active staff owner required' using errcode='23514'; end if;
  end loop;
  for holiday in select value from jsonb_array_elements(p_holidays) loop
    if jsonb_typeof(holiday)<>'object' or coalesce(holiday->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' or
      length(trim(coalesce(holiday->>'label',''))) not between 2 and 120 then
      raise exception 'Invalid reviewed holiday' using errcode='23514'; end if;
    holiday_date := (holiday->>'date')::date;
    if holiday_date not between p_calendar_from and p_calendar_until or holiday_date=any(seen_holidays) then
      raise exception 'Invalid reviewed holiday' using errcode='23514'; end if;
    seen_holidays := array_append(seen_holidays,holiday_date);
  end loop;
  insert into public.enquiry_triage_config(organization_id,primary_membership_id,backup_membership_id,
    cover_membership_id,cover_from,cover_until,enabled,calendar_covered_from,calendar_covered_until,
    calendar_reviewed_by,calendar_reviewed_at)
  values(a.organization_id,p_primary,p_backup,p_cover,p_cover_from,p_cover_until,p_enabled,
    p_calendar_from,p_calendar_until,a.id,now())
  on conflict(organization_id) do update set primary_membership_id=excluded.primary_membership_id,
    backup_membership_id=excluded.backup_membership_id,cover_membership_id=excluded.cover_membership_id,
    cover_from=excluded.cover_from,cover_until=excluded.cover_until,enabled=excluded.enabled,
    calendar_covered_from=excluded.calendar_covered_from,calendar_covered_until=excluded.calendar_covered_until,
    calendar_reviewed_by=excluded.calendar_reviewed_by,calendar_reviewed_at=excluded.calendar_reviewed_at;
  update public.enquiry_reminder_outbox o set status='cancelled',lease_token=null,lease_until=null
    from public.enquiries e where o.enquiry_id=e.id and e.organization_id=a.organization_id
      and o.recipient_role in ('primary','backup') and o.status in ('pending','failed','processing')
      and (not p_enabled or o.recipient_membership_id is distinct from
        case o.recipient_role when 'primary' then p_primary else p_backup end);
  delete from public.enquiry_public_holidays where organization_id=a.organization_id;
  insert into public.enquiry_public_holidays(organization_id,holiday_date,label)
  select a.organization_id,(value->>'date')::date,trim(value->>'label') from jsonb_array_elements(p_holidays)
  on conflict on constraint enquiry_public_holidays_pkey do update set label=excluded.label;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
  values(a.organization_id,a.user_id,a.id,'enquiry_triage.configured','organization',a.organization_id,
    jsonb_build_object('primary',p_primary,'backup',p_backup,'cover',p_cover,'enabled',p_enabled,
      'calendar_from',p_calendar_from,'calendar_until',p_calendar_until,'holiday_count',jsonb_array_length(p_holidays)));
end $$;

-- Retains the command from 20261006170000_submission_receipts.sql
create or replace function public.submit_client_publication(p_actor uuid, p_submission_id uuid, p_command text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' set timezone = 'UTC' as $$
declare actor public.organization_memberships; normalized jsonb; fingerprint text; replay jsonb; result_id uuid;
begin
  -- Authorize before replay: a historical receipt never restores access.
  select * into actor from public.organization_memberships where id=p_actor and is_active
    and role::text in ('administrator','director','coordinator');
  if not found or actor.user_id is distinct from auth.uid() then
    raise exception 'Staff access required' using errcode='42501';
  end if;
  if actor.role::text in ('administrator','director') and coalesce(auth.jwt()->>'aal','') <> 'aal2' then
    raise exception 'Authenticator required' using errcode='42501';
  end if;
  normalized := jsonb_build_object('command',p_command,'jobId',(p_payload->>'jobId')::uuid);
  if p_command='link_job' then
    normalized := normalized || jsonb_build_object('clientId',(p_payload->>'clientId')::uuid,'requestId',nullif(p_payload->>'requestId','')::uuid);
  elsif p_command='milestone' then
    normalized := normalized || jsonb_build_object('label',trim(p_payload->>'label'),
      'occurredAt',nullif(p_payload->>'occurredAt','')::timestamptz,'confirmedEtaAt',nullif(p_payload->>'confirmedEtaAt','')::timestamptz);
  elsif p_command='share' then
    normalized := normalized || jsonb_build_object('documentId',(p_payload->>'documentId')::uuid,'displayName',trim(p_payload->>'displayName'));
  elsif p_command='revoke_share' then
    normalized := normalized || jsonb_build_object('shareId',(p_payload->>'shareId')::uuid);
  else raise exception 'Invalid publication command' using errcode='PT400'; end if;
  fingerprint := private.submission_fingerprint(jsonb_build_object('v',1,'input',normalized));
  replay := private.replay_submission(actor.organization_id,actor.user_id,'client.publication',p_submission_id,fingerprint);
  if replay is not null then return replay; end if;
  -- The existing RPC retains its AAL2, accepted-job, client, clean-source and
  -- job-document provenance checks, and writes its audit in this transaction.
  result_id := public.command_client_publication(p_actor,p_command,normalized);
  return private.complete_submission(actor.organization_id,actor.user_id,'client.publication',p_submission_id,fingerprint,
    jsonb_build_object('id',result_id));
end;
$$;

-- Retains the command from 20261006172000_client_invitation_commands.sql
create or replace function public.reserve_client_invitation_generation(p_actor uuid,p_submission_id uuid,p_client uuid,p_email text,p_role public.client_membership_role)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.organization_memberships; fingerprint text; replay jsonb; prior private.client_invitation_generation; token uuid;
begin
  if p_role is distinct from 'viewer'::public.client_membership_role then
    raise exception 'Only the Client access role is supported' using errcode='22023';
  end if;
  select * into actor from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator');
  if not found then raise exception 'Administrator required' using errcode='42501'; end if;
  if p_email is null or p_email<>lower(trim(p_email)) or length(p_email)>254 or p_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or p_role is null then
    raise exception 'Invalid client invitation' using errcode='PT400'; end if;
  perform 1 from public.organizations where id=actor.organization_id for update;
  fingerprint:=private.submission_fingerprint(jsonb_build_object('v',1,'clientId',p_client,'email',p_email,'role',p_role));
  replay:=private.replay_submission(actor.organization_id,actor.user_id,'client.invitation',p_submission_id,fingerprint);
  if replay is not null then return jsonb_build_object('state','replayed','result',replay); end if;
  if not exists(select 1 from public.client_organizations where id=p_client and operator_organization_id=actor.organization_id and is_active) then
    raise exception 'Client unavailable' using errcode='P0002'; end if;
  select * into prior from private.client_invitation_generation where organization_id=actor.organization_id
    and actor_user_id=actor.user_id and submission_id=p_submission_id for update;
  if found then
    if prior.payload_fingerprint<>fingerprint then raise exception 'Submission input conflict' using errcode='PT409'; end if;
    if prior.status='superseded' then raise exception 'Invitation superseded; start a new invitation' using errcode='PT410'; end if;
    if prior.lease_until>now() then return jsonb_build_object('state','busy'); end if;
  end if;
  if exists(select 1 from private.client_invitation_generation where organization_id=actor.organization_id
    and client_organization_id=p_client and canonical_email=p_email and status='generating' and lease_until>now()) then
    return jsonb_build_object('state','busy'); end if;
  update private.client_invitation_generation set status='superseded',lease_token=null,lease_until=null
    where organization_id=actor.organization_id and client_organization_id=p_client and canonical_email=p_email and status='generating'
      and (actor_user_id<>actor.user_id or submission_id<>p_submission_id);
  token:=gen_random_uuid();
  insert into private.client_invitation_generation(organization_id,actor_user_id,submission_id,client_organization_id,canonical_email,requested_role,payload_fingerprint,status,lease_token,lease_until)
    values(actor.organization_id,actor.user_id,p_submission_id,p_client,p_email,p_role,fingerprint,'generating',token,now()+interval '2 minutes')
    on conflict(organization_id,actor_user_id,submission_id) do update set lease_token=excluded.lease_token,lease_until=excluded.lease_until;
  return jsonb_build_object('state','acquired','lease',token);
end; $$;

-- Retains the command from 20261006172000_client_invitation_commands.sql
create or replace function public.finalize_client_invitation_generation(p_actor uuid,p_submission_id uuid,p_client uuid,p_email text,
  p_role public.client_membership_role,p_user uuid,p_account_confirmed boolean,p_token_hash text,p_link_type text,p_lease uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.organization_memberships; generation private.client_invitation_generation; fingerprint text; replay jsonb; invitation_id uuid;
begin
  if p_role is distinct from 'viewer'::public.client_membership_role then
    raise exception 'Only the Client access role is supported' using errcode='22023';
  end if;
  select * into actor from public.organization_memberships where id=p_actor and is_active and role::text in ('administrator');
  if not found then raise exception 'Administrator required' using errcode='42501'; end if;
  perform 1 from public.organizations where id=actor.organization_id for update;
  fingerprint:=private.submission_fingerprint(jsonb_build_object('v',1,'clientId',p_client,'email',p_email,'role',p_role));
  replay:=private.replay_submission(actor.organization_id,actor.user_id,'client.invitation',p_submission_id,fingerprint);
  if replay is not null then return replay; end if;
  select * into generation from private.client_invitation_generation where organization_id=actor.organization_id
    and actor_user_id=actor.user_id and submission_id=p_submission_id and payload_fingerprint=fingerprint
    and status='generating' and lease_token=p_lease and lease_until>now() for update;
  if not found then raise exception 'Invitation generation lease expired' using errcode='40001'; end if;
  if not exists(select 1 from public.client_organizations where id=p_client and operator_organization_id=actor.organization_id and is_active) then
    raise exception 'Client unavailable' using errcode='P0002'; end if;
  if p_account_confirmed is null or not exists(select 1 from auth.users where id=p_user and lower(trim(email))=p_email
      and (not p_account_confirmed or email_confirmed_at is not null)) or
    (p_account_confirmed and (p_token_hash is not null or p_link_type is not null)) or
    (not p_account_confirmed and (p_token_hash is null or length(p_token_hash) not between 1 and 2048 or p_link_type not in ('invite','recovery'))) then
    raise exception 'Invalid Auth invitation identity' using errcode='PT400'; end if;
  update public.client_invitations set status='revoked',revoked_at=now()
    where operator_organization_id=actor.organization_id and client_organization_id=p_client and canonical_email=p_email and status='pending';
  insert into public.client_invitations(operator_organization_id,client_organization_id,canonical_email,requested_role,status,
    idempotency_key,invited_by_membership_id,expires_at,accepted_user_id,accepted_at)
    values(actor.organization_id,p_client,p_email,p_role,case when p_account_confirmed then 'accepted'::public.invitation_status else 'pending'::public.invitation_status end,
      'submission:'||actor.user_id::text||':'||p_submission_id::text,actor.id,now()+interval '1 hour',
      case when p_account_confirmed then p_user end,case when p_account_confirmed then now() end) returning id into invitation_id;
  -- Pending entitlements are gated by verified email/password setup in
  -- accept_client_invitation/getClientScope; revocation always remains effective.
  insert into public.client_memberships(operator_organization_id,client_organization_id,user_id,role,is_active,revoked_at)
    values(actor.organization_id,p_client,p_user,p_role,true,null)
    on conflict(client_organization_id,user_id) do update set role=excluded.role,is_active=true,revoked_at=null;
  update public.client_invitation_delivery set delivery_status='superseded',token_hash=null,lease_token=null,lease_until=null
    where organization_id=actor.organization_id and client_organization_id=p_client and canonical_email=p_email and delivery_status in ('queued','failed','processing');
  insert into public.client_invitation_delivery(organization_id,actor_user_id,submission_id,invitation_id,client_organization_id,
    canonical_email,requested_role,invited_user_id,account_confirmed,token_hash,link_type)
    values(actor.organization_id,actor.user_id,p_submission_id,invitation_id,p_client,p_email,p_role,p_user,p_account_confirmed,p_token_hash,p_link_type);
  update private.client_invitation_generation set status='queued',lease_token=null,lease_until=null where organization_id=actor.organization_id
    and actor_user_id=actor.user_id and submission_id=p_submission_id;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,request_id,after_state)
    values(actor.organization_id,actor.user_id,actor.id,'client.invitation_queued','client_invitation',invitation_id,p_submission_id,
      jsonb_build_object('client_id',p_client,'role',p_role,'account_confirmed',p_account_confirmed));
  return private.complete_submission(actor.organization_id,actor.user_id,'client.invitation',p_submission_id,fingerprint,
    jsonb_build_object('invited',true,'id',invitation_id,'status',case when p_account_confirmed then 'active' else 'pending' end,'deliveryStatus','queued'));
end; $$;

-- Retains the command from 20260922150000_client_portal_reporting.sql (subsequently moved to private)
create or replace function private.command_client_publication_impl(actor_membership_id uuid, command text, payload jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare actor public.organization_memberships%rowtype; job public.operations_jobs%rowtype;
  client_id uuid; result_id uuid; doc public.source_documents%rowtype;
begin
  select * into actor from public.organization_memberships where id=actor_membership_id and is_active
    and role::text in ('administrator','director','coordinator');
  if not found or actor.user_id <> auth.uid() then raise exception 'Staff access required' using errcode='42501'; end if;
  if command = 'link_job' then
    select * into job from public.operations_jobs where id=(payload->>'jobId')::uuid and organization_id=actor.organization_id for update;
    if not found or job.status = 'draft' then raise exception 'Accepted job required' using errcode='P0002'; end if;
    client_id := (payload->>'clientId')::uuid;
    if not exists(select 1 from public.client_organizations where id=client_id and operator_organization_id=actor.organization_id and is_active)
      then raise exception 'Client unavailable' using errcode='P0002'; end if;
    update public.operations_jobs set client_organization_id=client_id where id=job.id;
    if nullif(payload->>'requestId','') is not null then
      update public.client_requests set status='accepted',job_id=job.id,updated_at=now()
      where id=(payload->>'requestId')::uuid and operator_organization_id=actor.organization_id
        and client_organization_id=client_id and status in ('submitted','under_review');
      if not found then raise exception 'Request unavailable' using errcode='P0002'; end if;
    end if;
    result_id := job.id;
  elsif command in ('milestone','share','revoke_share') then
    select * into job from public.operations_jobs where id=(payload->>'jobId')::uuid and organization_id=actor.organization_id
      and client_organization_id is not null and status <> 'draft' for update;
    if not found then raise exception 'Linked accepted job required' using errcode='P0002'; end if;
    client_id := job.client_organization_id;
    if command = 'milestone' then
      if length(trim(coalesce(payload->>'label',''))) not between 2 and 160 then raise exception 'Invalid milestone'; end if;
      insert into public.client_job_updates(operator_organization_id,client_organization_id,job_id,label,occurred_at,confirmed_eta_at,eta_confirmed_by,created_by)
      values(actor.organization_id,client_id,job.id,trim(payload->>'label'),nullif(payload->>'occurredAt','')::timestamptz,
        nullif(payload->>'confirmedEtaAt','')::timestamptz,
        case when nullif(payload->>'confirmedEtaAt','') is null then null else actor.id end,actor.id) returning id into result_id;
    elsif command = 'share' then
      select * into doc from public.source_documents where id=(payload->>'documentId')::uuid and organization_id=actor.organization_id
        and status='verified' and scan_status='clean';
      if not found then raise exception 'Verified clean document required' using errcode='P0002'; end if;
      if length(trim(coalesce(payload->>'displayName',''))) not between 1 and 160 then raise exception 'Invalid display name'; end if;
      insert into public.client_document_shares(operator_organization_id,client_organization_id,job_id,document_id,display_name,shared_by)
      values(actor.organization_id,client_id,job.id,doc.id,trim(payload->>'displayName'),actor.id)
      on conflict(client_organization_id,document_id) do update set revoked_at=null,display_name=excluded.display_name,
        shared_by=excluded.shared_by,shared_at=now(),job_id=excluded.job_id returning id into result_id;
    else
      update public.client_document_shares set revoked_at=now() where id=(payload->>'shareId')::uuid
        and operator_organization_id=actor.organization_id and client_organization_id=client_id and job_id=job.id
        and revoked_at is null returning id into result_id;
      if result_id is null then raise exception 'Share unavailable' using errcode='P0002'; end if;
    end if;
  else raise exception 'Unknown command'; end if;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
  values(actor.organization_id,actor.user_id,actor.id,'client.'||command,'client_publication',result_id,payload);
  return result_id;
end $$;

-- Retains the command from 20260923030000_staff_access_management.sql
create or replace function public.accept_staff_invitation(p_user uuid, p_email text)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  invitation_row public.staff_invitations%rowtype;
  membership_id uuid;
  accepted_count integer := 0;
begin
  for invitation_row in
    select * from public.staff_invitations
    where requested_role::text in ('administrator','director','coordinator') and invited_user_id = p_user and canonical_email = lower(trim(p_email))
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

-- Retains the command from 20260924000500_external_accounts.sql
create or replace function public.accept_external_invitation(p_user uuid,p_email text)
returns integer language plpgsql security definer set search_path = '' as $$
declare invitation_row public.staff_invitations; membership_id uuid; accepted_count integer:=0;
begin
 for invitation_row in select * from public.staff_invitations where invited_user_id=p_user
   and canonical_email=lower(trim(p_email)) and requested_role::text in ('driver')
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

-- Retains the command from 20260922160000_phase_six.sql
create or replace function public.issue_movement_access(p_actor uuid,p_user uuid,p_input jsonb,p_token_hash text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare a public.organization_memberships; m public.operations_movements; j public.operations_jobs; g public.movement_access;
begin
 a := private.execution_staff(p_actor,p_user);
 if p_input->>'assigneeType' is distinct from 'driver' then
   raise exception 'Partner appointment requires the Director approval workflow' using errcode='42501';
 end if;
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

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists memberships_self_or_operations_read on public.organization_memberships;
create policy memberships_self_or_operations_read on public.organization_memberships
for select to authenticated
using (
  user_id = (select auth.uid())
  or private.has_org_role(
    organization_id,
    array['administrator', 'director', 'coordinator']::public.portal_role[]
  )
);

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists escalation_policy_operations_read on public.escalation_policies;
create policy escalation_policy_operations_read on public.escalation_policies
for select to authenticated
using (private.has_org_role(
  organization_id,
  array['administrator', 'director', 'coordinator']::public.portal_role[]
));

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists documents_shipment_access_read on public.source_documents;
create policy documents_shipment_access_read on public.source_documents
for select to authenticated
using (
  private.has_org_role(
    organization_id,
    array['administrator', 'director', 'coordinator']::public.portal_role[]
  )
  or exists (
    select 1 from public.shipments shipment
    where shipment.verified_source_document_id = source_documents.id
      and private.is_assigned_driver(shipment.id)
  )
  or exists (
    select 1 from public.operational_tasks task
    where task.completion_evidence_document_id = source_documents.id
      and private.is_assigned_driver(task.shipment_id)
  )
);

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists deadlines_operations_read on public.deadline_clocks;
create policy deadlines_operations_read on public.deadline_clocks
for select to authenticated
using (private.has_org_role(
  organization_id,
  array['administrator', 'director', 'coordinator']::public.portal_role[]
));

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists audit_privileged_read on public.audit_events;
create policy audit_privileged_read on public.audit_events
for select to authenticated
using (private.has_org_role(
  organization_id,
  array['administrator', 'director']::public.portal_role[]
));

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists shipment_objects_staff_read on storage.objects;
create policy shipment_objects_staff_read on storage.objects
for select to authenticated
using (
  bucket_id = 'shipment-documents'
  and exists (
    select 1
    from public.source_documents document
    where document.storage_bucket = bucket_id
      and document.storage_path = name
      and document.status = 'verified'
      and document.scan_status = 'clean'
      and private.has_org_role(
        document.organization_id,
        array['administrator', 'director', 'coordinator']::public.portal_role[]
      )
      and (
        exists (
          select 1 from public.shipments shipment
          where shipment.organization_id = document.organization_id
            and shipment.verified_source_document_id = document.id
        )
        or exists (
          select 1 from public.work_orders work_order
          where work_order.organization_id = document.organization_id
            and work_order.source_document_id = document.id
        )
        or exists (
          select 1 from public.milestones milestone
          where milestone.organization_id = document.organization_id
            and milestone.source_document_id = document.id
        )
        or exists (
          select 1 from public.deadline_clocks deadline
          where deadline.organization_id = document.organization_id
            and deadline.source_document_id = document.id
        )
        or exists (
          select 1 from public.operational_tasks task
          where task.organization_id = document.organization_id
            and task.completion_evidence_document_id = document.id
        )
      )
  )
);

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists external_events_operations_read on public.external_events;
create policy external_events_operations_read on public.external_events for select to authenticated
using (private.has_org_role(organization_id, array['administrator', 'director', 'coordinator']::public.portal_role[]));

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists reconciliation_exceptions_operations_read on public.reconciliation_exceptions;
create policy reconciliation_exceptions_operations_read on public.reconciliation_exceptions for select to authenticated
using (private.has_org_role(organization_id, array['administrator', 'director', 'coordinator']::public.portal_role[]));

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists operations_jobs_staff_read on public.operations_jobs;
create policy operations_jobs_staff_read on public.operations_jobs for select to authenticated using (
  private.has_org_role(organization_id, array['administrator', 'director', 'coordinator']::public.portal_role[])
);

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists operations_movements_staff_read on public.operations_movements;
create policy operations_movements_staff_read on public.operations_movements for select to authenticated using (
  private.has_org_role(organization_id, array['administrator', 'director', 'coordinator']::public.portal_role[])
);

-- Canonical read policy; all tenant/assignment/MFA predicates retained.
drop policy if exists operations_stops_staff_read on public.operations_stops;
create policy operations_stops_staff_read on public.operations_stops for select to authenticated using (
  private.has_org_role(organization_id, array['administrator', 'director', 'coordinator']::public.portal_role[])
);

-- Preserve the current definer-based cover lookup.
alter policy enquiries_scoped_read on public.enquiries using (
  organization_id is not null
  and private.has_org_role(organization_id, array['administrator','director','coordinator']::public.portal_role[])
  and (
    private.has_org_role(organization_id, array['administrator','director']::public.portal_role[])
    or exists (
      select 1 from public.organization_memberships m
      where m.id = assigned_membership_id and m.organization_id = enquiries.organization_id
        and m.user_id = auth.uid() and m.is_active
    )
    or private.is_current_enquiry_cover(organization_id)
  )
);
