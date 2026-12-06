-- Phase B: shadow-only compatibility rehearsal. Abort/rollback this transaction on every path.
-- No ALTER on application tables, role enum, policies, grants, history, issuer or queue.
CREATE TABLE private.rehearsal_wp2_shadow_member (
  organization_id uuid NOT NULL, id uuid NOT NULL, user_id uuid NOT NULL,
  is_active boolean NOT NULL,
  role_label text CHECK (role_label IN ('admin','director','ops_controller','staff','driver')),
  PRIMARY KEY (organization_id,id), UNIQUE (organization_id,user_id)
);
CREATE TABLE private.rehearsal_wp2_shadow_provenance (
  organization_id uuid NOT NULL, membership_id uuid NOT NULL, user_id uuid NOT NULL,
  scope_class text NOT NULL CHECK (scope_class IN ('privileged','assigned_or_cover')),
  expected_role text NOT NULL CHECK (expected_role IN ('admin','director','staff')),
  PRIMARY KEY (organization_id,membership_id),
  FOREIGN KEY (organization_id,membership_id) REFERENCES private.rehearsal_wp2_shadow_member ON DELETE CASCADE,
  CHECK ((scope_class='privileged' AND expected_role IN ('admin','director'))
         OR (scope_class='assigned_or_cover' AND expected_role='staff'))
);
ALTER TABLE private.rehearsal_wp2_shadow_member ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.rehearsal_wp2_shadow_provenance ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.rehearsal_wp2_shadow_member,private.rehearsal_wp2_shadow_provenance FROM PUBLIC,anon,authenticated,service_role;

INSERT INTO private.rehearsal_wp2_shadow_member (organization_id,id,user_id,is_active,role_label)
SELECT organization_id,id,user_id,is_active,
  CASE role::text WHEN 'administrator' THEN 'admin' WHEN 'portal_admin' THEN 'admin'
    WHEN 'director' THEN 'director' WHEN 'director_manager' THEN 'director'
    WHEN 'operations_controller' THEN 'ops_controller' WHEN 'coordinator' THEN 'staff'
    WHEN 'staff' THEN 'staff' WHEN 'driver' THEN 'driver' END
FROM public.organization_memberships;
INSERT INTO private.rehearsal_wp2_shadow_provenance (organization_id,membership_id,user_id,scope_class,expected_role)
SELECT m.organization_id,m.id,m.user_id,
  CASE WHEN m.role::text='coordinator' THEN 'assigned_or_cover' ELSE 'privileged' END,s.role_label
FROM public.organization_memberships m JOIN private.rehearsal_wp2_shadow_member s USING (organization_id,id,user_id)
WHERE m.is_active AND m.role::text IN ('administrator','director','coordinator');

CREATE FUNCTION private.rehearsal_wp2_conservatively_invalidate()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  DELETE FROM private.rehearsal_wp2_shadow_provenance p
    WHERE (p.organization_id,p.membership_id)=(OLD.organization_id,OLD.id);
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.rehearsal_wp2_conservatively_invalidate() FROM PUBLIC,anon,authenticated,service_role;
-- BEFORE UPDATE also tears down provenance when the key changes; no implicit reissue.
CREATE TRIGGER rehearsal_wp2_invalidate_before_shadow_changes
BEFORE UPDATE OF organization_id,id,user_id,role_label,is_active ON private.rehearsal_wp2_shadow_member
FOR EACH ROW WHEN ((OLD.organization_id,OLD.id,OLD.user_id,OLD.role_label,OLD.is_active)
                   IS DISTINCT FROM (NEW.organization_id,NEW.id,NEW.user_id,NEW.role_label,NEW.is_active))
EXECUTE FUNCTION private.rehearsal_wp2_conservatively_invalidate();

-- Only this isolated comparison table is exposed to the synthetic test readers.
CREATE TABLE private.rehearsal_wp2_shadow_enquiry AS
SELECT id,organization_id,assigned_membership_id,subject FROM public.enquiries;
CREATE TABLE private.rehearsal_wp2_shadow_history AS
SELECT enquiry_id,organization_id,note FROM public.enquiry_history;
ALTER TABLE private.rehearsal_wp2_shadow_enquiry ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.rehearsal_wp2_shadow_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.rehearsal_wp2_shadow_enquiry,private.rehearsal_wp2_shadow_history FROM PUBLIC,anon,authenticated,service_role;
GRANT SELECT ON private.rehearsal_wp2_shadow_enquiry,private.rehearsal_wp2_shadow_history TO authenticated;

-- Only covers the current reader's own capability and currently assigned cover.
CREATE FUNCTION private.rehearsal_wp2_shadow_can_read(row_org uuid, assigned_member uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT row_org IS NOT NULL AND EXISTS (
    SELECT FROM private.rehearsal_wp2_shadow_member m
    JOIN private.rehearsal_wp2_shadow_provenance p
      ON (p.organization_id,p.membership_id,p.user_id,p.expected_role)=(m.organization_id,m.id,m.user_id,m.role_label)
    WHERE m.organization_id=row_org AND m.user_id=(SELECT auth.uid()) AND m.is_active
      AND (
        (p.scope_class='privileged' AND (SELECT auth.jwt()->>'aal')='aal2')
        OR (p.scope_class='assigned_or_cover' AND (
          m.id=assigned_member OR EXISTS (
           SELECT FROM public.enquiry_triage_config c
           WHERE c.organization_id=row_org AND c.cover_membership_id=m.id
              AND current_timestamp>=c.cover_from AND current_timestamp<c.cover_until
          )
        ))
      )
  );
$$;
REVOKE ALL ON FUNCTION private.rehearsal_wp2_shadow_can_read(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION private.rehearsal_wp2_shadow_can_read(uuid,uuid) TO authenticated;
CREATE POLICY rehearsal_wp2_shadow_enquiry_reader ON private.rehearsal_wp2_shadow_enquiry FOR SELECT TO authenticated
  USING (private.rehearsal_wp2_shadow_can_read(organization_id,assigned_membership_id));
CREATE POLICY rehearsal_wp2_shadow_history_reader ON private.rehearsal_wp2_shadow_history FOR SELECT TO authenticated
  USING (EXISTS (SELECT FROM private.rehearsal_wp2_shadow_enquiry e
    WHERE (e.organization_id,e.id)=(rehearsal_wp2_shadow_history.organization_id,rehearsal_wp2_shadow_history.enquiry_id)));
