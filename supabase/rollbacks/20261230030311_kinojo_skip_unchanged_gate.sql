set local lock_timeout = '1s';
do $guard$
begin
  if to_regprocedure('private.kinojo_queue_summary_rate_trigger_v422()') is null then
    raise exception 'Missing rate summary trigger';
  end if;
end;
$guard$;

CREATE OR REPLACE FUNCTION private.kinojo_queue_summary_rate_trigger_v422()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_session_id text;
begin
  select l.session_id into v_session_id
  from public.updater_lock_state l
  where l.id = 'global'
    and coalesce(l.is_locked, false) is true;

  if coalesce(v_session_id, '') <> '' then
    perform private.kinojo_queue_summary_refresh_core_v422(v_session_id);
  end if;
  return new;
end;
$function$;
