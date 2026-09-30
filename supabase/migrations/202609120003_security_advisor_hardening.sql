-- Close an automatically-created SECURITY DEFINER helper to public API roles.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke execute on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end;
$$;

-- Avoid per-row auth function evaluation in the staff enquiry policy.
drop policy if exists enquiries_staff_read on public.enquiries;
create policy enquiries_staff_read on public.enquiries for select to authenticated using (
  exists (
    select 1 from public.organization_memberships membership
    where membership.user_id = (select auth.uid())
      and membership.is_active
      and membership.role::text in ('staff', 'portal_admin', 'administrator')
  )
);
