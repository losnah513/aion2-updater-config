-- Keep the advisory lock, maintenance checks, queue cap, dispatch and permissions.
-- Filter recent eligible sessions first. OFFSET 0 prevents join reordering across
-- the indexed session lookup. The prefilter mirrors necessary kj_needs_sync conditions.
set local lock_timeout='1s';
do $guard$
declare
 f regprocedure:='private.kj_retry_power_gaps()'::regprocedure;
 before_sql text:=$before$select b.session_id into prior_id from public.lookup_batches b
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
 order by b.started_at desc limit 1$before$;
 after_sql text:=$after$with candidates as materialized (select b.session_id,b.started_at from public.lookup_batches b
 join private.kj_attempt a on a.session_id=b.session_id and a.retry_of is null
 join public.updater_sessions u on u.session_id=b.session_id
 where b.source='server_automation' and b.status in ('failed','expired','completed') and b.started_at>now()-interval '12 hours'
 and u.status in ('failed','expired','completed') and coalesce(u.raw_payload->>'adminControlState','running') not in ('paused','cancelled')
 and not exists(select from private.kj_attempt n where n.retry_of=b.session_id)
 and (select count(*) from private.kj_retry_queue z where z.prior=b.session_id)<2
), missing as materialized (
 select b.session_id,b.started_at,q.server_id,q.character_name from candidates b
 cross join lateral (select t.server_id,t.character_name from public.lookup_session_targets t
 where t.session_id=b.session_id and t.target_status in ('final_failed','missing','queued','claimed','lookup_done')
 and not exists(select 1 from public.extension_character_payloads p
   where p.id=t.payload_id and p.session_id=t.session_id and p.master_sync_status='synced')
 and private.kj_needs_sync(t) offset 0) q
 )
 select b.session_id into prior_id from missing b
 where exists(select from public.character_master m
 where m.server_id=b.server_id and m.character_name=b.character_name and m.is_active and not m.lookup_excluded
 and (private.kinojo_character_lookup_policy(m.id)->>'eligible')::boolean
 and public.kinojo_lookup_admin_exclusion_reason(m.server_id,m.character_name) is null)
 order by b.started_at desc limit 1$after$;
 d text:=pg_get_functiondef(f);
begin
 if (select md5(prosrc) from pg_proc where oid=f)<>'e9186e720f6fa8b29908bad0b418601c'
    or strpos(d,before_sql)=0
    or (select md5(prosrc) from pg_proc where oid='private.kj_needs_sync(public.lookup_session_targets)'::regprocedure)<>'bc49e966278700515a3d70eb75710050' then
   raise exception 'Retry baseline changed. Review before applying.';
 end if;
 execute replace(d,before_sql,after_sql);
end;
$guard$;
