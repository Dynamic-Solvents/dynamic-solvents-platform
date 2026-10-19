-- An operational assignment names an already-authorised Driver; it grants no account role.
create function private.bind_existing_driver_account() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.assignee_type='driver' then
  if not exists(select 1 from public.organization_memberships m where m.id=new.driver_membership_id and m.organization_id=new.organization_id and m.is_active and m.role::text='driver') then
   raise exception 'Active Driver in this organisation required' using errcode='42501';
  end if;
  if new.assignee_membership_id is not null and new.assignee_membership_id<>new.driver_membership_id then
   raise exception 'Driver account must match assignment' using errcode='42501';
  end if;
  new.assignee_membership_id:=new.driver_membership_id;
 end if;
 return new;
end $$;
revoke all on function private.bind_existing_driver_account() from public,anon,authenticated;
create trigger bind_existing_driver_account before insert or update of driver_membership_id,assignee_membership_id on public.movement_access
for each row execute function private.bind_existing_driver_account();
-- Existing grants are deliberately not mass-remapped. Review historical unlinked grants first.
