create or replace function private.kj_needs_sync(q public.lookup_session_targets)
returns boolean language sql stable set search_path='' as $$
 select q.target_status in ('final_failed','missing','queued','claimed','lookup_done')
 and not exists(select 1 from public.extension_character_payloads p where p.id=q.payload_id and p.session_id=q.session_id and p.master_sync_status='synced')
 and not exists(select 1 from public.lookup_session_targets n join public.extension_character_payloads p on p.id=n.payload_id and p.session_id=n.session_id
 where n.server_id=q.server_id and n.character_name=q.character_name and n.created_at>q.created_at and n.target_status='lookup_done' and p.master_sync_status='synced')
$$;
revoke all on function private.kj_needs_sync(public.lookup_session_targets) from public,anon,authenticated;
do $$
declare f regprocedure; d text;old_part text;
begin
foreach f in array array['public.kinojo_prepare_lookup_queue_from_list_v296(text,text,jsonb,jsonb)'::regprocedure,'public.kj_admin_retry(text,text)'::regprocedure] loop
 d:=pg_get_functiondef(f);
 old_part:=substring(d from $re$q\.target_status in \('final_failed','missing','queued','claimed'\) and q\.snapshot_id is null\s+and not exists\(select 1 from public.lookup_session_targets n where n.server_id=q.server_id and n.character_name=q.character_name and [^\n)]*\)$re$);
 if old_part is null then raise exception 'retry predicate changed';end if;
 execute replace(d,old_part,'private.kj_needs_sync(q)');
end loop;
end $$;
