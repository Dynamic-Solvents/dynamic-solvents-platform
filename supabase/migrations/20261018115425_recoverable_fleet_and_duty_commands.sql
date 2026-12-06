-- Same-transaction receipts protect registry and legacy duty/ack commands from lost responses.
do $$ declare current_check text;begin
 select pg_get_expr(conbin,conrelid) into current_check from pg_constraint where conrelid='private.submission_receipts'::regclass and conname='submission_receipts_operation_check';
 alter table private.submission_receipts drop constraint submission_receipts_operation_check;
 execute format('alter table private.submission_receipts add constraint submission_receipts_operation_check check ((%s) or operation=%L)',current_check,'workspace.registry');
end $$;
create function public.submit_workspace_registry(p_actor uuid,p_submission_id uuid,p_kind text,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare a public.organization_memberships;fingerprint text;replay jsonb;result_id uuid;
begin
 a:=private.phase6_staff(p_actor);
 if p_kind not in ('fleet','duty','absence','acknowledge') or p_kind is null then raise exception 'Unsupported registry command' using errcode='22023';end if;
 -- API-only Admin controls must also fence direct service-role calls and receipt replay.
 if p_kind in ('fleet','duty','absence') and a.role::text<>'administrator' then raise exception 'Administrator required' using errcode='42501';end if;
 if p_kind='acknowledge' and not exists(select 1 from public.alerts x join public.shipments s on s.id=x.shipment_id and s.organization_id=x.organization_id
  where x.id=(p_input->>'alertId')::uuid and x.organization_id=a.organization_id
   and (a.role::text in ('administrator','director') or a.id in(s.primary_owner_membership_id,s.backup_owner_membership_id))) then raise exception 'Current alert authority required' using errcode='42501';end if;
 fingerprint:=private.submission_fingerprint(jsonb_build_object('version',1,'kind',p_kind,'input',p_input));
 replay:=private.replay_submission(a.organization_id,a.user_id,'workspace.registry',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 if p_kind='fleet' then result_id:=public.register_fleet_vehicle(a.id,p_input->>'reference',p_input->>'trackerIdentifier');
 elsif p_kind='duty' then result_id:=public.schedule_phase4_duty(a.id,(p_input->>'memberId')::uuid,(p_input->>'startsAt')::timestamptz,(p_input->>'endsAt')::timestamptz);
 elsif p_kind='absence' then result_id:=public.record_phase4_absence(a.id,(p_input->>'memberId')::uuid,(p_input->>'startsAt')::timestamptz,(p_input->>'endsAt')::timestamptz);
 else perform public.acknowledge_phase4_alert(a.id,(p_input->>'alertId')::uuid);result_id:=(p_input->>'alertId')::uuid;end if;
 return private.complete_submission(a.organization_id,a.user_id,'workspace.registry',p_submission_id,fingerprint,jsonb_build_object('id',result_id));
end $$;
revoke all on function public.submit_workspace_registry(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.submit_workspace_registry(uuid,uuid,text,jsonb) to service_role;
