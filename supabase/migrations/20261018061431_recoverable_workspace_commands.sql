-- Atomic receipts for existing job/movement commands. Underlying RPCs remain authoritative.
do $$ declare current_check text; begin
 select pg_get_expr(conbin,conrelid) into current_check from pg_constraint where conrelid='private.submission_receipts'::regclass and conname='submission_receipts_operation_check';
 alter table private.submission_receipts drop constraint submission_receipts_operation_check;
 execute format('alter table private.submission_receipts add constraint submission_receipts_operation_check check ((%s) or operation = %L)',current_check,'workspace.command');
end $$;
create function public.submit_workspace_command(p_actor uuid,p_submission_id uuid,p_kind text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.organization_memberships; fingerprint text; replay jsonb; result jsonb;
begin
 actor:=private.phase6_staff(p_actor);
 fingerprint:=private.submission_fingerprint(jsonb_build_object('version',1,'kind',p_kind,'input',p_input));
 replay:=private.replay_submission(actor.organization_id,actor.user_id,'workspace.command',p_submission_id,fingerprint);
 if replay is not null then return replay; end if;
 if p_kind='job' then
  -- Cancellation needs the explicit impact review in the planning command.
  if p_input->>'action'='cancel' then raise exception 'Use the reviewed planning cancellation flow' using errcode='23514'; end if;
  result:=jsonb_build_object('job',public.command_operations_job(p_actor,(p_input->>'jobId')::uuid,(p_input->>'expectedVersion')::integer,p_input->>'action',p_input->>'evidenceReference'));
 elsif p_kind='movement.add' then
  result:=jsonb_build_object('movement',public.add_operations_movement(p_actor,(p_input->>'jobId')::uuid,(p_input->>'expectedVersion')::integer,p_input));
 elsif p_kind='movement' then
  if p_input->>'action'='readiness' then
   result:=jsonb_build_object('id',public.record_operations_readiness(p_actor,(p_input->>'movementId')::uuid,p_input->>'code',(p_input->>'documentId')::uuid,p_input->>'note'));
  elsif p_input->>'action' in ('stop_arrive','stop_complete') then
   result:=jsonb_build_object('stop',public.command_operations_stop(p_actor,(p_input->>'movementId')::uuid,(p_input->>'stopId')::uuid,(p_input->>'expectedMovementVersion')::integer,(p_input->>'expectedJobVersion')::integer,case when p_input->>'action'='stop_arrive' then 'arrive' else 'complete' end,(p_input->>'reportId')::uuid,p_input->>'exceptionReason'));
  else
   if p_input->>'action'='cancel' then raise exception 'Use the reviewed planning cancellation flow' using errcode='23514'; end if;
   result:=jsonb_build_object('movement',public.command_operations_movement(p_actor,(p_input->>'movementId')::uuid,(p_input->>'expectedMovementVersion')::integer,(p_input->>'expectedJobVersion')::integer,p_input->>'action'));
  end if;
 else raise exception 'Unsupported command kind' using errcode='22023'; end if;
 return private.complete_submission(actor.organization_id,actor.user_id,'workspace.command',p_submission_id,fingerprint,result);
end $$;
revoke all on function public.submit_workspace_command(uuid,uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.submit_workspace_command(uuid,uuid,text,jsonb) to service_role;
create function public.submit_workspace_execution(p_actor uuid,p_user uuid,p_submission_id uuid,p_input jsonb,p_token_hash text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor public.organization_memberships;fingerprint text;replay jsonb;result jsonb;action text:=p_input->>'action';
begin
 actor:=private.phase6_staff(p_actor);if actor.user_id is distinct from p_user then raise exception 'Actor mismatch' using errcode='42501';end if;
 fingerprint:=private.submission_fingerprint(jsonb_build_object('version',1,'execution',p_input,'tokenHash',case when action='assign' then p_token_hash else null end));
 replay:=private.replay_submission(actor.organization_id,actor.user_id,'workspace.command',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 if action='assign' then
  if p_input->>'assigneeType'<>'driver' then raise exception 'Director approved partner flow required' using errcode='23514';end if;
  result:=public.issue_movement_access(p_actor,p_user,p_input,p_token_hash);
 elsif action='absence' then perform public.set_driver_absence(p_actor,p_user,(p_input->>'driverId')::uuid,(p_input->>'startsAt')::timestamptz,(p_input->>'endsAt')::timestamptz);result:=jsonb_build_object('ok',true);
 elsif action='cancelAbsence' then perform public.cancel_driver_absence(p_actor,p_user,(p_input->>'absenceId')::uuid);result:=jsonb_build_object('ok',true);
 elsif action='revoke' then perform public.revoke_movement_access(p_actor,p_user,(p_input->>'accessId')::uuid);result:=jsonb_build_object('ok',true);
 elsif action='review' then perform public.review_driver_report(p_actor,p_user,(p_input->>'reportId')::uuid,p_input->>'decision',p_input->>'note');result:=jsonb_build_object('ok',true);
 else raise exception 'Unsupported execution command' using errcode='22023';end if;
 return private.complete_submission(actor.organization_id,actor.user_id,'workspace.command',p_submission_id,fingerprint,result);
end $$;
create function public.submit_workspace_enquiry(p_actor uuid,p_submission_id uuid,p_input jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor public.organization_memberships;fingerprint text;replay jsonb;result jsonb;
begin
 actor:=private.phase6_staff(p_actor);fingerprint:=private.submission_fingerprint(jsonb_build_object('version',1,'enquiry',p_input));
 replay:=private.replay_submission(actor.organization_id,actor.user_id,'workspace.command',p_submission_id,fingerprint);if replay is not null then return replay;end if;
 result:=public.command_enquiry(p_actor,(p_input->>'p_enquiry_id')::uuid,(p_input->>'p_expected_version')::integer,p_input->>'p_action',(p_input->>'p_assignee_id')::uuid,(p_input->>'p_followup_at')::timestamptz,p_input->>'p_note',p_input->>'p_outcome',(p_input->>'p_conversion_key')::uuid,p_input->'p_job_input');
 return private.complete_submission(actor.organization_id,actor.user_id,'workspace.command',p_submission_id,fingerprint,jsonb_build_object('enquiry',result));
end $$;
revoke all on function public.submit_workspace_execution(uuid,uuid,uuid,jsonb,text),public.submit_workspace_enquiry(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.submit_workspace_execution(uuid,uuid,uuid,jsonb,text),public.submit_workspace_enquiry(uuid,uuid,jsonb) to service_role;
