-- Public enquiry emails have their own scheduler; other business queues stay unchanged.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create function public.provision_public_enquiry_worker(p_token text)
returns text language plpgsql security definer set search_path='' as $$
begin
  if p_token is null or length(p_token) not between 32 and 128 then raise exception 'invalid scheduling credential'; end if;
  if exists(select 1 from vault.secrets where name='ds_public_enquiry_worker') then
    raise exception 'scheduling credential already provisioned';
  end if;
  perform vault.create_secret(p_token,'ds_public_enquiry_worker','Public enquiry email scheduler only');
  return encode(sha256(convert_to(p_token,'UTF8')),'hex');
end $$;
revoke all on function public.provision_public_enquiry_worker(text) from public,anon,authenticated;
grant execute on function public.provision_public_enquiry_worker(text) to service_role;

create function private.invoke_public_enquiry_worker()
returns bigint language plpgsql security definer set search_path='' as $$
declare v_token text;
begin
 select decrypted_secret into v_token from vault.decrypted_secrets where name='ds_public_enquiry_worker';
 if v_token is null then raise exception 'public enquiry scheduler not configured'; end if;
 return net.http_post(
   url := 'https://qotohycjxlygzckpuhxv.supabase.co/functions/v1/process-public-enquiry-notifications',
   headers := jsonb_build_object('Content-Type','application/json','x-enquiry-worker-token',v_token),
   body := '{}'::jsonb,
   timeout_milliseconds := 60000
 );
end $$;
revoke all on function private.invoke_public_enquiry_worker() from public,anon,authenticated,service_role;
-- Cron activation is performed only after the credential and deployed worker are verified.
