-- AR-01, phase 3A. Preserve the legacy rows and their reads during the freeze.
-- Jobs carry verified deadlines, operational tasks, and alerts. No historical
-- status is converted into a movement readiness fact or a client publication.
BEGIN;
SET LOCAL lock_timeout = '10s';
LOCK TABLE public.shipments, public.operations_jobs, public.deadline_clocks,
  public.operational_tasks, public.alerts, public.shipment_client_access IN SHARE ROW EXCLUSIVE MODE;

ALTER TABLE public.operations_jobs
  ADD COLUMN IF NOT EXISTS readiness_escalation_policy_id uuid;
ALTER TABLE public.deadline_clocks ADD COLUMN IF NOT EXISTS job_id uuid;
ALTER TABLE public.operational_tasks ADD COLUMN IF NOT EXISTS job_id uuid;
ALTER TABLE public.alerts ADD COLUMN IF NOT EXISTS job_id uuid;

DO $$
DECLARE relation text;
BEGIN
  IF NOT EXISTS (SELECT FROM pg_catalog.pg_constraint
    WHERE conrelid='public.operations_jobs'::regclass AND conname='operations_job_readiness_policy_fk') THEN
    ALTER TABLE public.operations_jobs ADD CONSTRAINT operations_job_readiness_policy_fk
      FOREIGN KEY(organization_id,readiness_escalation_policy_id) REFERENCES public.escalation_policies(organization_id,id);
  END IF;
  FOREACH relation IN ARRAY ARRAY['deadline_clocks','operational_tasks','alerts'] LOOP
    IF NOT EXISTS (SELECT FROM pg_catalog.pg_constraint
      WHERE conrelid=format('public.%I',relation)::regclass AND conname=relation||'_wp3a_job_fk') THEN
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY(organization_id,job_id)
        REFERENCES public.operations_jobs(organization_id,id)',relation,relation||'_wp3a_job_fk');
      EXECUTE format('ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (job_id IS NOT NULL OR shipment_id IS NOT NULL)',
        relation,relation||'_wp3a_subject_ck');
    END IF;
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN shipment_id DROP NOT NULL',relation);
  END LOOP;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS deadline_clocks_one_current_kind_per_job
  ON public.deadline_clocks(organization_id,job_id,kind) WHERE job_id IS NOT NULL AND superseded_by_id IS NULL;
CREATE INDEX IF NOT EXISTS operations_jobs_legacy_mapping_idx
  ON public.operations_jobs(organization_id,shipment_id) WHERE shipment_id IS NOT NULL;

-- The owner pair must match for existing alerts: migrating the reference may
-- not silently transfer escalation or acknowledgement to another person.
CREATE OR REPLACE VIEW private.wp3a_shipment_job_match WITH (security_barrier=true) AS
WITH candidates AS (
  SELECT j.organization_id,j.shipment_id,j.id AS job_id,j.primary_owner_membership_id,j.backup_owner_membership_id,
    count(*) OVER (PARTITION BY j.organization_id,j.shipment_id) AS matches
  FROM public.operations_jobs j WHERE j.shipment_id IS NOT NULL
)
SELECT c.organization_id,c.shipment_id,c.job_id
FROM candidates c JOIN public.shipments s ON s.organization_id=c.organization_id AND s.id=c.shipment_id
WHERE c.matches=1 AND c.primary_owner_membership_id=s.primary_owner_membership_id
  AND c.backup_owner_membership_id=s.backup_owner_membership_id;

-- Existing approved one-client relationships are already served by the job
-- projections. This private crosswalk records which old grants can be retired.
-- NULL, competing, inactive, or inconsistent grants do not publish anything.
CREATE OR REPLACE VIEW private.wp3a_client_grant_match WITH (security_barrier=true) AS
WITH candidates AS (
  SELECT g.*,count(*) OVER(PARTITION BY g.operator_organization_id,g.shipment_id) matches
  FROM public.shipment_client_access g WHERE g.revoked_at IS NULL
)
SELECT g.id AS legacy_grant_id,m.job_id,g.client_organization_id
FROM candidates g JOIN private.wp3a_shipment_job_match m
  ON m.organization_id=g.operator_organization_id AND m.shipment_id=g.shipment_id
JOIN public.operations_jobs j ON j.id=m.job_id AND j.organization_id=m.organization_id
  AND j.client_organization_id=g.client_organization_id AND j.status<>'draft'
JOIN public.client_organizations c ON c.id=g.client_organization_id
  AND c.operator_organization_id=g.operator_organization_id AND c.is_active
WHERE g.matches=1;

CREATE OR REPLACE VIEW private.wp3a_unmapped_shipments WITH (security_barrier=true) AS
SELECT s.id AS shipment_id,s.organization_id,'job_or_owner_match'::text AS reason
FROM public.shipments s WHERE NOT EXISTS (
  SELECT FROM private.wp3a_shipment_job_match m WHERE m.organization_id=s.organization_id AND m.shipment_id=s.id)
UNION ALL
SELECT s.id,s.organization_id,'movement_match'::text
FROM public.shipments s JOIN private.wp3a_shipment_job_match map
  ON map.organization_id=s.organization_id AND map.shipment_id=s.id
WHERE s.status='awaiting_prerequisites' AND (SELECT count(*) FROM public.operations_movements m
  WHERE m.organization_id=map.organization_id AND m.job_id=map.job_id AND m.status='planned')<>1
  AND NOT EXISTS (SELECT FROM public.audit_events a WHERE a.organization_id=s.organization_id
    AND a.entity_type='shipment' AND a.entity_id=s.id AND a.event_type='shipment.ready_for_action')
UNION ALL
SELECT g.shipment_id,g.operator_organization_id,'client_grant_match'::text
FROM public.shipment_client_access g WHERE g.revoked_at IS NULL AND NOT EXISTS (
  SELECT FROM private.wp3a_client_grant_match m WHERE m.legacy_grant_id=g.id);
REVOKE ALL ON private.wp3a_shipment_job_match,private.wp3a_client_grant_match,
  private.wp3a_unmapped_shipments FROM PUBLIC,anon,authenticated,service_role;

-- Keep IDs and timestamps. Attach only verified clean deadline evidence, never
-- turn an absent deadline or a superseded clock into a live readiness input.
UPDATE public.deadline_clocks d SET job_id=m.job_id
FROM private.wp3a_shipment_job_match m, public.source_documents e
WHERE d.organization_id=m.organization_id AND d.shipment_id=m.shipment_id AND d.job_id IS NULL
  AND d.verified_at IS NOT NULL AND d.verified_by_membership_id IS NOT NULL
  AND e.id=d.source_document_id AND e.organization_id=d.organization_id AND e.status='verified' AND e.scan_status='clean'
  AND NOT EXISTS (SELECT FROM public.deadline_clocks present WHERE present.organization_id=d.organization_id
    AND present.job_id=m.job_id AND present.kind=d.kind AND present.superseded_by_id IS NULL AND d.superseded_by_id IS NULL);
UPDATE public.operations_jobs j SET readiness_escalation_policy_id=s.escalation_policy_id
FROM private.wp3a_shipment_job_match m JOIN public.shipments s
  ON s.organization_id=m.organization_id AND s.id=m.shipment_id
WHERE j.id=m.job_id AND j.readiness_escalation_policy_id IS NULL AND s.escalation_policy_id IS NOT NULL;
-- Link approved evidence internally, not to a client or readiness fact.
INSERT INTO public.operations_job_documents(organization_id,job_id,document_id,linked_by)
SELECT m.organization_id,m.job_id,e.id,e.verified_by_membership_id
FROM private.wp3a_shipment_job_match m JOIN public.shipments s
  ON s.organization_id=m.organization_id AND s.id=m.shipment_id
JOIN public.source_documents e ON e.organization_id=m.organization_id AND e.id=s.verified_source_document_id
WHERE e.status='verified' AND e.scan_status='clean' AND e.verified_by_membership_id IS NOT NULL
ON CONFLICT DO NOTHING;
UPDATE public.operational_tasks t SET job_id=m.job_id
FROM private.wp3a_shipment_job_match m
WHERE t.organization_id=m.organization_id AND t.shipment_id=m.shipment_id AND t.job_id IS NULL;
UPDATE public.alerts a SET job_id=m.job_id FROM private.wp3a_shipment_job_match m
WHERE a.organization_id=m.organization_id AND a.shipment_id=m.shipment_id AND a.job_id IS NULL
  AND (a.task_id IS NULL OR EXISTS (SELECT FROM public.operational_tasks t
    WHERE t.organization_id=a.organization_id AND t.id=a.task_id AND t.job_id=m.job_id));

-- Freeze application writers without changing existing access to read models.
-- PostgreSQL owner remains able to restore a verified frozen backup. The
-- legacy SECURITY DEFINER readiness writer is replaced below in the same tx.
REVOKE INSERT,UPDATE,DELETE,TRUNCATE ON
  public.shipments,public.work_orders,public.equipment,public.milestones,
  public.shipment_client_access,public.client_shipment_summaries
FROM PUBLIC,anon,authenticated,service_role;

-- Runs during each db-reset without modifying the CI workflow's file map.
DO $$
DECLARE rel text; actor_role text;
BEGIN
  FOREACH rel IN ARRAY ARRAY['shipments','work_orders','equipment','milestones','shipment_client_access','client_shipment_summaries'] LOOP
    FOREACH actor_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
      IF pg_catalog.has_table_privilege(actor_role,'public.'||rel,'INSERT,UPDATE,DELETE,TRUNCATE') THEN
        RAISE EXCEPTION 'WP-3A freeze incomplete for % on %',actor_role,rel;
      END IF;
    END LOOP;
  END LOOP;
END $$;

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
     select m.id into recipient
     from public.organization_memberships m
     where m.organization_id=a.organization_id and m.is_active
       and m.id=case when a.job_id is not null then (
         select j.backup_owner_membership_id from public.operations_jobs j where j.organization_id=a.organization_id and j.id=a.job_id
       ) else (
         select s.backup_owner_membership_id from public.shipments s where s.organization_id=a.organization_id and s.id=a.shipment_id
       ) end
       and not exists(select 1 from public.phase4_staff_absences x where x.organization_id=a.organization_id
         and x.membership_id=m.id and x.revoked_at is null and x.starts_at<=now() and x.ends_at>now());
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
   insert into public.audit_events(organization_id,event_type,entity_type,entity_id,before_state,after_state)
   values(a.organization_id,'alert.escalated','alert',a.id,jsonb_build_object('level',a.escalation_level),
     jsonb_build_object('level',next_level,'recipient_membership_id',recipient));
   count_done:=count_done+1;
 end loop;
 return count_done;
end; $function$;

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
 if m.role not in ('admin','director') and not (
      (a.job_id is not null and exists(select from public.operations_jobs j
       where j.organization_id=m.organization_id and j.id=a.job_id
         and m.id in (j.primary_owner_membership_id,j.backup_owner_membership_id)))
      or (a.job_id is null and exists(select from public.shipments s
       where s.organization_id=m.organization_id and s.id=a.shipment_id
         and m.id in (s.primary_owner_membership_id,s.backup_owner_membership_id)))
    ) then raise exception 'alert owner required' using errcode='42501'; end if;
 update public.alerts set status='acknowledged',acknowledged_at=now(),acknowledged_by_membership_id=m.id where id=a.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
 values(a.organization_id,m.user_id,m.id,'alert.acknowledged','alert',a.id,
   jsonb_build_object('status',a.status),jsonb_build_object('status','acknowledged'));
end; $function$;

-- Compatibility for old callers only. Keep the old optimistic version,
-- document and deadline checks, but advance and audit the canonical movement.
CREATE OR REPLACE FUNCTION public.mark_shipment_ready(
  requested_shipment_id uuid, expected_version integer, verified_deadline_id uuid,
  actor_membership_id uuid, request_id uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
  actor public.organization_memberships%rowtype;
  legacy public.shipments%rowtype;
  job public.operations_jobs%rowtype;
  clock public.deadline_clocks%rowtype;
  movement public.operations_movements%rowtype;
  selected_movements uuid[];
  channels public.notification_channel[];
  channel public.notification_channel;
  recipient uuid;
  task_id uuid;
  alert_id uuid;
  result jsonb;
BEGIN
  IF request_id IS NULL OR expected_version IS NULL OR verified_deadline_id IS NULL THEN
    RAISE EXCEPTION 'Request, shipment version and deadline are required' USING ERRCODE='22004';
  END IF;

  SELECT * INTO actor FROM public.organization_memberships
    WHERE id=actor_membership_id AND is_active AND role IN ('admin','ops_controller');
  IF NOT FOUND THEN RAISE EXCEPTION 'Readiness sign-off not permitted' USING ERRCODE='42501'; END IF;
  SELECT * INTO legacy FROM public.shipments WHERE id=requested_shipment_id AND organization_id=actor.organization_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Shipment unavailable' USING ERRCODE='P0002'; END IF;
  IF legacy.version<>expected_version THEN RAISE EXCEPTION 'Shipment version conflict' USING ERRCODE='40001'; END IF;
  IF legacy.status<>'awaiting_prerequisites' THEN
    RAISE EXCEPTION 'Shipment must be awaiting prerequisites' USING ERRCODE='23514';
  END IF;

  SELECT j.* INTO job FROM public.operations_jobs j JOIN private.wp3a_shipment_job_match m
    ON m.organization_id=j.organization_id AND m.job_id=j.id
    WHERE m.organization_id=actor.organization_id AND m.shipment_id=legacy.id FOR UPDATE OF j;
  IF NOT FOUND THEN RAISE EXCEPTION 'Shipment needs a unique job and matching owners' USING ERRCODE='23514'; END IF;
  IF (SELECT count(*) FROM public.organization_memberships mem WHERE mem.organization_id=job.organization_id
    AND mem.is_active AND mem.id IN (job.primary_owner_membership_id,job.backup_owner_membership_id))<>2 THEN
    RAISE EXCEPTION 'Both job owners must be active' USING ERRCODE='23514';
  END IF;

  -- Canonical writes serialize on the same job. Never choose the first leg of
  -- an ambiguous route. Do not synthesize readiness from the legacy status.
  SELECT array_agg(m.id) INTO selected_movements FROM public.operations_movements m
    WHERE m.organization_id=job.organization_id AND m.job_id=job.id AND m.status='planned';
  IF coalesce(cardinality(selected_movements),0)<>1 THEN
    RAISE EXCEPTION 'Shipment needs exactly one planned movement' USING ERRCODE='23514';
  END IF;
  SELECT * INTO STRICT movement FROM public.operations_movements WHERE id=selected_movements[1] FOR UPDATE;

  IF NOT EXISTS(SELECT FROM public.source_documents e WHERE e.id=legacy.verified_source_document_id
    AND e.organization_id=job.organization_id AND e.status='verified' AND e.scan_status='clean') THEN
    RAISE EXCEPTION 'Shipment evidence must be clean and verified' USING ERRCODE='23514';
  END IF;
  SELECT d.* INTO clock FROM public.deadline_clocks d JOIN public.source_documents e
    ON e.id=d.source_document_id AND e.organization_id=d.organization_id AND e.status='verified' AND e.scan_status='clean'
    WHERE d.id=verified_deadline_id AND d.organization_id=job.organization_id AND d.job_id=job.id
      AND d.superseded_by_id IS NULL AND d.verified_at IS NOT NULL AND d.verified_by_membership_id IS NOT NULL
      AND d.expires_at>now() FOR SHARE OF d,e;
  IF NOT FOUND THEN RAISE EXCEPTION 'A current verified future job deadline is required' USING ERRCODE='23514'; END IF;

  SELECT p.channels INTO channels FROM public.escalation_policies p
    WHERE p.id=job.readiness_escalation_policy_id AND p.organization_id=job.organization_id
      AND p.is_active AND p.acknowledgement_minutes=15 FOR SHARE;
  IF channels IS NULL THEN RAISE EXCEPTION 'An active fifteen-minute escalation policy is required' USING ERRCODE='23514'; END IF;
  IF EXISTS(SELECT FROM public.audit_events a WHERE a.event_type='shipment.ready_for_action'
    AND a.request_id=mark_shipment_ready.request_id AND a.organization_id=job.organization_id) THEN
    RAISE EXCEPTION 'Readiness request already recorded' USING ERRCODE='23505';
  END IF;

  result := public.command_operations_movement(actor.id,movement.id,movement.version,job.version,'mark_ready');
  INSERT INTO public.operational_tasks(organization_id,job_id,task_type,title,priority,
    assigned_membership_id,backup_membership_id,due_at)
  VALUES(job.organization_id,job.id,'pickup','Arrange and confirm shipment pickup',1,
    job.primary_owner_membership_id,job.backup_owner_membership_id,clock.expires_at) RETURNING id INTO task_id;
  INSERT INTO public.alerts(organization_id,job_id,task_id,severity,alert_type,title,details,acknowledgement_due_at)
  VALUES(job.organization_id,job.id,task_id,'critical','shipment_ready','Shipment ready for action',
    'Pickup action requires acknowledgement within fifteen minutes',now()+interval '15 minutes') RETURNING id INTO alert_id;
  FOREACH recipient IN ARRAY ARRAY[job.primary_owner_membership_id,job.backup_owner_membership_id] LOOP
    FOREACH channel IN ARRAY channels LOOP
      INSERT INTO public.notification_outbox(organization_id,alert_id,channel,recipient_membership_id,idempotency_key,payload)
      VALUES(job.organization_id,alert_id,channel,recipient,
        request_id::text||':'||recipient::text||':'||channel::text,
        jsonb_build_object('shipment_id',legacy.id,'job_id',job.id,'task_id',task_id,'alert_id',alert_id,'deadline_at',clock.expires_at));
    END LOOP;
  END LOOP;
  INSERT INTO public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,
    entity_id,request_id,before_state,after_state,metadata)
  VALUES(job.organization_id,actor.user_id,actor.id,'shipment.ready_for_action','shipment',legacy.id,request_id,
    jsonb_build_object('shipment_id',legacy.id,'frozen_version',legacy.version,'movement_status',movement.status),
    jsonb_build_object('job_id',job.id,'movement_id',movement.id,'movement_status',result->>'status'),
    jsonb_build_object('deadline_id',clock.id,'task_id',task_id,'alert_id',alert_id));

  -- Preserve the response envelope for legacy callers. The version now belongs
  -- to the canonical movement; the old row and its version are never updated.
  RETURN jsonb_build_object('shipment_id',legacy.id,'version',result->'version',
    'task_id',task_id,'alert_id',alert_id,'request_id',request_id);
END
$fn$;

REVOKE ALL ON FUNCTION public.mark_shipment_ready(uuid,integer,uuid,uuid,uuid),
  public.acknowledge_phase4_alert(uuid,uuid),public.escalate_due_critical_alerts(integer)
FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.mark_shipment_ready(uuid,integer,uuid,uuid,uuid),
  public.acknowledge_phase4_alert(uuid,uuid),public.escalate_due_critical_alerts(integer) TO service_role;
COMMIT;
