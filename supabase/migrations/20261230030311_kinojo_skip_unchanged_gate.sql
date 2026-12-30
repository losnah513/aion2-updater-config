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
    -- The provider row (including next_request_at) is always written. Only
    -- skip the secondary upsert when the visible, non-paused gate is current.
    -- A missing or stale summary must still be repaired on the next event.
    if tg_op = 'UPDATE' and new.provider = 'plaync' and new.paused_until is null then
      if row(old.provider, old.paused_until, old.last_http_status,
             old.last_retry_after_seconds, old.consecutive_429, old.last_source)
         is not distinct from
         row(new.provider, new.paused_until, new.last_http_status,
             new.last_retry_after_seconds, new.consecutive_429, new.last_source)
         and exists (
           select 1 from public.updater_session_progress_current p
           where p.session_id = v_session_id
             and p.plaync_rate_gate = jsonb_build_object(
               'rateLimited', false, 'waitMs', 0, 'pausedUntil', new.paused_until,
               'lastHttpStatus', new.last_http_status,
               'retryAfterSeconds', new.last_retry_after_seconds,
               'consecutive429', new.consecutive_429, 'source', new.last_source
             )
         ) then
        return new;
      end if;
    end if;
    perform private.kinojo_queue_summary_refresh_core_v422(v_session_id);
  end if;
  return new;
end;
$function$;
