-- Enquiry RLS must not read a service-only configuration table as the caller.
-- Return only whether the signed-in member is the configured, active cover.
-- Keep the existing role, assignment, organisation and cover-window rules.
create function private.is_current_enquiry_cover(requested_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and exists (
    select 1 from public.enquiry_triage_config c
    join public.organization_memberships m
      on m.id = c.cover_membership_id
      and m.organization_id = c.organization_id
      and m.is_active
    where c.organization_id = requested_organization_id
      and m.user_id = (select auth.uid())
      and now() >= c.cover_from and now() < c.cover_until
  );
$$;
revoke all on function private.is_current_enquiry_cover(uuid) from public, anon;
grant execute on function private.is_current_enquiry_cover(uuid) to authenticated;

alter policy enquiries_scoped_read on public.enquiries using (
  organization_id is not null and (
    private.has_org_role(organization_id, array['administrator','portal_admin','director_manager']::public.portal_role[])
    or exists (
      select 1 from public.organization_memberships m
      where m.id = assigned_membership_id and m.organization_id = enquiries.organization_id
        and m.user_id = auth.uid() and m.is_active
    )
    or private.is_current_enquiry_cover(organization_id)
  )
);
