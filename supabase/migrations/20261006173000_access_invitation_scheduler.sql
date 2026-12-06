-- Dedicated invitation delivery; no operational alerts, careers or public intake queues.
create function public.provision_access_invitation_worker()
returns text language plpgsql security definer set search_path = '' as $$
declare token text;
begin
  if not exists(select 1 from vault.secrets where name = 'ds_access_invitation_worker') then
    perform vault.create_secret(gen_random_uuid()::text || gen_random_uuid()::text,
      'ds_access_invitation_worker', 'Explicit staff and client invitation delivery only');
  end if;
  select decrypted_secret into token from vault.decrypted_secrets where name = 'ds_access_invitation_worker';
  return encode(sha256(convert_to(token, 'UTF8')), 'hex');
end $$;
revoke all on function public.provision_access_invitation_worker() from public, anon, authenticated;
grant execute on function public.provision_access_invitation_worker() to service_role;

create function private.invoke_access_invitation_worker()
returns bigint language plpgsql security definer set search_path = '' as $$
declare token text;
begin
  select decrypted_secret into token from vault.decrypted_secrets where name = 'ds_access_invitation_worker';
  if token is null then raise exception 'Invitation scheduler is not configured'; end if;
  return net.http_post(
    url := 'https://qotohycjxlygzckpuhxv.supabase.co/functions/v1/process-access-invitations',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-access-worker-token', token),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
end $$;
revoke all on function private.invoke_access_invitation_worker() from public, anon, authenticated, service_role;
-- Activate separately only after the exact worker and empty historical queues are checked.
