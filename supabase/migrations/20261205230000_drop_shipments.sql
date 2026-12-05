-- AR-01, WP-3C. Production release requires a verified frozen backup.
-- Lock before checking, retain RESTRICT everywhere, and never delete data.
BEGIN;
SET LOCAL lock_timeout = '10s';
LOCK TABLE public.shipments, public.work_orders, public.equipment, public.milestones,
  public.shipment_client_access, public.client_shipment_summaries,
  private.client_document_shares, public.driver_assignments IN ACCESS EXCLUSIVE MODE;
DO $$
DECLARE rel regclass; populated boolean;
BEGIN
  FOREACH rel IN ARRAY ARRAY['public.shipments'::regclass,'public.work_orders'::regclass,
    'public.equipment'::regclass,'public.milestones'::regclass,'public.shipment_client_access'::regclass,
    'public.client_shipment_summaries'::regclass,'private.client_document_shares'::regclass,
    'public.driver_assignments'::regclass]
  LOOP
    EXECUTE format('SELECT EXISTS (SELECT FROM %s)',rel) INTO populated;
    IF populated THEN RAISE EXCEPTION 'WP-3C refused: % is not empty',rel USING ERRCODE='55000'; END IF;
  END LOOP;
  IF EXISTS(SELECT FROM public.deadline_clocks WHERE job_id IS NULL)
    OR EXISTS(SELECT FROM public.operational_tasks WHERE job_id IS NULL)
    OR EXISTS(SELECT FROM public.alerts WHERE job_id IS NULL) THEN
    RAISE EXCEPTION 'WP-3C refused: a retained deadline, task or alert has no job' USING ERRCODE='55000';
  END IF;
END $$;

DROP VIEW private.wp3a_unmapped_shipments;
DROP VIEW private.wp3a_client_grant_match;
DROP VIEW private.wp3a_shipment_job_match;
DROP FUNCTION public.mark_shipment_ready(uuid,integer,uuid,uuid,uuid);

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
       and m.id=(select j.backup_owner_membership_id from public.operations_jobs j
         where j.organization_id=a.organization_id and j.id=a.job_id)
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
      exists(select from public.operations_jobs j
       where j.organization_id=m.organization_id and j.id=a.job_id
         and m.id in (j.primary_owner_membership_id,j.backup_owner_membership_id))
    ) then raise exception 'alert owner required' using errcode='42501'; end if;
 update public.alerts set status='acknowledged',acknowledged_at=now(),acknowledged_by_membership_id=m.id where id=a.id;
 insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
 values(a.organization_id,m.user_id,m.id,'alert.acknowledged','alert',a.id,
   jsonb_build_object('status',a.status),jsonb_build_object('status','acknowledged'));
end; $function$;


-- Retain the existing staff branch of each policy exactly; do not grant a
-- client or driver access to the operational base tables.
ALTER POLICY tasks_scoped_read ON public.operational_tasks USING
  (private.has_org_role(organization_id, ARRAY['admin','director','ops_controller','staff']::public.portal_role[]));
ALTER POLICY alerts_scoped_read ON public.alerts USING
  (private.has_org_role(organization_id, ARRAY['admin','director','ops_controller','staff']::public.portal_role[]));
ALTER POLICY documents_shipment_access_read ON public.source_documents USING
  (private.has_org_role(organization_id, ARRAY['admin','director','ops_controller','staff']::public.portal_role[]));
ALTER POLICY shipment_objects_staff_read ON storage.objects USING (
  bucket_id='shipment-documents' AND EXISTS (
    SELECT FROM public.source_documents d
    WHERE d.storage_bucket=bucket_id AND d.storage_path=name
      AND d.status='verified' AND d.scan_status='clean'
      AND private.has_org_role(d.organization_id, ARRAY['admin','director','ops_controller','staff']::public.portal_role[])
      AND (EXISTS (SELECT FROM public.deadline_clocks c
                   WHERE c.organization_id=d.organization_id AND c.source_document_id=d.id)
        OR EXISTS (SELECT FROM public.operational_tasks t
                   WHERE t.organization_id=d.organization_id AND t.completion_evidence_document_id=d.id))
  )
);

DROP TRIGGER shipments_ready_prerequisites ON public.shipments;
DROP FUNCTION private.enforce_ready_prerequisites();
ALTER POLICY equipment_scoped_read ON public.equipment USING (false);
ALTER POLICY milestones_scoped_read ON public.milestones USING (false);
ALTER POLICY shipments_scoped_read ON public.shipments USING (false);
ALTER POLICY work_orders_scoped_read ON public.work_orders USING (false);
DROP FUNCTION private.can_read_shipment(uuid,uuid);
DROP FUNCTION private.is_assigned_driver(uuid);

-- Retain any API compatibility response shape, but prevent future callers
-- from attaching a new legacy identifier. Remove the retired constraints
-- explicitly so unexpected dependencies make the transaction fail.
ALTER TABLE public.operations_jobs DROP CONSTRAINT operations_jobs_organization_id_shipment_id_fkey,
  ADD CONSTRAINT operations_jobs_retired_shipment_id_null CHECK (shipment_id IS NULL);
DROP INDEX public.operations_jobs_legacy_mapping_idx;
ALTER TABLE public.alerts DROP CONSTRAINT alerts_organization_id_shipment_id_fkey,
  DROP CONSTRAINT alerts_wp3a_subject_ck, ALTER COLUMN job_id SET NOT NULL,
  ADD CONSTRAINT alerts_retired_shipment_id_null CHECK (shipment_id IS NULL);
ALTER TABLE public.deadline_clocks DROP CONSTRAINT deadline_clocks_wp3a_subject_ck,
  ALTER COLUMN job_id SET NOT NULL, DROP COLUMN shipment_id;
ALTER TABLE public.operational_tasks DROP CONSTRAINT operational_tasks_wp3a_subject_ck,
  ALTER COLUMN job_id SET NOT NULL, DROP COLUMN shipment_id;
-- The old constraints were (unmatched OR a legacy match) and (legacy
-- shipment OR evidence event). Retain the only remaining legal cases and
-- keep the index used for matching incoming, unmatched events.
ALTER TABLE public.external_events DROP COLUMN shipment_id,
  ADD CONSTRAINT external_events_retired_shipment_match CHECK (match_method='unmatched');
CREATE INDEX external_events_container_match_idx ON public.external_events
  (organization_id,container_number,terminal_code,effective_at DESC);
ALTER TABLE public.reconciliation_exceptions DROP COLUMN shipment_id,
  ADD CONSTRAINT reconciliation_exceptions_require_event CHECK (external_event_id IS NOT NULL);
CREATE INDEX tasks_job_status_idx ON public.operational_tasks(organization_id,job_id,status);

DROP TABLE private.client_document_shares;
DROP TABLE public.client_shipment_summaries;
DROP TABLE public.shipment_client_access;
DROP TABLE public.driver_assignments;
DROP TABLE public.milestones;
DROP TABLE public.equipment;
DROP TABLE public.work_orders;
DROP TABLE public.shipments;
COMMIT;
