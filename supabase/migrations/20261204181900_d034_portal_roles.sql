-- D-034: canonical portal and client roles. Historical migrations remain immutable.
-- A finance-only account is not upgraded or deleted by this migration.
-- Rollback: restore the verified pre-WP-2 backup as one unit with the old app.
-- The two many-to-one role merges cannot be reversed losslessly from this schema.
BEGIN;
SET LOCAL lock_timeout = '10s';
DO $wp2$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_enum
    WHERE enumtypid = 'public.portal_role'::regtype AND enumlabel = 'finance_read_only'
  ) THEN
    IF pg_catalog.enum_range(NULL::public.portal_role)::text <> '{admin,director,ops_controller,staff,driver}'
      OR pg_catalog.enum_range(NULL::public.client_membership_role)::text <> '{client_admin,client_viewer}' THEN
      RAISE EXCEPTION 'Unexpected portal or client role schema';
    END IF;
    RETURN;
  END IF;

  LOCK TABLE public.organization_memberships, public.staff_invitations IN ACCESS EXCLUSIVE MODE;
  IF EXISTS (SELECT 1 FROM public.organization_memberships WHERE role::text = 'finance_read_only')
    OR EXISTS (SELECT 1 FROM public.staff_invitations WHERE requested_role::text = 'finance_read_only') THEN
    RAISE EXCEPTION 'WP-2 requires an administrator to resolve legacy finance access before migration'
      USING ERRCODE = '23514';
  END IF;

  -- Drop only the dependencies on the retiring type. No CASCADE.
  DROP POLICY audit_privileged_read ON public.audit_events;

  DROP POLICY deadlines_operations_read ON public.deadline_clocks;

  DROP POLICY enquiries_staff_read ON public.enquiries;

  DROP POLICY escalation_policy_operations_read ON public.escalation_policies;

  DROP POLICY external_events_operations_read ON public.external_events;

  DROP POLICY locations_member_read ON public.locations;

  DROP POLICY operations_jobs_staff_read ON public.operations_jobs;

  DROP POLICY operations_movements_staff_read ON public.operations_movements;

  DROP POLICY operations_stops_staff_read ON public.operations_stops;

  DROP POLICY memberships_self_or_operations_read ON public.organization_memberships;

  DROP POLICY organizations_member_read ON public.organizations;

  DROP POLICY reconciliation_exceptions_operations_read ON public.reconciliation_exceptions;

  DROP POLICY documents_shipment_access_read ON public.source_documents;

  DROP POLICY shipment_objects_staff_read ON storage.objects;

  DROP FUNCTION public.manage_staff_membership(uuid,uuid,text,public.portal_role,uuid);

  DROP FUNCTION public.grant_staff_membership(uuid,uuid,text,public.portal_role,boolean,uuid);

  DROP FUNCTION private.has_org_role(uuid,public.portal_role[]);

  ALTER TABLE public.staff_invitations DROP CONSTRAINT staff_invitations_requested_role_check;

  CREATE TYPE public.portal_role_v2 AS ENUM ('admin','director','ops_controller','staff','driver');

  ALTER TABLE public.organization_memberships ALTER COLUMN role TYPE public.portal_role_v2 USING (
    CASE role::text
      WHEN 'administrator' THEN 'admin' WHEN 'portal_admin' THEN 'admin'
      WHEN 'director_manager' THEN 'director' WHEN 'operations_controller' THEN 'ops_controller'
      WHEN 'coordinator' THEN 'staff' ELSE role::text
    END
  )::public.portal_role_v2;

  ALTER TABLE public.staff_invitations ALTER COLUMN requested_role TYPE public.portal_role_v2 USING (
    CASE requested_role::text
      WHEN 'administrator' THEN 'admin' WHEN 'portal_admin' THEN 'admin'
      WHEN 'director_manager' THEN 'director' WHEN 'operations_controller' THEN 'ops_controller'
      WHEN 'coordinator' THEN 'staff' ELSE requested_role::text
    END
  )::public.portal_role_v2;

  DROP TYPE public.portal_role RESTRICT;

  ALTER TYPE public.portal_role_v2 RENAME TO portal_role;

  ALTER TYPE public.client_membership_role RENAME VALUE 'viewer' TO 'client_viewer';

  ALTER TABLE public.staff_invitations ADD CONSTRAINT staff_invitations_requested_role_check CHECK (requested_role IN ('admin','director','ops_controller','staff'));

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION private.has_org_role(requested_organization_id uuid, allowed_roles public.portal_role[])
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select (select auth.uid()) is not null
    and exists (
      select 1
      from public.organization_memberships membership
      where membership.organization_id = requested_organization_id
        and membership.user_id = (select auth.uid())
        and membership.is_active
        and membership.role = any(allowed_roles)
    );
$function$
$definition$;

  REVOKE ALL ON FUNCTION private.has_org_role(uuid,public.portal_role[]) FROM PUBLIC, anon, authenticated, service_role;

  GRANT EXECUTE ON FUNCTION private.has_org_role(uuid,public.portal_role[]) TO authenticated;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION private.can_read_shipment(requested_organization_id uuid, requested_shipment_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select private.has_org_role(
      requested_organization_id,
      array['admin', 'director', 'ops_controller', 'staff']::public.portal_role[]
    )
    or private.is_assigned_driver(requested_shipment_id);
$function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION private.career_admin(p_actor uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select exists(select 1 from public.organization_memberships m where m.user_id=p_actor and m.is_active
   and m.role::text in ('admin', 'director'));
$function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION private.execution_staff(p_actor uuid, p_user uuid)
 RETURNS public.organization_memberships
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare a public.organization_memberships;
begin
 select * into a from public.organization_memberships where id=p_actor and user_id=p_user and is_active
 and role::text in ('admin', 'director', 'ops_controller', 'staff');
 if not found then raise exception 'Staff access required' using errcode='42501'; end if;
 return a;
end; $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION private.phase6_staff(p_actor uuid)
 RETURNS public.organization_memberships
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.organization_memberships;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in
   ('admin', 'director', 'ops_controller', 'staff');
 if not found then raise exception 'Staff access required' using errcode='42501'; end if;
 return a;
end $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION private.wp0a_original_client_publication(actor_membership_id uuid, command text, payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor public.organization_memberships%rowtype; job public.operations_jobs%rowtype;
  client_id uuid; result_id uuid; doc public.source_documents%rowtype;
begin
  select * into actor from public.organization_memberships where id=actor_membership_id and is_active
    and role::text in ('admin', 'director', 'ops_controller', 'staff');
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
        and client_organization_id=client_id and status in ('submitted', 'under_review');
      if not found then raise exception 'Request unavailable' using errcode='P0002'; end if;
    end if;
    result_id := job.id;
  elsif command in ('milestone', 'share', 'revoke_share') then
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
end $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.acknowledge_phase4_alert(p_actor uuid, p_alert uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m public.organization_memberships; a public.alerts;
begin
 select * into m from public.organization_memberships where id=p_actor and is_active and role::text in ('admin', 'director', 'ops_controller', 'staff');
 if not found then raise exception 'staff required' using errcode='42501'; end if;
 select * into a from public.alerts where id=p_alert and organization_id=m.organization_id for update;
 if not found or a.status<>'open' then raise exception 'alert unavailable'; end if;
 if not exists(select 1 from public.shipments s where s.id=a.shipment_id and s.organization_id=m.organization_id
   and (s.primary_owner_membership_id=m.id or s.backup_owner_membership_id=m.id))
   and m.role::text not in ('admin', 'director') then raise exception 'alert owner required' using errcode='42501'; end if;
 update public.alerts set status='acknowledged',acknowledged_at=now(),acknowledged_by_membership_id=m.id where id=a.id;
end; $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.add_operations_source_ref(p_actor uuid, p_job uuid, p_container text, p_terminal text, p_booking text, p_visit text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('admin', 'director', 'ops_controller', 'staff');
 if not found or not exists(select 1 from public.operations_jobs where id=p_job and organization_id=a.organization_id) then raise exception 'job unavailable'; end if;
 if p_container !~ '^[A-Z]{4}[0-9]{7}$' or length(trim(p_terminal))<2 or (nullif(trim(p_booking),'') is null and nullif(trim(p_visit),'') is null) then raise exception 'container and matching context required'; end if;
 insert into public.operations_source_refs(organization_id,job_id,container_number,terminal_code,booking_reference,visit_reference)
 values(a.organization_id,p_job,p_container,upper(trim(p_terminal)),nullif(trim(p_booking),''),nullif(trim(p_visit),'')) returning id into v_id;
 return v_id;
end; $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.command_client_publication(actor_membership_id uuid, command text, payload jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor public.organization_memberships%rowtype;
  job public.operations_jobs%rowtype;
  doc uuid;
  result_id uuid;
  label text;
begin
  select * into actor from public.organization_memberships where id=actor_membership_id and is_active
    and role::text in ('admin', 'director', 'ops_controller', 'staff');
  if not found or actor.user_id is distinct from auth.uid() then
    raise exception 'Staff access required' using errcode='42501';
  end if;
  if command not in ('share', 'revoke_share') or command is null then
    result_id := private.wp0a_original_client_publication(actor_membership_id,command,payload);
    if command='link_job' then
      -- A transfer must not automatically publish anything to the new client,
      -- nor revive an old share if the job is linked back to the original client.
      update public.client_document_shares s set revoked_at=now()
      from private.client_document_share_metadata m, public.operations_jobs j
      where s.job_id=result_id and s.revoked_at is null and m.job_id=s.job_id and m.document_id=s.document_id
        and j.id=s.job_id and m.client_organization_id is distinct from j.client_organization_id;
    end if;
    return result_id;
  end if;
  select * into job from public.operations_jobs where id=(payload->>'jobId')::uuid
    and organization_id=actor.organization_id and client_organization_id is not null
    and status <> 'draft' for update;
  if not found then raise exception 'Linked accepted job required' using errcode='P0002'; end if;
  if command='share' then
    label := trim(coalesce(payload->>'displayName',''));
    if length(label) not between 1 and 160 then raise exception 'Invalid display name'; end if;
    if not exists (select 1 from public.client_organizations c where c.id=job.client_organization_id
      and c.operator_organization_id=actor.organization_id and c.is_active) then
      raise exception 'Client unavailable' using errcode='P0002';
    end if;
    select d.id into doc from public.source_documents d
    join public.operations_job_documents l on l.job_id=job.id and l.document_id=d.id
      and l.organization_id=d.organization_id
    where d.id=(payload->>'documentId')::uuid and d.organization_id=actor.organization_id
      and d.status='verified' and d.scan_status='clean';
    if not found then raise exception 'Verified clean document linked to this job required' using errcode='P0002'; end if;
    insert into public.client_document_shares(job_id,document_id,shared_by)
    values(job.id,doc,actor.id)
    on conflict(job_id,document_id) do update
      set revoked_at=null,shared_by=excluded.shared_by,created_at=now();
    insert into private.client_document_share_metadata as m(job_id,document_id,client_organization_id,display_name)
    values(job.id,doc,job.client_organization_id,label)
    on conflict(job_id,document_id) do update set
      id=case when m.client_organization_id=excluded.client_organization_id then m.id else excluded.id end,
      client_organization_id=excluded.client_organization_id, display_name=excluded.display_name
    returning id into result_id;
  else
    update public.client_document_shares s set revoked_at=now()
    from private.client_document_share_metadata m
    where s.job_id=job.id and s.revoked_at is null and m.job_id=s.job_id and m.document_id=s.document_id
      and m.id=(payload->>'shareId')::uuid and m.client_organization_id=job.client_organization_id
    returning m.id into result_id;
    if not found then raise exception 'Share unavailable' using errcode='P0002'; end if;
  end if;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
  values(actor.organization_id,actor.user_id,actor.id,'client.'||command,'client_publication',result_id,payload);
  return result_id;
end $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.create_operations_job(actor_membership_id uuid, job_input jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor_row public.organization_memberships%rowtype;
declare created_job public.operations_jobs%rowtype;
declare movement_id uuid := gen_random_uuid();
declare stop_value jsonb;
declare stop_number integer := 0;
begin
  select * into actor_row from public.organization_memberships m
  where m.id = actor_membership_id and m.is_active
    and m.role::text in ('admin', 'director', 'ops_controller', 'staff');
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
end; $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.create_source_report(p_actor uuid, p_sha text, p_path text, p_name text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('admin', 'director', 'ops_controller', 'staff');
 if not found then raise exception 'staff required' using errcode='42501'; end if;
 if p_sha !~ '^[a-f0-9]{64}$' or p_path !~ '^[a-f0-9-]{36}/[a-f0-9]{64}\.pdf$' or length(trim(p_name)) not between 2 and 120 then raise exception 'invalid report'; end if;
 insert into public.source_report_imports(organization_id,uploaded_by,source_name,storage_path,sha256)
 values(a.organization_id,a.id,p_name,p_path,p_sha) on conflict(organization_id,sha256) do nothing returning id into v_id;
 if v_id is null then select id into v_id from public.source_report_imports where organization_id=a.organization_id and sha256=p_sha; end if;
 return v_id;
end; $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.escalate_due_critical_alerts(p_limit integer DEFAULT 20)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
     where d.organization_id=a.organization_id and d.starts_at<=now() and d.ends_at>now() and m.is_active and m.role::text in ('admin', 'director')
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
end; $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.grant_staff_membership(p_actor uuid, p_user uuid, p_email text, p_role public.portal_role, p_account_confirmed boolean, p_request_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor_row public.organization_memberships%rowtype;
  target_id uuid;
begin
  select * into actor_row from public.organization_memberships where id = p_actor and is_active;
  if not found or actor_row.role <> 'admin' then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('admin', 'director', 'ops_controller', 'staff') or p_email <> lower(trim(p_email)) then
    raise exception 'Invalid staff grant' using errcode = '22023';
  end if;
  perform 1 from public.organizations where id = actor_row.organization_id for update;
  select * into actor_row from public.organization_memberships where id = p_actor and is_active;
  if not found or actor_row.role <> 'admin' then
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
$function$
$definition$;

  REVOKE ALL ON FUNCTION public.grant_staff_membership(uuid,uuid,text,public.portal_role,boolean,uuid) FROM PUBLIC, anon, authenticated, service_role;

  GRANT EXECUTE ON FUNCTION public.grant_staff_membership(uuid,uuid,text,public.portal_role,boolean,uuid) TO service_role;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.mark_shipment_ready(requested_shipment_id uuid, expected_version integer, verified_deadline_id uuid, actor_membership_id uuid, request_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
      and m.is_active and m.role in ('admin', 'ops_controller')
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
$function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.record_phase4_absence(p_actor uuid, p_member uuid, p_start timestamp with time zone, p_end timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('admin', 'director');
 if not found or p_end<=p_start or p_end>p_start+interval '90 days' then raise exception 'invalid absence'; end if;
 if not exists(select 1 from public.organization_memberships where id=p_member and organization_id=a.organization_id) then raise exception 'member unavailable'; end if;
 insert into public.phase4_staff_absences(organization_id,membership_id,starts_at,ends_at,created_by)
 values(a.organization_id,p_member,p_start,p_end,a.id) returning id into v_id; return v_id;
end; $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.register_fleet_vehicle(p_actor uuid, p_reference text, p_tracker text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('admin', 'director');
 if not found then raise exception 'admin required' using errcode='42501'; end if;
 if length(trim(p_reference)) not between 2 and 80 or (p_tracker is not null and length(trim(p_tracker)) not between 2 and 120) then raise exception 'invalid vehicle'; end if;
 insert into public.fleet_vehicles(organization_id,reference,tracker_identifier) values(a.organization_id,trim(p_reference),nullif(trim(p_tracker),'')) returning id into v_id;
 return v_id;
end; $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.review_source_report_row(p_actor uuid, p_row uuid, p_job uuid, p_decision text, p_note text, p_supersedes uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.organization_memberships; row_data public.source_report_rows; report_data public.source_report_imports; prior public.source_report_rows;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('admin', 'director', 'ops_controller', 'staff');
 if not found then raise exception 'staff required' using errcode='42501'; end if;
 select * into row_data from public.source_report_rows where id=p_row and organization_id=a.organization_id for update;
 if not found or row_data.review_status not in ('pending', 'conflict') then raise exception 'row unavailable'; end if;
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
 elsif p_decision not in ('rejected', 'duplicate') or length(trim(coalesce(p_note,'')))<3 then raise exception 'review reason required'; end if;
 update public.source_report_rows set review_status=p_decision,job_id=p_job,supersedes_row_id=p_supersedes,reviewed_by=a.id,reviewed_at=now(),review_note=p_note where id=p_row;
end; $function$
$definition$;

  EXECUTE $definition$
CREATE OR REPLACE FUNCTION public.schedule_phase4_duty(p_actor uuid, p_director uuid, p_start timestamp with time zone, p_end timestamp with time zone)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare a public.organization_memberships; v_id uuid;
begin
 select * into a from public.organization_memberships where id=p_actor and is_active and role::text in ('admin', 'director');
 if not found or p_end<=p_start or p_end>p_start+interval '31 days' then raise exception 'invalid duty schedule'; end if;
 if not exists(select 1 from public.organization_memberships where id=p_director and organization_id=a.organization_id and is_active and role::text in ('admin', 'director')) then raise exception 'active director required'; end if;
 insert into public.phase4_duty_roster(organization_id,director_membership_id,starts_at,ends_at,created_by)
 values(a.organization_id,p_director,p_start,p_end,a.id) returning id into v_id; return v_id;
end; $function$
$definition$;

  EXECUTE $definition$
CREATE FUNCTION public.command_change_staff_role(p_actor uuid, p_membership uuid, p_new_role public.portal_role)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
  actor public.organization_memberships%rowtype;
  target public.organization_memberships%rowtype;
  org uuid;
BEGIN
  SELECT organization_id INTO org FROM public.organization_memberships WHERE id = p_actor;
  -- All mutations affecting the active-admin count serialize on this organisation.
  PERFORM 1 FROM public.organizations WHERE id = org FOR UPDATE;
  SELECT * INTO actor FROM public.organization_memberships
    WHERE id = p_actor AND organization_id = org AND is_active AND role IN ('admin','director');
  IF NOT FOUND THEN RAISE EXCEPTION 'Administrator or director access required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO target FROM public.organization_memberships
    WHERE id = p_membership AND organization_id = org AND is_active FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Active staff membership unavailable' USING ERRCODE = '42501'; END IF;
  IF p_new_role IS NULL THEN RAISE EXCEPTION 'Role required' USING ERRCODE = '22023'; END IF;
  IF actor.role <> 'admin' AND (target.role = 'admin' OR p_new_role = 'admin') THEN
    RAISE EXCEPTION 'Only administrators can change administrator access' USING ERRCODE = '42501';
  END IF;
  IF target.role = p_new_role THEN RETURN; END IF;
  IF target.role = 'admin' AND NOT EXISTS (
    SELECT 1 FROM public.organization_memberships WHERE organization_id = org
      AND is_active AND role = 'admin' AND id <> target.id
  ) THEN RAISE EXCEPTION 'The last administrator cannot be removed' USING ERRCODE = '23514'; END IF;
  UPDATE public.organization_memberships SET role = p_new_role, updated_at = now() WHERE id = target.id;
  -- Accepted invitations are historical records. Pending memberships cannot be changed here.
  INSERT INTO public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
  VALUES (org,actor.user_id,actor.id,'staff_role_changed','organization_membership',target.id,
    jsonb_build_object('role',target.role),jsonb_build_object('role',p_new_role));
END
$fn$;
$definition$;

  EXECUTE $definition$
CREATE FUNCTION public.command_revoke_staff_access(p_actor uuid, p_membership uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $fn$
DECLARE
  actor public.organization_memberships%rowtype;
  target public.organization_memberships%rowtype;
  org uuid;
BEGIN
  SELECT organization_id INTO org FROM public.organization_memberships WHERE id = p_actor;
  PERFORM 1 FROM public.organizations WHERE id = org FOR UPDATE;
  SELECT * INTO actor FROM public.organization_memberships
    WHERE id = p_actor AND organization_id = org AND is_active AND role = 'admin';
  IF NOT FOUND THEN RAISE EXCEPTION 'Administrator access required' USING ERRCODE = '42501'; END IF;
  -- Invite acceptance takes this row lock before touching membership.
  PERFORM 1 FROM public.staff_invitations i JOIN public.organization_memberships m
    ON m.organization_id = i.organization_id AND m.user_id = i.invited_user_id
    WHERE m.id = p_membership AND m.organization_id = org FOR UPDATE OF i;
  SELECT * INTO target FROM public.organization_memberships WHERE id = p_membership AND organization_id = org FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Staff membership unavailable' USING ERRCODE = '42501'; END IF;
  IF target.is_active AND target.role = 'admin' AND NOT EXISTS (
    SELECT 1 FROM public.organization_memberships WHERE organization_id = org
      AND is_active AND role = 'admin' AND id <> target.id
  ) THEN RAISE EXCEPTION 'The last administrator cannot be removed' USING ERRCODE = '23514'; END IF;
  UPDATE public.organization_memberships SET is_active = false, updated_at = now() WHERE id = target.id;
  UPDATE public.staff_invitations SET status = 'revoked', updated_at = now()
    WHERE organization_id = org AND invited_user_id = target.user_id AND status <> 'revoked';
  IF target.is_active OR FOUND THEN
    INSERT INTO public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
    VALUES (org,actor.user_id,actor.id,'staff_access_revoked','organization_membership',target.id,
      jsonb_build_object('role',target.role,'is_active',target.is_active),
      jsonb_build_object('role',target.role,'is_active',false));
  END IF;
END
$fn$;
$definition$;

  REVOKE ALL ON FUNCTION public.command_change_staff_role(uuid,uuid,public.portal_role) FROM PUBLIC, anon, authenticated, service_role;

  GRANT EXECUTE ON FUNCTION public.command_change_staff_role(uuid,uuid,public.portal_role) TO service_role;

  REVOKE ALL ON FUNCTION public.command_revoke_staff_access(uuid,uuid) FROM PUBLIC, anon, authenticated, service_role;

  GRANT EXECUTE ON FUNCTION public.command_revoke_staff_access(uuid,uuid) TO service_role;

  -- AR-05: readiness sign-off is narrower than dispatch and report access.
  EXECUTE $definition$
create or replace function public.command_operations_movement(p_actor uuid,p_movement uuid,p_expected_movement_version integer,p_expected_job_version integer,p_command text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; m public.operations_movements; j public.operations_jobs; next_status text;
begin
 a:=private.phase6_staff(p_actor);
 if p_command='mark_ready' and a.role not in ('admin','ops_controller')
   then raise exception 'Admin or Ops controller readiness sign-off required' using errcode='42501'; end if;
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
$definition$;

  CREATE POLICY audit_privileged_read ON public.audit_events AS PERMISSIVE FOR SELECT TO authenticated
USING ((SELECT auth.jwt()->>'aal') = 'aal2' AND private.has_org_role(organization_id, ARRAY['admin'::public.portal_role]));

  CREATE POLICY deadlines_operations_read ON public.deadline_clocks AS PERMISSIVE FOR SELECT TO authenticated
USING (private.has_org_role(organization_id, ARRAY['admin'::public.portal_role, 'director'::public.portal_role, 'ops_controller'::public.portal_role, 'staff'::public.portal_role]));

  CREATE POLICY enquiries_staff_read ON public.enquiries AS PERMISSIVE FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.organization_memberships AS m WHERE m.user_id=(SELECT auth.uid()) AND m.is_active AND m.role IN ('admin','director','ops_controller','staff')));

  CREATE POLICY escalation_policy_operations_read ON public.escalation_policies AS PERMISSIVE FOR SELECT TO authenticated
USING (private.has_org_role(organization_id, ARRAY['admin'::public.portal_role, 'director'::public.portal_role, 'ops_controller'::public.portal_role, 'staff'::public.portal_role]));

  CREATE POLICY external_events_operations_read ON public.external_events AS PERMISSIVE FOR SELECT TO authenticated
USING (private.has_org_role(organization_id, ARRAY['admin'::public.portal_role, 'director'::public.portal_role, 'ops_controller'::public.portal_role, 'staff'::public.portal_role]));

  CREATE POLICY locations_member_read ON public.locations AS PERMISSIVE FOR SELECT TO authenticated
USING (private.has_org_role(organization_id, enum_range(NULL::public.portal_role)));

  CREATE POLICY operations_jobs_staff_read ON public.operations_jobs AS PERMISSIVE FOR SELECT TO authenticated
USING (private.has_org_role(organization_id, ARRAY['admin'::public.portal_role, 'director'::public.portal_role, 'ops_controller'::public.portal_role, 'staff'::public.portal_role]));

  CREATE POLICY operations_movements_staff_read ON public.operations_movements AS PERMISSIVE FOR SELECT TO authenticated
USING (private.has_org_role(organization_id, ARRAY['admin'::public.portal_role, 'director'::public.portal_role, 'ops_controller'::public.portal_role, 'staff'::public.portal_role]));

  CREATE POLICY operations_stops_staff_read ON public.operations_stops AS PERMISSIVE FOR SELECT TO authenticated
USING (private.has_org_role(organization_id, ARRAY['admin'::public.portal_role, 'director'::public.portal_role, 'ops_controller'::public.portal_role, 'staff'::public.portal_role]));

  CREATE POLICY memberships_self_or_operations_read ON public.organization_memberships AS PERMISSIVE FOR SELECT TO authenticated
USING (((user_id = ( SELECT auth.uid() AS uid)) OR private.has_org_role(organization_id, ARRAY['admin'::public.portal_role, 'director'::public.portal_role, 'ops_controller'::public.portal_role, 'staff'::public.portal_role])));

  CREATE POLICY organizations_member_read ON public.organizations AS PERMISSIVE FOR SELECT TO authenticated
USING (private.has_org_role(id, enum_range(NULL::public.portal_role)));

  CREATE POLICY reconciliation_exceptions_operations_read ON public.reconciliation_exceptions AS PERMISSIVE FOR SELECT TO authenticated
USING (private.has_org_role(organization_id, ARRAY['admin'::public.portal_role, 'director'::public.portal_role, 'ops_controller'::public.portal_role, 'staff'::public.portal_role]));

  CREATE POLICY documents_shipment_access_read ON public.source_documents AS PERMISSIVE FOR SELECT TO authenticated
USING ((private.has_org_role(organization_id, ARRAY['admin'::public.portal_role, 'director'::public.portal_role, 'ops_controller'::public.portal_role, 'staff'::public.portal_role]) OR (EXISTS ( SELECT 1
   FROM public.shipments shipment
  WHERE ((shipment.verified_source_document_id = source_documents.id) AND private.is_assigned_driver(shipment.id)))) OR (EXISTS ( SELECT 1
   FROM public.operational_tasks task
  WHERE ((task.completion_evidence_document_id = source_documents.id) AND private.is_assigned_driver(task.shipment_id))))));

  CREATE POLICY shipment_objects_staff_read ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated
USING (((bucket_id = 'shipment-documents'::text) AND (EXISTS ( SELECT 1
   FROM public.source_documents document
  WHERE ((document.storage_bucket = objects.bucket_id) AND (document.storage_path = objects.name) AND (document.status = 'verified'::public.document_status) AND (document.scan_status = 'clean'::public.document_scan_status) AND private.has_org_role(document.organization_id, ARRAY['admin'::public.portal_role, 'director'::public.portal_role, 'ops_controller'::public.portal_role, 'staff'::public.portal_role]) AND ((EXISTS ( SELECT 1
           FROM public.shipments shipment
          WHERE ((shipment.organization_id = document.organization_id) AND (shipment.verified_source_document_id = document.id)))) OR (EXISTS ( SELECT 1
           FROM public.work_orders work_order
          WHERE ((work_order.organization_id = document.organization_id) AND (work_order.source_document_id = document.id)))) OR (EXISTS ( SELECT 1
           FROM public.milestones milestone
          WHERE ((milestone.organization_id = document.organization_id) AND (milestone.source_document_id = document.id)))) OR (EXISTS ( SELECT 1
           FROM public.deadline_clocks deadline
          WHERE ((deadline.organization_id = document.organization_id) AND (deadline.source_document_id = document.id)))) OR (EXISTS ( SELECT 1
           FROM public.operational_tasks task
          WHERE ((task.organization_id = document.organization_id) AND (task.completion_evidence_document_id = document.id))))))))));

END;
$wp2$;

-- Invoker rights (including RLS) for the latest known action on each member.
CREATE OR REPLACE FUNCTION public.read_staff_last_actions(p_organization uuid)
RETURNS TABLE(entity_id uuid, event_type text, occurred_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT DISTINCT ON (a.entity_id) a.entity_id, a.event_type, a.occurred_at
  FROM public.audit_events a
  WHERE a.organization_id = p_organization AND a.entity_type = 'organization_membership'
    AND a.event_type IN ('staff_access_granted','staff_role_changed','staff_access_revoked','staff_invitation_accepted')
    AND a.entity_id IS NOT NULL
  ORDER BY a.entity_id, a.occurred_at DESC, a.id DESC
$$;
REVOKE ALL ON FUNCTION public.read_staff_last_actions(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.read_staff_last_actions(uuid) TO authenticated;
COMMIT;
