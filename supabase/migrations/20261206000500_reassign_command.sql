-- WP-7. Scope and stored escalation clocks are inherited, not recalculated
-- or mutated by the Director view.
BEGIN;
CREATE FUNCTION private.wp7_director_read(p_org uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT coalesce((SELECT auth.jwt())->>'aal','')='aal2' AND EXISTS(
    SELECT FROM public.organization_memberships m WHERE m.organization_id=p_org
      AND m.user_id=(SELECT auth.uid()) AND m.is_active AND m.role IN('admin','director')
  );
$$;
REVOKE ALL ON FUNCTION private.wp7_director_read(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.wp7_director_read(uuid) TO authenticated;

CREATE VIEW public.wp7_director_queue WITH(security_invoker=true,security_barrier=true) AS
SELECT e.organization_id,e.id,'enquiry'::text AS kind,e.subject AS title,e.created_at,
  raw.owner_membership_id AS owner_id,raw.backup_membership_id AS backup_id,e.owner,e.backup,
  e.escalation_level AS level,e.first_reply_due_at AS owner_due_at,e.backup_due_at,e.director_due_at,
  (e.owner_id IS NULL OR e.backup_id IS NULL) AS owner_missing,
  CASE e.escalation_level WHEN -1 THEN e.first_reply_due_at WHEN 0 THEN e.backup_due_at WHEN 1 THEN e.director_due_at END AS next_due_at
FROM public.wp6_enquiry_board e JOIN public.enquiries raw ON raw.id=e.id AND raw.organization_id=e.organization_id
WHERE e.stage<>'replied' AND private.wp7_director_read(e.organization_id)
UNION ALL
SELECT a.organization_id,a.id,'alert',a.title,a.created_at,j.primary_owner_membership_id,j.backup_owner_membership_id,p.owner,p.backup,
  a.escalation_level::integer,a.created_at,a.acknowledgement_due_at,
  CASE WHEN a.escalation_level=1 THEN coalesce(a.next_escalation_at,a.acknowledgement_due_at) END,
  (p.owner_id IS NULL OR p.backup_id IS NULL),
  CASE WHEN a.escalation_level<2 THEN coalesce(a.next_escalation_at,a.acknowledgement_due_at) END
FROM public.alerts a JOIN public.operations_jobs j ON j.id=a.job_id AND j.organization_id=a.organization_id
JOIN public.wp4_staff_jobs p ON p.id=j.id AND p.organization_id=j.organization_id
WHERE a.status='open' AND a.acknowledged_at IS NULL AND a.severity='critical' AND j.status NOT IN('closed','cancelled')
  AND private.wp7_director_read(a.organization_id);
REVOKE ALL ON public.wp7_director_queue FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.wp7_director_queue TO authenticated;

CREATE FUNCTION public.reassign_owner(p_organization uuid,p_item uuid,p_kind text,
  p_expected_owner uuid,p_expected_backup uuid,p_new_owner uuid,p_new_backup uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE actor public.organization_memberships; e public.enquiries; j public.operations_jobs;
  selected_job uuid; old_o uuid; old_b uuid; new_o uuid; new_b uuid;
BEGIN
  SELECT * INTO actor FROM public.organization_memberships
    WHERE organization_id=p_organization AND user_id=(SELECT auth.uid()) AND is_active AND role='director' FOR SHARE;
  IF NOT FOUND OR coalesce((SELECT auth.jwt())->>'aal','')<>'aal2'
    THEN RAISE EXCEPTION 'Director with MFA required' USING ERRCODE='42501'; END IF;
  IF p_kind='enquiry' THEN
    SELECT * INTO e FROM public.enquiries WHERE id=p_item AND organization_id=actor.organization_id AND stage<>'replied' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Open work unavailable' USING ERRCODE='P0002'; END IF;
    old_o:=e.owner_membership_id; old_b:=e.backup_membership_id;
  ELSIF p_kind='alert' THEN
    SELECT job_id INTO selected_job FROM public.alerts
      WHERE id=p_item AND organization_id=actor.organization_id AND status='open' AND acknowledged_at IS NULL AND severity='critical';
    IF NOT FOUND THEN RAISE EXCEPTION 'Open work unavailable' USING ERRCODE='P0002'; END IF;
    SELECT * INTO j FROM public.operations_jobs WHERE id=selected_job AND organization_id=actor.organization_id
      AND status NOT IN('closed','cancelled') FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Open work unavailable' USING ERRCODE='P0002'; END IF;
    PERFORM 1 FROM public.alerts WHERE id=p_item AND organization_id=actor.organization_id AND job_id=j.id
      AND status='open' AND acknowledged_at IS NULL AND severity='critical' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Open work unavailable' USING ERRCODE='P0002'; END IF;
    old_o:=j.primary_owner_membership_id; old_b:=j.backup_owner_membership_id;
  ELSE RAISE EXCEPTION 'Invalid work kind' USING ERRCODE='22023';
  END IF;
  IF old_o IS DISTINCT FROM p_expected_owner OR old_b IS DISTINCT FROM p_expected_backup
    THEN RAISE EXCEPTION 'Ownership changed; reload before reassigning' USING ERRCODE='40001'; END IF;
  new_o:=coalesce(p_new_owner,old_o);
  new_b:=coalesce(p_new_backup,old_b);
  IF new_o IS NULL OR new_b IS NULL OR new_o=new_b
    THEN RAISE EXCEPTION 'A different owner and backup are required' USING ERRCODE='23514'; END IF;
  PERFORM m.id FROM public.organization_memberships m WHERE m.organization_id=actor.organization_id
    AND m.id IN(new_o,new_b) AND m.is_active AND m.role IN('admin','director','ops_controller','staff')
    ORDER BY m.id FOR SHARE;
  IF (SELECT count(*) FROM public.organization_memberships m WHERE m.organization_id=actor.organization_id
    AND m.id IN(new_o,new_b) AND m.is_active AND m.role IN('admin','director','ops_controller','staff'))<>2
    THEN RAISE EXCEPTION 'Both assignees must be active staff of this operator' USING ERRCODE='23514'; END IF;
  IF new_o IS NOT DISTINCT FROM old_o AND new_b IS NOT DISTINCT FROM old_b THEN RETURN false; END IF;
  IF p_kind='enquiry' THEN
    UPDATE public.enquiries SET owner_membership_id=new_o,backup_membership_id=new_b,stage='open' WHERE id=e.id;
  ELSE
    UPDATE public.operations_jobs SET primary_owner_membership_id=new_o,backup_owner_membership_id=new_b,version=version+1
      WHERE id=j.id;
  END IF;
  INSERT INTO public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state,metadata)
  VALUES(actor.organization_id,actor.user_id,actor.id,'director.owner_reassigned',
    CASE p_kind WHEN 'enquiry' THEN 'enquiry' ELSE 'operations_job' END,coalesce(e.id,j.id),
    jsonb_build_object('owner_membership_id',old_o,'backup_membership_id',old_b),
    jsonb_build_object('owner_membership_id',new_o,'backup_membership_id',new_b),
    jsonb_build_object('source_kind',p_kind,'source_item_id',p_item));
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.reassign_owner(uuid,uuid,text,uuid,uuid,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reassign_owner(uuid,uuid,text,uuid,uuid,uuid,uuid) TO authenticated;
COMMIT;
