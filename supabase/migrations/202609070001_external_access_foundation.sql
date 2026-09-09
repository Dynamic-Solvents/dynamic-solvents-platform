-- External access foundation for invited clients and phone-only drivers.
-- This migration exposes safe read projections only. All grants, invitations,
-- driver links and projection writes remain server-only.

create type public.client_membership_role as enum ('client_admin', 'viewer');
create type public.invitation_status as enum ('pending', 'accepted', 'expired', 'revoked');
create type public.driver_assignment_status as enum ('issued', 'accepted', 'in_progress', 'completed', 'revoked', 'expired');

alter type public.document_source add value if not exists 'email_webhook';
alter table public.inbox_events drop constraint if exists inbox_events_provider_check;
alter table public.inbox_events add constraint inbox_events_provider_check
  check (provider in ('microsoft_graph', 'email_webhook', 'manual'));

create table public.client_organizations (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null references public.organizations(id) on delete restrict,
  display_name text not null check (length(trim(display_name)) between 2 and 160),
  external_reference text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (operator_organization_id, id),
  unique (operator_organization_id, external_reference)
);

create table public.client_memberships (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null,
  client_organization_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.client_membership_role not null default 'viewer',
  is_active boolean not null default true,
  accepted_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (client_organization_id, user_id),
  foreign key (operator_organization_id, client_organization_id)
    references public.client_organizations(operator_organization_id, id) on delete restrict,
  check ((is_active and revoked_at is null) or (not is_active and revoked_at is not null))
);

create table public.client_invitations (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null references public.organizations(id) on delete restrict,
  client_organization_id uuid not null,
  canonical_email text not null check (canonical_email = lower(trim(canonical_email)) and canonical_email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
  requested_role public.client_membership_role not null default 'viewer',
  status public.invitation_status not null default 'pending',
  idempotency_key text not null,
  invited_by_membership_id uuid not null,
  accepted_user_id uuid references auth.users(id) on delete restrict,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (operator_organization_id, idempotency_key),
  foreign key (operator_organization_id, invited_by_membership_id)
    references public.organization_memberships(organization_id, id) on delete restrict,
  foreign key (operator_organization_id, client_organization_id)
    references public.client_organizations(operator_organization_id, id) on delete restrict,
  check (expires_at > created_at),
  check ((status = 'accepted') = (accepted_at is not null and accepted_user_id is not null)),
  check ((status = 'revoked') = (revoked_at is not null))
);

create unique index client_invitations_one_pending_email_idx
on public.client_invitations (client_organization_id, canonical_email)
where status = 'pending';

create table public.shipment_client_access (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null,
  shipment_id uuid not null,
  client_organization_id uuid not null,
  granted_by_membership_id uuid not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (operator_organization_id, shipment_id, client_organization_id),
  unique (operator_organization_id, id),
  unique (operator_organization_id, id, client_organization_id),
  foreign key (operator_organization_id, shipment_id)
    references public.shipments(organization_id, id) on delete restrict,
  foreign key (operator_organization_id, client_organization_id)
    references public.client_organizations(operator_organization_id, id) on delete restrict,
  foreign key (operator_organization_id, granted_by_membership_id)
    references public.organization_memberships(organization_id, id) on delete restrict
);

-- Deliberately denormalised client-safe projection. Server transactions update
-- this table without exposing internal owner IDs, alerts, charges or raw labels.
create table public.client_shipment_summaries (
  shipment_client_access_id uuid primary key,
  operator_organization_id uuid not null,
  client_organization_id uuid not null,
  shipment_id uuid not null,
  public_reference text not null,
  direction public.shipment_direction not null,
  status public.shipment_status not null,
  route_summary text,
  next_milestone text,
  next_milestone_at timestamptz,
  updated_at timestamptz not null default now(),
  foreign key (operator_organization_id, shipment_client_access_id, client_organization_id)
    references public.shipment_client_access(operator_organization_id, id, client_organization_id) on delete cascade,
  foreign key (operator_organization_id, shipment_id)
    references public.shipments(organization_id, id) on delete restrict,
  foreign key (operator_organization_id, client_organization_id)
    references public.client_organizations(operator_organization_id, id) on delete restrict
);

create table public.client_document_shares (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null,
  shipment_client_access_id uuid not null,
  client_organization_id uuid not null,
  source_document_id uuid not null,
  display_name text not null,
  granted_by_membership_id uuid not null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  unique (shipment_client_access_id, source_document_id),
  foreign key (operator_organization_id, shipment_client_access_id, client_organization_id)
    references public.shipment_client_access(operator_organization_id, id, client_organization_id) on delete cascade,
  foreign key (operator_organization_id, client_organization_id)
    references public.client_organizations(operator_organization_id, id) on delete restrict,
  foreign key (operator_organization_id, source_document_id)
    references public.source_documents(organization_id, id) on delete restrict,
  foreign key (operator_organization_id, granted_by_membership_id)
    references public.organization_memberships(organization_id, id) on delete restrict
);

create table public.driver_contacts (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null references public.organizations(id) on delete restrict,
  display_name text not null check (length(trim(display_name)) between 1 and 160),
  phone_e164 text not null check (phone_e164 ~ '^\+[1-9][0-9]{7,14}$'),
  phone_verified_at timestamptz,
  whatsapp_consent_at timestamptz,
  whatsapp_consent_revoked_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (operator_organization_id, id),
  unique (operator_organization_id, phone_e164)
);

create table public.driver_assignments (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null,
  shipment_id uuid not null,
  task_id uuid not null,
  driver_contact_id uuid not null,
  status public.driver_assignment_status not null default 'issued',
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  completed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  unique (operator_organization_id, id),
  foreign key (operator_organization_id, shipment_id)
    references public.shipments(organization_id, id) on delete restrict,
  foreign key (operator_organization_id, task_id)
    references public.operational_tasks(organization_id, id) on delete restrict,
  foreign key (operator_organization_id, driver_contact_id)
    references public.driver_contacts(operator_organization_id, id) on delete restrict,
  check (expires_at > starts_at)
);

create unique index driver_assignments_one_active_task_idx
on public.driver_assignments (operator_organization_id, task_id)
where status in ('issued', 'accepted', 'in_progress');

create table public.driver_assignment_tokens (
  id uuid primary key default gen_random_uuid(),
  operator_organization_id uuid not null,
  driver_assignment_id uuid not null,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (operator_organization_id, driver_assignment_id)
    references public.driver_assignments(operator_organization_id, id) on delete cascade,
  check (expires_at > created_at)
);

create or replace function private.has_active_client_membership(requested_client_organization_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1 from public.client_memberships membership
      where membership.client_organization_id = requested_client_organization_id
        and membership.user_id = (select auth.uid())
        and membership.is_active
        and membership.revoked_at is null
    );
$$;

create trigger client_organizations_touch_updated_at
before update on public.client_organizations
for each row execute function private.touch_updated_at();

create trigger client_memberships_touch_updated_at
before update on public.client_memberships
for each row execute function private.touch_updated_at();

create trigger client_invitations_touch_updated_at
before update on public.client_invitations
for each row execute function private.touch_updated_at();

create trigger driver_contacts_touch_updated_at
before update on public.driver_contacts
for each row execute function private.touch_updated_at();

revoke all on function private.has_active_client_membership(uuid) from public;
grant execute on function private.has_active_client_membership(uuid) to authenticated;

alter table public.client_organizations enable row level security;
alter table public.client_memberships enable row level security;
alter table public.client_invitations enable row level security;
alter table public.shipment_client_access enable row level security;
alter table public.client_shipment_summaries enable row level security;
alter table public.client_document_shares enable row level security;
alter table public.driver_contacts enable row level security;
alter table public.driver_assignments enable row level security;
alter table public.driver_assignment_tokens enable row level security;

revoke all on public.client_organizations, public.client_memberships,
  public.client_invitations, public.shipment_client_access,
  public.client_shipment_summaries, public.client_document_shares,
  public.driver_contacts, public.driver_assignments,
  public.driver_assignment_tokens from anon, authenticated;

grant select on public.client_organizations, public.client_memberships,
  public.client_shipment_summaries, public.client_document_shares to authenticated;

create policy client_organizations_member_read on public.client_organizations
for select to authenticated
using (private.has_active_client_membership(id));

create policy client_memberships_self_read on public.client_memberships
for select to authenticated
using (user_id = (select auth.uid()) and is_active and revoked_at is null);

create policy client_shipment_summaries_member_read on public.client_shipment_summaries
for select to authenticated
using (
  private.has_active_client_membership(client_organization_id)
  and exists (
    select 1 from public.shipment_client_access access_grant
    where access_grant.id = shipment_client_access_id
      and access_grant.operator_organization_id = client_shipment_summaries.operator_organization_id
      and access_grant.client_organization_id = client_shipment_summaries.client_organization_id
      and access_grant.revoked_at is null
  )
);

create policy client_document_shares_member_read on public.client_document_shares
for select to authenticated
using (
  revoked_at is null
  and private.has_active_client_membership(client_organization_id)
  and exists (
    select 1 from public.shipment_client_access access_grant
    where access_grant.id = shipment_client_access_id
      and access_grant.operator_organization_id = client_document_shares.operator_organization_id
      and access_grant.client_organization_id = client_document_shares.client_organization_id
      and access_grant.revoked_at is null
  )
  and exists (
    select 1 from public.source_documents document
    where document.id = source_document_id
      and document.organization_id = operator_organization_id
      and document.status = 'verified'
      and document.scan_status = 'clean'
  )
);

comment on table public.client_invitations is
  'Server-only invitation entitlement. Store no bearer token; bind a mailbox-verified passwordless session to the canonical email.';
comment on table public.client_shipment_summaries is
  'Client-safe read model. Never include internal owners, alert recipients, charges, raw extraction labels or storage paths.';
comment on table public.driver_assignment_tokens is
  'Server-only one-time driver access. Persist only SHA-256 hashes; never log or store plaintext access links.';
