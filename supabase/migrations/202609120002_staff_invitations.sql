-- Server-only records for administrator-managed staff invitations.
create table public.staff_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  canonical_email text not null check (
    canonical_email = lower(trim(canonical_email))
    and canonical_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
  ),
  requested_role public.portal_role not null check (requested_role in ('portal_admin', 'staff')),
  invited_user_id uuid not null references auth.users(id) on delete restrict,
  invited_by_membership_id uuid not null,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'revoked', 'expired')),
  created_at timestamptz not null default now(),
  unique (organization_id, canonical_email),
  foreign key (organization_id, invited_by_membership_id)
    references public.organization_memberships(organization_id, id) on delete restrict
);

alter table public.staff_invitations enable row level security;
revoke all on public.staff_invitations from anon, authenticated;

comment on table public.staff_invitations is
  'Server-only staff invitation record. Auth invitation tokens remain exclusively in Supabase Auth.';
