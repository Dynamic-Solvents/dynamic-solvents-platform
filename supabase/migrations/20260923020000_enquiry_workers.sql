-- Service-only, leased delivery for the existing public enquiry outbox.
alter table public.enquiry_notification_outbox
  add column if not exists lease_until timestamptz,
  add column if not exists lease_token uuid;

create index if not exists enquiry_notification_due_idx
  on public.enquiry_notification_outbox (available_at, created_at)
  where status in ('pending', 'failed', 'processing');

alter table public.enquiry_notification_outbox enable row level security;
revoke all on public.enquiry_notification_outbox from anon, authenticated;

create function public.claim_enquiry_notifications(p_limit integer default 20)
returns table(id uuid, enquiry_id uuid, recipient text, kind text, subject text, lease_token uuid)
language sql security definer set search_path='' as $$
  with due as (
    select o.id from public.enquiry_notification_outbox o
    where (o.status in ('pending', 'failed') and o.available_at <= now())
       or (o.status = 'processing' and o.lease_until < now())
    order by o.available_at, o.created_at
    for update skip locked limit least(greatest(coalesce(p_limit, 20), 1), 20)
  ), claimed as (
    update public.enquiry_notification_outbox o
    set status = 'processing', attempts = attempts + 1,
        lease_until = now() + interval '5 minutes', lease_token = gen_random_uuid()
    from due where o.id = due.id
    returning o.id, o.enquiry_id, o.recipient, o.lease_token
  )
  select c.id, c.enquiry_id, c.recipient, e.kind::text, e.subject, c.lease_token
  from claimed c join public.enquiries e on e.id = c.enquiry_id;
$$;

create function public.finish_enquiry_notification(p_id uuid, p_token uuid, p_sent boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  update public.enquiry_notification_outbox
  set status = case when p_sent then 'sent' when attempts >= 8 then 'dead_letter' else 'failed' end,
      available_at = case when p_sent then available_at
        else now() + make_interval(mins => least(60, (2 ^ least(attempts, 6))::integer)) end,
      sent_at = case when p_sent then now() else sent_at end,
      lease_until = null, lease_token = null,
      last_error = case when p_sent then null else 'Provider did not accept delivery.' end
  where id = p_id and lease_token = p_token and status = 'processing'
    and lease_until > now();
  if not found then raise exception 'enquiry notification lease expired'; end if;
end; $$;

revoke all on function public.claim_enquiry_notifications(integer),
  public.finish_enquiry_notification(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.claim_enquiry_notifications(integer),
  public.finish_enquiry_notification(uuid, uuid, boolean) to service_role;
