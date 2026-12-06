-- Disposable PGlite phase A rehearsal only. The caller opens and rolls back this transaction.
-- Run only after this exact archived catalogue passes rehearsed fingerprint checks.
-- Do not apply to an installed database or move into supabase/migrations.
LOCK TABLE public.enquiries, public.enquiry_history, public.organization_memberships,
  public.enquiry_triage_config, public.staff_invitations, public.staff_invitation_delivery,
  public.invitation_generation IN SHARE ROW EXCLUSIVE MODE;

-- Add a restrictive predicate. Old policies are unchanged and must still allow the row.
-- Role labels are read as text instead of resolving constants against the old enum.
CREATE POLICY rehearsal_wp2_enquiry_guard ON public.enquiries AS RESTRICTIVE FOR SELECT TO authenticated
USING (
  organization_id IS NOT NULL AND EXISTS (
    SELECT FROM public.organization_memberships AS m
    WHERE m.organization_id=enquiries.organization_id AND m.user_id=(SELECT auth.uid()) AND m.is_active
      AND (
        (m.role::text IN ('administrator','director') AND (SELECT auth.jwt()->>'aal')='aal2')
        OR (m.role::text='coordinator' AND (
             m.id=enquiries.assigned_membership_id
             OR private.is_current_enquiry_cover(enquiries.organization_id)
        ))
      )
  )
);
-- The existing history policy reads the enquiry under its RLS; leave it unchanged.

-- Owner-only projection; no credential, address, token, lease, receipt, or content is copied.
-- This is a fresh view, not a queue, role grant, sender, or exposed acceptance route.
CREATE VIEW private.rehearsal_wp2_pending_invitation_plan AS
SELECT i.organization_id, i.id invitation_id, d.request_id, i.invited_user_id, m.id membership_id,
       CASE i.requested_role::text
         WHEN 'administrator' THEN 'admin' WHEN 'director' THEN 'director' WHEN 'coordinator' THEN 'staff'
         WHEN 'driver' THEN 'driver'
       END D034_role,
       CASE WHEN i.requested_role::text='driver' THEN 'movement_only' ELSE 'staff_onboarding' END lane
FROM public.staff_invitations AS i
JOIN public.organization_memberships AS m
  ON (m.organization_id,m.user_id,m.role)=(i.organization_id,i.invited_user_id,i.requested_role) AND NOT m.is_active
JOIN public.staff_invitation_delivery AS d
  ON (d.organization_id,d.invited_user_id,d.canonical_email,d.requested_role)
    =(i.organization_id,i.invited_user_id,i.canonical_email,i.requested_role)
JOIN public.invitation_generation AS g
  ON (g.organization_id,g.canonical_email,g.request_id,g.requested_role)
    =(d.organization_id,d.canonical_email,d.request_id,d.requested_role)
WHERE i.status='pending' AND i.expires_at>current_timestamp
  AND i.requested_role::text IN ('administrator','director','coordinator','driver')
  AND d.delivery_status IN ('queued','failed','accepted') AND NOT d.account_confirmed AND d.expires_at>current_timestamp
  AND d.lease_token IS NULL AND d.lease_until IS NULL AND g.status='queued'
  AND g.lease_token IS NULL AND g.lease_until IS NULL;
REVOKE ALL ON private.rehearsal_wp2_pending_invitation_plan FROM PUBLIC, anon, authenticated, service_role;

DO $phase_a$
BEGIN
  -- An expired lease alone says nothing about whether an external worker sent email.
  IF EXISTS (SELECT FROM public.invitation_generation WHERE status='generating')
     OR EXISTS (SELECT FROM public.staff_invitation_delivery WHERE delivery_status='processing') THEN
    RAISE EXCEPTION 'Phase A blocked: an invitation worker has unfinished or ambiguous work' USING ERRCODE='23514';
  END IF;
  IF EXISTS (
    SELECT FROM public.staff_invitations AS i WHERE i.status='pending'
      AND (i.expires_at IS NULL OR i.expires_at>current_timestamp)
      AND (SELECT count(*) FROM private.rehearsal_wp2_pending_invitation_plan AS p
           WHERE (p.organization_id,p.invitation_id)=(i.organization_id,i.id))<>1
  ) THEN
    RAISE EXCEPTION 'Phase A blocked: each live pending invitation needs one complete reviewed binding' USING ERRCODE='23514';
  END IF;
  IF EXISTS (
    SELECT FROM public.staff_invitation_delivery AS d WHERE d.delivery_status IN ('queued','failed')
      AND d.expires_at>current_timestamp AND (
         d.lease_token IS NOT NULL OR d.lease_until IS NOT NULL OR
         (NOT d.account_confirmed AND NOT EXISTS (
           SELECT FROM private.rehearsal_wp2_pending_invitation_plan AS p
           WHERE (p.organization_id,p.request_id)=(d.organization_id,d.request_id)
         ))
      )
  ) THEN
    RAISE EXCEPTION 'Phase A blocked: a live delivery is not reconciled' USING ERRCODE='23514';
  END IF;
END
$phase_a$;
