do $$declare d text;begin
d:=pg_get_functiondef('public.kj_rescue(text)'::regprocedure);
if position('140 seconds' in d)=0 then raise exception 'changed';end if;
execute replace(d,'140 seconds','45 seconds');
end $$;
create or replace function private.kj_guard_worker() returns void language plpgsql security definer set search_path='' as $$
begin
 if exists(select from public.kinojo_server_automation_settings s join private.kj_attempt a on a.run_id=s.active_run_id
 join public.lookup_batches b on b.session_id=a.session_id join public.updater_sessions u on u.session_id=b.session_id
 where s.automation_key='character_refresh' and s.running and s.enabled and a.rescues<2 and b.finished_at is null and u.finished_at is null and b.source='server_automation'
 and coalesce(u.raw_payload->>'adminControlState','running') not in ('paused','cancelled')
 and greatest(b.last_heartbeat_at,b.worker_last_started_at,b.worker_last_finished_at,b.started_at,u.last_heartbeat_at,a.rescue_at)<now()-interval '45 seconds'
 and coalesce(b.worker_lease_until,'epoch')<now()) then perform private.kj_dispatch('cronRescue');end if;
end $$;
revoke all on function private.kj_guard_worker() from public,anon,authenticated;
select cron.schedule('kj-power-lease-recovery','20 seconds','select private.kj_guard_worker()');
