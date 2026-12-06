-- Named triage ownership and reviewed South African business calendar.
alter table public.enquiry_triage_config
  add column calendar_reviewed_by uuid,
  add column calendar_reviewed_at timestamptz,
  add constraint enquiry_triage_reviewed_by_fk foreign key(organization_id,calendar_reviewed_by)
    references public.organization_memberships(organization_id,id);

create function public.configure_enquiry_triage(
  p_actor uuid,p_primary uuid,p_backup uuid,p_cover uuid,p_cover_from timestamptz,p_cover_until timestamptz,
  p_calendar_from date,p_calendar_until date,p_holidays jsonb,p_calendar_reviewed boolean,p_enabled boolean
) returns void language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships; person_id uuid; holiday jsonb; seen_holidays date[] := '{}'; holiday_date date;
begin
  select * into a from public.organization_memberships where id=p_actor and is_active
    and role::text in ('administrator','portal_admin','director_manager');
  if not found then raise exception 'Manager access required' using errcode='42501'; end if;
  perform 1 from public.organizations where id=a.organization_id for update;
  if p_primary is null or p_backup is null or p_primary=p_backup or
    p_calendar_from is null or p_calendar_until is null or p_calendar_until<p_calendar_from or
    p_calendar_until>p_calendar_from+400 or p_holidays is null or jsonb_typeof(p_holidays)<>'array' or
    jsonb_array_length(p_holidays)>40 or p_calendar_reviewed is distinct from true or p_enabled is null or
    (p_enabled and (p_calendar_from>(now() at time zone 'Africa/Johannesburg')::date or
      p_calendar_until<(now() at time zone 'Africa/Johannesburg')::date+30)) or
    (p_cover is null and (p_cover_from is not null or p_cover_until is not null)) or
    (p_cover is not null and (p_cover_from is null or p_cover_until<=p_cover_from)) then
    raise exception 'Incomplete triage calendar or ownership' using errcode='23514'; end if;
  foreach person_id in array array[p_primary,p_backup,p_cover] loop
    if person_id is not null and not exists(select 1 from public.organization_memberships m
      where m.id=person_id and m.organization_id=a.organization_id and m.is_active
        and m.role::text in ('administrator','portal_admin','director_manager','operations_controller','coordinator','staff')) then
      raise exception 'Active staff owner required' using errcode='23514'; end if;
  end loop;
  for holiday in select value from jsonb_array_elements(p_holidays) loop
    if jsonb_typeof(holiday)<>'object' or coalesce(holiday->>'date','') !~ '^\d{4}-\d{2}-\d{2}$' or
      length(trim(coalesce(holiday->>'label',''))) not between 2 and 120 then
      raise exception 'Invalid reviewed holiday' using errcode='23514'; end if;
    holiday_date := (holiday->>'date')::date;
    if holiday_date not between p_calendar_from and p_calendar_until or holiday_date=any(seen_holidays) then
      raise exception 'Invalid reviewed holiday' using errcode='23514'; end if;
    seen_holidays := array_append(seen_holidays,holiday_date);
  end loop;
  insert into public.enquiry_triage_config(organization_id,primary_membership_id,backup_membership_id,
    cover_membership_id,cover_from,cover_until,enabled,calendar_covered_from,calendar_covered_until,
    calendar_reviewed_by,calendar_reviewed_at)
  values(a.organization_id,p_primary,p_backup,p_cover,p_cover_from,p_cover_until,p_enabled,
    p_calendar_from,p_calendar_until,a.id,now())
  on conflict(organization_id) do update set primary_membership_id=excluded.primary_membership_id,
    backup_membership_id=excluded.backup_membership_id,cover_membership_id=excluded.cover_membership_id,
    cover_from=excluded.cover_from,cover_until=excluded.cover_until,enabled=excluded.enabled,
    calendar_covered_from=excluded.calendar_covered_from,calendar_covered_until=excluded.calendar_covered_until,
    calendar_reviewed_by=excluded.calendar_reviewed_by,calendar_reviewed_at=excluded.calendar_reviewed_at;
  update public.enquiry_reminder_outbox o set status='cancelled',lease_token=null,lease_until=null
    from public.enquiries e where o.enquiry_id=e.id and e.organization_id=a.organization_id
      and o.recipient_role in ('primary','backup') and o.status in ('pending','failed','processing')
      and (not p_enabled or o.recipient_membership_id is distinct from
        case o.recipient_role when 'primary' then p_primary else p_backup end);
  delete from public.enquiry_public_holidays where organization_id=a.organization_id;
  insert into public.enquiry_public_holidays(organization_id,holiday_date,label)
  select a.organization_id,(value->>'date')::date,trim(value->>'label') from jsonb_array_elements(p_holidays)
  on conflict on constraint enquiry_public_holidays_pkey do update set label=excluded.label;
  insert into public.audit_events(organization_id,actor_user_id,actor_membership_id,event_type,entity_type,entity_id,after_state)
  values(a.organization_id,a.user_id,a.id,'enquiry_triage.configured','organization',a.organization_id,
    jsonb_build_object('primary',p_primary,'backup',p_backup,'cover',p_cover,'enabled',p_enabled,
      'calendar_from',p_calendar_from,'calendar_until',p_calendar_until,'holiday_count',jsonb_array_length(p_holidays)));
end $$;
revoke all on function public.configure_enquiry_triage(uuid,uuid,uuid,uuid,timestamptz,timestamptz,date,date,jsonb,boolean,boolean)
  from public,anon,authenticated;
grant execute on function public.configure_enquiry_triage(uuid,uuid,uuid,uuid,timestamptz,timestamptz,date,date,jsonb,boolean,boolean)
  to service_role;

drop policy if exists enquiries_scoped_read on public.enquiries;
create policy enquiries_scoped_read on public.enquiries for select to authenticated using (
  organization_id is not null and (
    private.has_org_role(organization_id,array['administrator','portal_admin','director_manager']::public.portal_role[])
    or exists(select 1 from public.organization_memberships m where m.id=assigned_membership_id
      and m.organization_id=enquiries.organization_id and m.user_id=auth.uid() and m.is_active)
    or exists(select 1 from public.enquiry_triage_config c join public.organization_memberships m
      on m.id=c.cover_membership_id and m.organization_id=c.organization_id and m.is_active
      where c.organization_id=enquiries.organization_id and m.user_id=auth.uid()
        and now()>=c.cover_from and now()<c.cover_until)
  )
);
