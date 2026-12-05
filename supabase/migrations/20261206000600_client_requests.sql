-- WP-8 retains historical requests without inventing missing freight facts.
BEGIN;
ALTER TABLE public.client_requests
  ADD COLUMN request_type text NOT NULL DEFAULT 'legacy',
  ADD COLUMN submission_key uuid,
  ADD COLUMN source_job_id uuid,
  ADD COLUMN requested_date date,
  ADD COLUMN service_type text,
  ADD COLUMN origin text,
  ADD COLUMN destination text,
  ADD COLUMN cargo text,
  ADD COLUMN container_count smallint,
  ADD COLUMN container_size smallint,
  ADD COLUMN deadline_date date,
  ADD COLUMN deadline_time time(0),
  ADD COLUMN deadline_kind text,
  ADD COLUMN notes text,
  ADD COLUMN submission_payload jsonb,
  ADD CONSTRAINT wp8_request_source_job_fk FOREIGN KEY(operator_organization_id,source_job_id)
    REFERENCES public.operations_jobs(organization_id,id),
  ADD CONSTRAINT wp8_request_kind_ck CHECK(request_type IN ('legacy','quote','booking','change')),
  ADD CONSTRAINT wp8_request_shape_ck CHECK (
    request_type='legacy' OR (submission_key IS NOT NULL AND submission_payload IS NOT NULL AND requested_date IS NOT NULL
      AND length(coalesce(notes,''))<=2000
      AND ((request_type='change' AND source_job_id IS NOT NULL AND length(coalesce(notes,''))>=10)
        OR (request_type IN ('quote','booking') AND source_job_id IS NULL
          AND service_type IS NOT NULL AND service_type IN ('containerised','bulk','reefer','general_road')
          AND length(coalesce(origin,'')) BETWEEN 2 AND 160 AND length(coalesce(destination,'')) BETWEEN 2 AND 160
          AND length(coalesce(cargo,'')) BETWEEN 2 AND 500
          AND ((service_type IN ('containerised','reefer') AND container_count IS NOT NULL AND container_count BETWEEN 1 AND 99
            AND container_size IS NOT NULL AND container_size IN (20,40,45))
           OR (service_type IN ('bulk','general_road') AND container_count IS NULL AND container_size IS NULL))))
       AND deadline_kind IS NOT NULL AND (
         (deadline_kind='none' AND deadline_date IS NULL AND deadline_time IS NULL)
         OR (deadline_kind='date_only' AND deadline_date IS NOT NULL AND deadline_time IS NULL)
         OR (deadline_kind='time_given' AND deadline_date IS NOT NULL AND deadline_time IS NOT NULL))
       AND (deadline_date IS NULL OR deadline_date>=requested_date)
       AND (deadline_time IS NULL OR deadline_time<time '24:00'))
  );
CREATE UNIQUE INDEX wp8_client_request_receipt_idx
 ON public.client_requests(client_organization_id,submitted_by,submission_key) WHERE submission_key IS NOT NULL;

ALTER TABLE public.client_invitations ALTER COLUMN invited_by_membership_id DROP NOT NULL,
  ADD COLUMN invited_by_client_membership_id uuid REFERENCES public.client_memberships(id),
  ADD COLUMN delivery_state text NOT NULL DEFAULT 'not_tracked',
  ADD COLUMN delivery_attempts smallint NOT NULL DEFAULT 0,
  ADD COLUMN delivery_lease uuid,
  ADD COLUMN delivery_lease_until timestamptz,
  ADD CONSTRAINT wp8_inviter_ck CHECK (num_nonnulls(invited_by_membership_id,invited_by_client_membership_id)=1),
  ADD CONSTRAINT wp8_invite_delivery_ck CHECK (delivery_state IN ('not_tracked','pending','processing','sent','failed'));

CREATE FUNCTION private.wp8_client_member(p_client uuid)
RETURNS public.client_memberships LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT m FROM public.client_memberships m JOIN public.client_organizations c
    ON c.id=m.client_organization_id AND c.operator_organization_id=m.operator_organization_id
  JOIN auth.users u ON u.id=m.user_id
  WHERE m.client_organization_id=p_client AND m.user_id=(SELECT auth.uid())
    AND m.is_active AND m.revoked_at IS NULL AND c.is_active
    AND NOT EXISTS (
      SELECT FROM LATERAL (
        SELECT i.status FROM public.client_invitations i WHERE i.client_organization_id=m.client_organization_id
          AND i.canonical_email=lower(trim(u.email)) AND i.invited_by_client_membership_id IS NULL
        ORDER BY i.created_at DESC,i.id DESC LIMIT 1
      ) latest WHERE latest.status<>'accepted'
    );
$$;
REVOKE ALL ON FUNCTION private.wp8_client_member(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.wp8_client_member(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.has_active_client_membership(requested_client_organization_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT (private.wp8_client_member(requested_client_organization_id)).id IS NOT NULL;
$$;

CREATE FUNCTION public.submit_client_request(p_client uuid,p_key uuid,p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.client_memberships; old_request public.client_requests; j public.operations_jobs;
  rid uuid; rtype text; ref text; written timestamptz;
BEGIN
  m:=private.wp8_client_member(p_client);
  IF m.id IS NULL OR m.role<>'client_admin' THEN RAISE EXCEPTION 'Client administrator required' USING ERRCODE='42501'; END IF;
  IF p_key IS NULL OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR octet_length(p_payload::text)>8192
    OR p_payload - ARRAY['requestType','reference','jobId','requestedDate','service','origin','destination','cargo',
      'containerCount','containerSize','deadlineKind','deadlineDate','deadlineTime','notes'] <> '{}'::jsonb THEN
    RAISE EXCEPTION 'Invalid structured request' USING ERRCODE='22023';
  END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(hashtextextended(m.id::text,3038));
  SELECT * INTO old_request FROM public.client_requests WHERE client_organization_id=m.client_organization_id
    AND submitted_by=m.user_id AND submission_key=p_key;
  IF FOUND THEN
    IF old_request.submission_payload IS DISTINCT FROM p_payload
      THEN RAISE EXCEPTION 'Request reference already used for different details' USING ERRCODE='23505'; END IF;
    RETURN jsonb_build_object('id',old_request.id,'status',old_request.status,'reference',old_request.reference,'created_at',old_request.created_at);
  END IF;
  IF (SELECT count(*) FROM public.client_requests WHERE client_organization_id=m.client_organization_id
    AND submitted_by=m.user_id AND created_at>=now()-interval '1 hour')>=20
      THEN RAISE EXCEPTION 'Request rate limit reached' USING ERRCODE='54000'; END IF;
  rtype:=p_payload->>'requestType';
  IF rtype IS NULL OR rtype NOT IN ('quote','booking','change') THEN RAISE EXCEPTION 'Choose a request type' USING ERRCODE='22023'; END IF;
  ref:=trim(coalesce(p_payload->>'reference',''));
  IF rtype='change' THEN
    SELECT * INTO j FROM public.operations_jobs WHERE id=nullif(p_payload->>'jobId','')::uuid
      AND organization_id=m.operator_organization_id AND client_organization_id=m.client_organization_id AND status<>'draft' FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Shipment unavailable' USING ERRCODE='42501'; END IF;
    IF ref='' THEN ref:=j.job_number; END IF;
  END IF;
  INSERT INTO public.client_requests(operator_organization_id,client_organization_id,submitted_by,reference,details,
    request_type,submission_key,source_job_id,requested_date,service_type,origin,destination,cargo,container_count,container_size,
    deadline_kind,deadline_date,deadline_time,notes,submission_payload)
  VALUES(m.operator_organization_id,m.client_organization_id,m.user_id,ref,
    left(concat_ws(' · ', 'Structured request: '||rtype, 'Preferred date: '||(p_payload->>'requestedDate'),
      'Service: '||(p_payload->>'service'), 'Collection: '||(p_payload->>'origin'), 'Delivery: '||(p_payload->>'destination'),
      'Cargo: '||(p_payload->>'cargo'), 'Containers: '||(p_payload->>'containerCount')||' × '||(p_payload->>'containerSize')||' ft',
      'Deadline: '||(p_payload->>'deadlineDate')||coalesce(' at '||(p_payload->>'deadlineTime')||' SAST',' (time unknown)'),
      nullif(trim(p_payload->>'notes'),'')),2000),
    rtype,p_key,j.id,(p_payload->>'requestedDate')::date,p_payload->>'service',trim(p_payload->>'origin'),
    trim(p_payload->>'destination'),trim(p_payload->>'cargo'),(p_payload->>'containerCount')::smallint,(p_payload->>'containerSize')::smallint,
    p_payload->>'deadlineKind',(p_payload->>'deadlineDate')::date,(p_payload->>'deadlineTime')::time,
    nullif(trim(p_payload->>'notes'),''),p_payload) RETURNING id,created_at INTO rid,written;
  INSERT INTO public.audit_events(organization_id,actor_user_id,event_type,entity_type,entity_id,request_id,after_state)
  VALUES(m.operator_organization_id,m.user_id,'client.request_submitted','client_request',rid,p_key,
    jsonb_build_object('client_organization_id',m.client_organization_id,'request_type',rtype,'status','submitted'));
  -- No email is sent by this request path. The durable board is the receipt.
  RETURN jsonb_build_object('id',rid,'status','submitted','reference',ref,'created_at',written);
END $$;
REVOKE ALL ON FUNCTION public.submit_client_request(uuid,uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.submit_client_request(uuid,uuid,jsonb) TO authenticated;

CREATE FUNCTION public.reserve_client_team_invite(p_client uuid,p_email text,p_role public.client_membership_role)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE m public.client_memberships; existing public.client_invitations; invite uuid; target_email text:=lower(trim(p_email));
BEGIN
  m:=private.wp8_client_member(p_client);
  IF m.id IS NULL OR m.role<>'client_admin' THEN RAISE EXCEPTION 'Client administrator required' USING ERRCODE='42501'; END IF;
  IF target_email IS NULL OR length(target_email)>254 OR target_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR p_role IS NULL
    THEN RAISE EXCEPTION 'Invalid invitation' USING ERRCODE='22023'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(hashtextextended(p_client::text,8038));
  IF EXISTS(SELECT FROM public.client_memberships member JOIN auth.users u ON u.id=member.user_id
    WHERE member.client_organization_id=p_client AND member.is_active AND member.revoked_at IS NULL AND lower(trim(u.email))=target_email)
    THEN RAISE EXCEPTION 'Active team member already exists' USING ERRCODE='23505'; END IF;
  UPDATE public.client_invitations SET status='expired' WHERE client_organization_id=p_client AND canonical_email=target_email
    AND status='pending' AND expires_at<=now();
  SELECT * INTO existing FROM public.client_invitations WHERE client_organization_id=p_client
    AND canonical_email=target_email AND status='pending' FOR UPDATE;
  IF FOUND THEN
    IF existing.requested_role<>p_role OR existing.invited_by_client_membership_id IS NULL
      THEN RAISE EXCEPTION 'An invitation is already pending' USING ERRCODE='23505'; END IF;
    RETURN existing.id;
  END IF;
  IF (SELECT count(*) FROM public.client_invitations WHERE client_organization_id=p_client
    AND invited_by_client_membership_id IS NOT NULL AND created_at>=now()-interval '1 hour')>=10
      THEN RAISE EXCEPTION 'Invitation rate limit reached' USING ERRCODE='54000'; END IF;
  INSERT INTO public.client_invitations(operator_organization_id,client_organization_id,canonical_email,requested_role,
    status,idempotency_key,invited_by_client_membership_id,expires_at,delivery_state)
  VALUES(m.operator_organization_id,p_client,target_email,p_role,'pending',gen_random_uuid()::text,m.id,now()+interval '7 days','pending')
    RETURNING id INTO invite;
  INSERT INTO public.audit_events(organization_id,actor_user_id,event_type,entity_type,entity_id,after_state)
  VALUES(m.operator_organization_id,m.user_id,'client.team_invite_reserved','client_invitation',invite,
    jsonb_build_object('client_membership_id',m.id,'requested_role',p_role));
  RETURN invite;
END $$;

-- Only the server may claim and send, after the scoped reservation commits.
CREATE FUNCTION public.claim_client_team_invite(p_invite uuid)
RETURNS TABLE(recipient text,lease_token uuid) LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
  UPDATE public.client_invitations i SET delivery_state='processing',delivery_attempts=i.delivery_attempts+1,
    delivery_lease=gen_random_uuid(),delivery_lease_until=now()+interval '5 min'
  WHERE i.id=p_invite AND i.status='pending' AND i.expires_at>now()
    AND i.invited_by_client_membership_id IS NOT NULL AND i.delivery_attempts<6
    AND (i.delivery_state IN ('pending','failed') OR (i.delivery_state='processing' AND i.delivery_lease_until<now()))
    AND EXISTS(SELECT FROM public.client_memberships m JOIN public.client_organizations c
      ON c.id=m.client_organization_id AND c.operator_organization_id=m.operator_organization_id
      WHERE m.id=i.invited_by_client_membership_id AND m.client_organization_id=i.client_organization_id
        AND m.operator_organization_id=i.operator_organization_id AND m.role='client_admin'
        AND m.is_active AND m.revoked_at IS NULL AND c.is_active)
  RETURNING i.canonical_email,i.delivery_lease;
$$;
CREATE FUNCTION public.finish_client_team_invite(p_invite uuid,p_lease uuid,p_sent boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  UPDATE public.client_invitations SET delivery_state=CASE WHEN p_sent THEN 'sent' ELSE 'failed' END,
    delivery_lease=NULL,delivery_lease_until=NULL WHERE id=p_invite AND delivery_lease=p_lease
      AND delivery_state='processing' AND delivery_lease_until>now();
  RETURN FOUND;
END $$;

CREATE FUNCTION public.accept_client_team_invite(p_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE i public.client_invitations; u uuid:=(SELECT auth.uid()); activated uuid;
BEGIN
  SELECT q.* INTO i FROM public.client_invitations q JOIN public.client_organizations c
    ON c.id=q.client_organization_id AND c.operator_organization_id=q.operator_organization_id
    JOIN auth.users a ON a.id=u AND lower(trim(a.email))=q.canonical_email
    AND nullif(to_jsonb(a)->>'email_confirmed_at','') IS NOT NULL
    WHERE q.id=p_id AND q.status='pending' AND q.expires_at>now() AND c.is_active FOR UPDATE OF q;
  IF NOT FOUND THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501'; END IF;
  IF i.invited_by_client_membership_id IS NOT NULL AND NOT EXISTS(SELECT FROM public.client_memberships m
    WHERE m.id=i.invited_by_client_membership_id AND m.client_organization_id=i.client_organization_id
      AND m.operator_organization_id=i.operator_organization_id AND m.role='client_admin' AND m.is_active AND m.revoked_at IS NULL)
      THEN RAISE EXCEPTION 'Invitation unavailable' USING ERRCODE='42501'; END IF;
  IF i.invited_by_client_membership_id IS NOT NULL THEN
    -- Do not change an active role or revive a revoked membership by replay.
    INSERT INTO public.client_memberships(operator_organization_id,client_organization_id,user_id,role)
    VALUES(i.operator_organization_id,i.client_organization_id,u,i.requested_role)
    ON CONFLICT(client_organization_id,user_id) DO NOTHING RETURNING id INTO activated;
    IF activated IS NULL THEN RAISE EXCEPTION 'Membership already exists; contact access support' USING ERRCODE='23505'; END IF;
  ELSE
    SELECT id INTO activated FROM public.client_memberships WHERE user_id=u AND client_organization_id=i.client_organization_id
      AND operator_organization_id=i.operator_organization_id AND role=i.requested_role AND is_active AND revoked_at IS NULL;
    IF activated IS NULL THEN RAISE EXCEPTION 'Membership unavailable' USING ERRCODE='42501'; END IF;
  END IF;
  UPDATE public.client_invitations SET status='accepted',accepted_user_id=u,accepted_at=now() WHERE id=i.id;
  INSERT INTO public.audit_events(organization_id,actor_user_id,event_type,entity_type,entity_id,after_state)
  VALUES(i.operator_organization_id,u,'client.team_invite_accepted','client_invitation',i.id,
    jsonb_build_object('client_membership_id',activated,'role',i.requested_role));
  RETURN activated;
END $$;
REVOKE ALL ON FUNCTION public.reserve_client_team_invite(uuid,text,public.client_membership_role),
 public.accept_client_team_invite(uuid),public.claim_client_team_invite(uuid),public.finish_client_team_invite(uuid,uuid,boolean)
 FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reserve_client_team_invite(uuid,text,public.client_membership_role),
 public.accept_client_team_invite(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_client_team_invite(uuid),public.finish_client_team_invite(uuid,uuid,boolean) TO service_role;
COMMIT;
