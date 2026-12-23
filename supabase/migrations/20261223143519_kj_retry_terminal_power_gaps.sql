create or replace function private.kj_retry_power_gaps() returns void language plpgsql security definer set search_path='' as $$
declare prior_id text;rid uuid;
begin
 if not pg_try_advisory_xact_lock(555,612) then return;end if;
 if not exists(select from public.kinojo_server_automation_settings where automation_key='character_refresh' and enabled and not running)
 or exists(select from public.updater_lock_state where is_locked)
 or exists(select from private.kj_retry_queue where requested>now()-interval '3 minutes')
 or coalesce((public.kinojo_automation_window_v377('character_refresh')->>'manualBlocked')::boolean,true)
 or exists(select from private.kj_feed f where f.id and f.enabled and private.kj_blocked(f.data,now())) then return;end if;
 select b.session_id into prior_id from public.lookup_batches b
 join private.kj_attempt a on a.session_id=b.session_id and a.retry_of is null
 join public.updater_sessions u on u.session_id=b.session_id
 where b.source='server_automation' and b.status in ('failed','expired','completed') and b.started_at>now()-interval '12 hours'
 and u.status in ('failed','expired','completed') and coalesce(u.raw_payload->>'adminControlState','running') not in ('paused','cancelled')
 and not exists(select from private.kj_attempt n where n.retry_of=b.session_id)
 and (select count(*) from private.kj_retry_queue z where z.prior=b.session_id)<2
 and exists(select from public.lookup_session_targets q join public.character_master m on m.server_id=q.server_id and m.character_name=q.character_name
 where q.session_id=b.session_id and m.is_active and not m.lookup_excluded and private.kj_needs_sync(q)
 and (private.kinojo_character_lookup_policy(m.id)->>'eligible')::boolean
 and public.kinojo_lookup_admin_exclusion_reason(m.server_id,m.character_name) is null)
 order by b.started_at desc limit 1;
 if prior_id is null then return;end if;
 insert into private.kj_retry_queue(prior) values(prior_id) returning request_id into rid;
 perform private.kj_dispatch('cronRetry',rid);
end $$;
revoke all on function private.kj_retry_power_gaps() from public,anon,authenticated;
select cron.schedule('kj-power-retry-missing','* * * * *','select private.kj_retry_power_gaps()');
