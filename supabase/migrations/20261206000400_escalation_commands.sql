-- WP-6: the five-minute Worker is the only new scheduler; no second cron job.
BEGIN;
CREATE TABLE private.wp6_enquiry_escalation_outbox(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id uuid NOT NULL REFERENCES public.enquiries(id),
  organization_id uuid NOT NULL REFERENCES public.organizations(id),
  level smallint NOT NULL CHECK(level BETWEEN 0 AND 2),
  recipient_membership_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','sent','failed','dead_letter','superseded')),
  attempts smallint NOT NULL DEFAULT 0,
  available_at timestamptz NOT NULL DEFAULT now(),
  lease_token uuid, lease_until timestamptz,
  FOREIGN KEY(organization_id,recipient_membership_id) REFERENCES public.organization_memberships(organization_id,id),
  UNIQUE(enquiry_id,level)
);
ALTER TABLE private.wp6_enquiry_escalation_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.wp6_enquiry_escalation_outbox FROM PUBLIC,anon,authenticated,service_role;
CREATE INDEX wp6_escalation_delivery_idx ON private.wp6_enquiry_escalation_outbox(available_at,id)
  WHERE status IN ('pending','failed','processing');

CREATE FUNCTION private.wp6_escalate(p_now timestamptz,p_limit integer)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE row_data record; target uuid; processed integer:=0; wanted smallint;
BEGIN
  -- Candidates with no eligible pair/roster are excluded from the bounded
  -- batch so they cannot starve work in other organisations.
  FOR row_data IN
    SELECT e.*,director.id AS director_id,CASE WHEN p_now>=e.first_reply_due_at+interval '30 min' THEN 2
      WHEN p_now>=e.first_reply_due_at+interval '15 min' THEN 1 ELSE 0 END AS wanted_level
    FROM public.enquiries e
    JOIN public.organization_memberships o ON o.id=e.owner_membership_id AND o.organization_id=e.organization_id
      AND o.is_active AND o.role IN ('admin','director','ops_controller','staff')
    JOIN public.organization_memberships b ON b.id=e.backup_membership_id AND b.organization_id=e.organization_id
      AND b.is_active AND b.role IN ('admin','director','ops_controller','staff')
    LEFT JOIN LATERAL (
      SELECT m.id FROM public.phase4_duty_roster r JOIN public.organization_memberships m
        ON m.id=r.director_membership_id AND m.organization_id=r.organization_id
      WHERE r.organization_id=e.organization_id AND r.starts_at<=p_now AND r.ends_at>p_now
        AND m.role='director' AND m.is_active
        AND NOT EXISTS(SELECT FROM public.phase4_staff_absences a WHERE a.organization_id=r.organization_id
          AND a.membership_id=m.id AND a.starts_at<=p_now AND a.ends_at>p_now AND a.revoked_at IS NULL)
      ORDER BY r.starts_at DESC,m.id LIMIT 1
    ) director ON true
    WHERE e.stage='open' AND e.first_replied_at IS NULL AND e.first_reply_due_at<=p_now
      AND (CASE WHEN p_now>=e.first_reply_due_at+interval '30 min' THEN 2
        WHEN p_now>=e.first_reply_due_at+interval '15 min' THEN 1 ELSE 0 END)>e.escalation_level
      AND (p_now<e.first_reply_due_at+interval '30 min' OR director.id IS NOT NULL)
    ORDER BY wanted_level DESC,e.first_reply_due_at,e.id
    LIMIT least(greatest(coalesce(p_limit,50),1),100) FOR UPDATE OF e SKIP LOCKED
  LOOP
    wanted:=row_data.wanted_level;
    target:=CASE wanted WHEN 0 THEN row_data.owner_membership_id
      WHEN 1 THEN row_data.backup_membership_id ELSE row_data.director_id END;
    INSERT INTO private.wp6_enquiry_escalation_outbox(enquiry_id,organization_id,level,recipient_membership_id,available_at)
      VALUES(row_data.id,row_data.organization_id,wanted,target,p_now)
      ON CONFLICT(enquiry_id,level) DO NOTHING;
    IF NOT FOUND THEN CONTINUE; END IF;
    UPDATE public.enquiries SET escalation_level=wanted WHERE id=row_data.id;
    UPDATE private.wp6_enquiry_escalation_outbox SET status='superseded',lease_token=NULL,lease_until=NULL
      WHERE enquiry_id=row_data.id AND level<wanted AND status IN ('pending','failed','dead_letter');
    INSERT INTO public.audit_events(organization_id,event_type,entity_type,entity_id,before_state,after_state,metadata)
      VALUES(row_data.organization_id,'enquiry.escalated','enquiry',row_data.id,
        jsonb_build_object('level',row_data.escalation_level),jsonb_build_object('level',wanted,'recipient_membership_id',target),
        jsonb_build_object('scheduled_at',row_data.first_reply_due_at+make_interval(mins=>wanted*15)));
    processed:=processed+1;
  END LOOP;
  RETURN processed;
END $$;
REVOKE ALL ON FUNCTION private.wp6_escalate(timestamptz,integer) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.escalate_due_enquiries(p_limit integer DEFAULT 50)
RETURNS integer LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
  SELECT private.wp6_escalate(clock_timestamp(),p_limit);
$$;

-- Refuse cutover while the old public-enquiry scheduler is active. The
-- historical job is left untouched by deployment or db-reset.
CREATE FUNCTION public.wp6_enquiry_scheduler_ready()
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE old_active boolean:=false;
BEGIN
  IF NOT EXISTS(SELECT FROM private.wp6_public_routing WHERE singleton AND cloudflare_enabled) THEN RETURN false; END IF;
  IF to_regclass('cron.job') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (SELECT FROM cron.job WHERE jobname=$1 AND active)' INTO old_active USING 'ds-public-enquiry-notifications';
  END IF;
  RETURN NOT old_active;
END $$;

CREATE FUNCTION public.claim_wp6_enquiry_escalation(p_limit integer DEFAULT 4)
RETURNS TABLE(id uuid,enquiry_id uuid,organization_id uuid,level smallint,user_id uuid,lease_token uuid)
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
  WITH exhausted AS (
    UPDATE private.wp6_enquiry_escalation_outbox SET status='dead_letter',lease_token=NULL,lease_until=NULL
    WHERE status='processing' AND attempts>=8 AND lease_until<now() RETURNING id
  ), eligible AS (
    SELECT o.id,m.user_id FROM private.wp6_enquiry_escalation_outbox o
    JOIN public.enquiries e ON e.id=o.enquiry_id AND e.organization_id=o.organization_id
    JOIN public.organization_memberships m ON m.id=o.recipient_membership_id AND m.organization_id=o.organization_id
    WHERE e.stage='open' AND e.escalation_level=o.level AND m.is_active
      AND ((o.level=0 AND e.owner_membership_id=m.id AND m.role IN ('admin','director','ops_controller','staff'))
        OR (o.level=1 AND e.backup_membership_id=m.id AND m.role IN ('admin','director','ops_controller','staff'))
        OR (o.level=2 AND m.role='director'))
      AND o.attempts<8 AND ((o.status IN ('pending','failed') AND o.available_at<=now())
        OR (o.status='processing' AND o.lease_until<now()))
    ORDER BY o.available_at,o.id LIMIT least(greatest(coalesce(p_limit,4),1),10) FOR UPDATE OF o SKIP LOCKED
  ), claimed AS (
    UPDATE private.wp6_enquiry_escalation_outbox o SET status='processing',attempts=o.attempts+1,
      lease_token=gen_random_uuid(),lease_until=now()+interval '5 min'
    FROM eligible c WHERE o.id=c.id RETURNING o.id,o.enquiry_id,o.organization_id,o.level,c.user_id,o.lease_token
  ) SELECT * FROM claimed;
$$;

CREATE FUNCTION public.finish_wp6_enquiry_escalation(p_id uuid,p_lease uuid,p_accepted boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  UPDATE private.wp6_enquiry_escalation_outbox SET status=CASE WHEN p_accepted THEN 'sent' WHEN attempts>=8 THEN 'dead_letter' ELSE 'failed' END,
    available_at=now()+make_interval(mins=>least(60,2^least(attempts,6))::integer),lease_token=NULL,lease_until=NULL
    WHERE id=p_id AND status='processing' AND lease_token=p_lease AND lease_until>now();
  RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION public.escalate_due_enquiries(integer),public.wp6_enquiry_scheduler_ready(),
  public.claim_wp6_enquiry_escalation(integer),public.finish_wp6_enquiry_escalation(uuid,uuid,boolean)
  FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.escalate_due_enquiries(integer),public.wp6_enquiry_scheduler_ready(),
  public.claim_wp6_enquiry_escalation(integer),public.finish_wp6_enquiry_escalation(uuid,uuid,boolean) TO service_role;

CREATE FUNCTION public.record_wp6_first_reply(p_enquiry uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e public.enquiries; actor public.organization_memberships;
BEGIN
  SELECT * INTO e FROM public.enquiries WHERE id=p_enquiry FOR UPDATE;
  IF NOT FOUND OR e.stage<>'open' OR NOT private.wp4_staff_scope(e.organization_id)
    OR (SELECT count(*) FROM public.organization_memberships
      WHERE organization_id=e.organization_id AND id IN(e.owner_membership_id,e.backup_membership_id)
        AND is_active AND role IN('admin','director','ops_controller','staff'))<>2
    THEN RAISE EXCEPTION 'Enquiry unavailable' USING ERRCODE='42501'; END IF;
  SELECT * INTO actor FROM public.organization_memberships
    WHERE organization_id=e.organization_id AND user_id=(SELECT auth.uid()) AND is_active
    AND (role IN ('admin','director','ops_controller') OR (role='staff' AND id IN(e.owner_membership_id,e.backup_membership_id)));
  IF NOT FOUND THEN RAISE EXCEPTION 'Enquiry unavailable' USING ERRCODE='42501'; END IF;
  UPDATE public.enquiries SET stage='replied',first_replied_at=now() WHERE id=e.id;
  UPDATE private.wp6_enquiry_escalation_outbox SET status='superseded',lease_until=NULL,lease_token=NULL
    WHERE enquiry_id=e.id AND status IN('pending','failed','dead_letter');
  INSERT INTO public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,before_state,after_state)
  VALUES(e.organization_id,actor.user_id,actor.id,'enquiry.first_reply_recorded','enquiry',e.id,
    jsonb_build_object('stage',e.stage),jsonb_build_object('stage','replied','time',now()));
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.record_wp6_first_reply(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.record_wp6_first_reply(uuid) TO authenticated;

CREATE FUNCTION private.wp6_delivery_state(p_org uuid,p_enquiry uuid,p_level smallint)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT o.status FROM private.wp6_enquiry_escalation_outbox o JOIN public.enquiries e
    ON e.id=o.enquiry_id AND e.organization_id=o.organization_id
  JOIN public.organization_memberships actor ON actor.organization_id=e.organization_id AND actor.user_id=(SELECT auth.uid())
  WHERE o.enquiry_id=p_enquiry AND o.organization_id=p_org AND o.level=p_level
    AND private.wp4_staff_scope(p_org) AND actor.is_active
    AND (actor.role IN ('admin','director','ops_controller') OR (actor.role='staff' AND actor.id IN(e.owner_membership_id,e.backup_membership_id)));
$$;
REVOKE ALL ON FUNCTION private.wp6_delivery_state(uuid,uuid,smallint) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.wp6_delivery_state(uuid,uuid,smallint) TO authenticated;
CREATE FUNCTION private.wp6_enquiry_mail(p_org uuid,p_enquiry uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE team text; customer text;
BEGIN
  IF NOT private.wp4_staff_scope(p_org) OR NOT EXISTS(
    SELECT FROM public.enquiries e JOIN public.organization_memberships a ON a.organization_id=e.organization_id
      AND a.user_id=(SELECT auth.uid()) AND a.is_active
    WHERE e.id=p_enquiry AND e.organization_id=p_org
      AND (a.role IN('admin','director','ops_controller') OR (a.role='staff' AND a.id IN(e.owner_membership_id,e.backup_membership_id)))
  ) THEN RETURN NULL; END IF;
  SELECT status INTO team FROM public.enquiry_notification_outbox WHERE enquiry_id=p_enquiry;
  IF to_regclass('public.enquiry_customer_outbox') IS NOT NULL THEN
    EXECUTE 'SELECT status FROM public.enquiry_customer_outbox WHERE enquiry_id=$1' INTO customer USING p_enquiry;
  END IF;
  RETURN jsonb_build_object('team',team,'customer',customer);
END $$;
REVOKE ALL ON FUNCTION private.wp6_enquiry_mail(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.wp6_enquiry_mail(uuid,uuid) TO authenticated;
CREATE VIEW public.wp6_enquiry_board WITH(security_invoker=true,security_barrier=true) AS
SELECT e.id,e.organization_id,e.kind::text,e.subject,e.stage,e.first_reply_due_at,e.escalation_level::integer,
  e.created_at,e.first_replied_at,
  e.first_reply_due_at+interval '15 minutes' AS backup_due_at,
  e.first_reply_due_at+interval '30 minutes' AS director_due_at,
  o.display_name AS owner,b.display_name AS backup,
  o.id AS owner_id,b.id AS backup_id,
  private.wp6_delivery_state(e.organization_id,e.id,e.escalation_level) AS delivery,
  private.wp6_enquiry_mail(e.organization_id,e.id) AS mail
FROM public.enquiries e
LEFT JOIN public.organization_memberships o ON o.id=e.owner_membership_id AND o.organization_id=e.organization_id
  AND o.is_active AND o.role IN('admin','director','ops_controller','staff')
LEFT JOIN public.organization_memberships b ON b.id=e.backup_membership_id AND b.organization_id=e.organization_id
  AND b.is_active AND b.role IN('admin','director','ops_controller','staff');
REVOKE ALL ON public.wp6_enquiry_board FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON public.wp6_enquiry_board TO authenticated;
COMMIT;
