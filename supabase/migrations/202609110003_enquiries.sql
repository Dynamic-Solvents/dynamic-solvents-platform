-- Public enquiry intake. Browser clients never receive table or function access;
-- the application server validates input and calls the service-role-only RPC.

create type public.enquiry_kind as enum ('contact', 'quote');

create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  idempotency_key uuid not null,
  payload_fingerprint text not null check (payload_fingerprint ~ '^[0-9a-f]{64}$'),
  kind public.enquiry_kind not null,
  name text not null check (length(trim(name)) between 2 and 120),
  email text not null check (length(email) between 3 and 254),
  company text check (company is null or length(company) <= 160),
  phone text check (phone is null or length(phone) <= 40),
  subject text not null check (length(subject) between 1 and 160),
  message text not null check (length(message) between 1 and 4000),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now(),
  unique (idempotency_key)
);

create table public.enquiry_rate_limit_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null check (ip_hash ~ '^[0-9a-f]{64}$'),
  attempted_at timestamptz not null default now()
);

create table public.enquiry_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null unique references public.enquiries(id) on delete restrict,
  recipient text not null check (recipient = 'info@dynamicsolvents.co.za'),
  template text not null check (template = 'new-public-enquiry'),
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed', 'dead_letter')),
  attempts integer not null default 0 check (attempts >= 0),
  available_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

alter table public.enquiries enable row level security;
alter table public.enquiry_rate_limit_attempts enable row level security;
alter table public.enquiry_notification_outbox enable row level security;

revoke all on public.enquiries from anon, authenticated;
revoke all on public.enquiry_rate_limit_attempts from anon, authenticated;
revoke all on public.enquiry_notification_outbox from anon, authenticated;

grant select on public.enquiries to authenticated;
create policy enquiries_staff_read on public.enquiries for select to authenticated using (
  exists (
    select 1 from public.organization_memberships membership
    where membership.user_id = auth.uid()
      and membership.is_active
      and membership.role::text in ('staff', 'portal_admin', 'administrator')
  )
);

create or replace function public.submit_public_enquiry(
  p_enquiry jsonb,
  p_ip_hash text,
  p_payload_fingerprint text,
  p_notification jsonb
) returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_id uuid;
  v_recent integer;
  v_existing_fingerprint text;
  v_outbox_status text;
begin
  if p_ip_hash !~ '^[0-9a-f]{64}$' or p_payload_fingerprint !~ '^[0-9a-f]{64}$' then
    raise exception 'invalid request';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_ip_hash));
  select count(*) into v_recent from public.enquiry_rate_limit_attempts
    where ip_hash = p_ip_hash and attempted_at >= now() - interval '1 hour';
  if v_recent >= 5 then return jsonb_build_object('rate_limited', true); end if;
  insert into public.enquiry_rate_limit_attempts (ip_hash) values (p_ip_hash);

  if p_enquiry->>'kind' not in ('contact', 'quote')
     or length(trim(coalesce(p_enquiry->>'name', ''))) not between 2 and 120
     or coalesce(p_enquiry->>'email', '') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or length(coalesce(p_enquiry->>'message', '')) not between 1 and 4000
     or coalesce(p_notification->>'to', '') <> 'info@dynamicsolvents.co.za'
     or coalesce(p_notification->>'template', '') <> 'new-public-enquiry'
  then raise exception 'invalid request'; end if;

  insert into public.enquiries (idempotency_key, payload_fingerprint, kind, name, email, company, phone, subject, message, details)
  values (
    (p_enquiry->>'idempotencyKey')::uuid,
    p_payload_fingerprint,
    (p_enquiry->>'kind')::public.enquiry_kind,
    trim(p_enquiry->>'name'), lower(trim(p_enquiry->>'email')),
    nullif(trim(p_enquiry->>'company'), ''), nullif(trim(p_enquiry->>'phone'), ''),
    left(p_enquiry->>'subject', 160), p_enquiry->>'message', coalesce(p_enquiry->'details', '{}'::jsonb)
  ) on conflict (idempotency_key) do nothing
  returning id into v_id;

  if v_id is null then
    select id, payload_fingerprint into v_id, v_existing_fingerprint
      from public.enquiries where idempotency_key = (p_enquiry->>'idempotencyKey')::uuid;
    if v_id is null then raise exception 'invalid request'; end if;
    if v_existing_fingerprint <> p_payload_fingerprint then
      return jsonb_build_object('rate_limited', false, 'idempotency_conflict', true);
    end if;
  end if;

  insert into public.enquiry_notification_outbox (enquiry_id, recipient, template)
  values (v_id, p_notification->>'to', p_notification->>'template')
  on conflict (enquiry_id) do nothing;
  select status into v_outbox_status from public.enquiry_notification_outbox where enquiry_id = v_id;
  return jsonb_build_object(
    'rate_limited', false,
    'accepted', true,
    'enquiry_id', v_id,
    'status', case when v_outbox_status in ('pending', 'processing') then 'queued' else v_outbox_status end
  );
end;
$$;

revoke all on function public.submit_public_enquiry(jsonb, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.submit_public_enquiry(jsonb, text, text, jsonb) to service_role;

comment on table public.enquiry_notification_outbox is
  'Durable email work queue. A trusted server worker delivers through the configured SMTP/provider account.';
