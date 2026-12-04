import { readFile } from "node:fs/promises";
import { submissionFixture } from "./submission-fixture";

export async function clientInvitationSchemaSql() {
  const foundation = await readFile(new URL("../../supabase/migrations/202609070001_external_access_foundation.sql", import.meta.url), "utf8");
  const invitations = foundation.slice(foundation.indexOf("create table public.client_invitations"), foundation.indexOf("create table public.shipment_client_access"));
  const membershipHelper = foundation.slice(foundation.indexOf("create or replace function private.has_active_client_membership"), foundation.indexOf("create trigger client_organizations_touch_updated_at"));
  const migration = await readFile(new URL("../../supabase/migrations/20261006172000_client_invitation_commands.sql", import.meta.url), "utf8");
  const lookup = await readFile(new URL("../../supabase/migrations/20261006174000_client_invitation_lookup.sql", import.meta.url), "utf8");
  return `
    create type public.client_membership_role as enum('client_admin','viewer');
    create type public.invitation_status as enum('pending','accepted','expired','revoked');
    alter table auth.users add column email text,add column email_confirmed_at timestamptz,add column encrypted_password text;
    alter table audit_events add column request_id uuid;
    alter table client_memberships alter column id set default gen_random_uuid(),
      add column role public.client_membership_role not null default 'viewer',add column accepted_at timestamptz default now(),
      add column created_at timestamptz default now(),add column updated_at timestamptz default now(),
      add unique(client_organization_id,user_id),add check((is_active and revoked_at is null) or (not is_active and revoked_at is not null));
    ${invitations}
    ${membershipHelper}
    alter table client_memberships enable row level security;
    create policy client_memberships_self_read on client_memberships for select to authenticated using(user_id=auth.uid() and is_active and revoked_at is null);
    grant usage on schema auth,private to authenticated;
    grant execute on function private.has_active_client_membership(uuid) to authenticated;
    ${migration}
    ${lookup}`;
}

export async function clientInvitationFixture() {
  const fixture = await submissionFixture();
  try {
    await fixture.db.exec(await clientInvitationSchemaSql());
    await fixture.db.query("update auth.users set email='client@example.test',email_confirmed_at=now(),encrypted_password='test-hash' where id=$1", [fixture.clientUser]);
    const invitedUser = crypto.randomUUID(), confirmedUser = crypto.randomUUID();
    await fixture.db.query("insert into auth.users(id,email,email_confirmed_at,encrypted_password) values($1,'new@example.test',null,null),($2,'confirmed@example.test',now(),'test-hash')", [invitedUser, confirmedUser]);
    return { ...fixture, invitedUser, confirmedUser };
  } catch (error) { await fixture.db.close(); throw error; }
}
