-- New submissions only; the customer and staff deliveries have independent leases.
create table public.enquiry_customer_outbox (
 id uuid primary key default gen_random_uuid(),
 enquiry_id uuid not null unique references public.enquiries(id) on delete cascade,
 recipient text not null check (length(recipient)<=254 and recipient ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
 status text not null default 'pending' check(status in ('pending','processing','failed','sent','dead_letter')),
 attempts integer not null default 0,
 available_at timestamptz not null default now(),
 last_error text, created_at timestamptz not null default now(), sent_at timestamptz,
 lease_until timestamptz, lease_token uuid
);
alter table public.enquiry_customer_outbox enable row level security;
revoke all on public.enquiry_customer_outbox from public,anon,authenticated;
create index enquiry_customer_due_idx on public.enquiry_customer_outbox(available_at,created_at)
 where status in ('pending','failed','processing');
create function public.queue_customer_enquiry_confirmation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 insert into public.enquiry_customer_outbox(enquiry_id,recipient) values(new.id,new.email);
 return new;
end $$;
revoke all on function public.queue_customer_enquiry_confirmation() from public,anon,authenticated;
create trigger queue_customer_enquiry_confirmation after insert on public.enquiries
 for each row execute function public.queue_customer_enquiry_confirmation();
create function public.claim_customer_enquiry_confirmations(p_limit integer default 20)
returns table(id uuid, enquiry_id uuid, recipient text, kind text, subject text, lease_token uuid)
language sql security definer set search_path='' as $$
  with due as (
    select o.id from public.enquiry_customer_outbox o
    where (o.status in ('pending', 'failed') and o.available_at <= now())
       or (o.status = 'processing' and o.lease_until < now())
    order by o.available_at, o.created_at
    for update skip locked limit least(greatest(coalesce(p_limit, 20), 1), 20)
  ), claimed as (
    update public.enquiry_customer_outbox o
    set status = 'processing', attempts = attempts + 1,
        lease_until = now() + interval '5 minutes', lease_token = gen_random_uuid()
    from due where o.id = due.id
    returning o.id, o.enquiry_id, o.recipient, o.lease_token
  )
  select c.id, c.enquiry_id, c.recipient, e.kind::text, e.subject, c.lease_token
  from claimed c join public.enquiries e on e.id = c.enquiry_id;
$$;

create function public.finish_customer_enquiry_confirmation(p_id uuid, p_token uuid, p_sent boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  update public.enquiry_customer_outbox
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

revoke all on function public.claim_customer_enquiry_confirmations(integer),
  public.finish_customer_enquiry_confirmation(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.claim_customer_enquiry_confirmations(integer),
  public.finish_customer_enquiry_confirmation(uuid, uuid, boolean) to service_role;
