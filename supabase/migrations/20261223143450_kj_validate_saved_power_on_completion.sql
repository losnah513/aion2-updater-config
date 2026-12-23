create or replace function private.kj_verified_power(sid text) returns integer language sql stable set search_path='' as $$
 select count(*)::int from public.lookup_session_targets t
 join public.extension_character_payloads p on p.id=t.payload_id and p.session_id=t.session_id and p.master_sync_status='synced'
 where t.session_id=sid and t.target_status='lookup_done' and exists (
 select from public.character_master m where m.server_id=t.server_id and m.character_name=t.character_name and
 ((upper(p.gear_type)='PVE' and m.latest_pve_payload_id=p.id and m.latest_pve_item_level=p.pve_item_level and m.latest_pve_combat_power=p.pve_combat_power)
 or (upper(p.gear_type)='PVP' and m.latest_pvp_payload_id=p.id and m.latest_pvp_item_level=p.pvp_item_level and m.latest_pvp_combat_power=p.pvp_combat_power)))
$$;
revoke all on function private.kj_verified_power(text) from public,anon,authenticated;
do $guard$ declare d text;anchor text:=$a$v_status:=case when v_session_status='completed' then 'completed' else 'failed' end;$a$;
begin
 d:=pg_get_functiondef('public.kinojo_automation_finish_v377(text,text,text,text,text)'::regprocedure);
 if position(anchor in d)=0 then raise exception 'finish changed';end if;
 execute replace(d,anchor,anchor||$body$
    if v_status='completed' then
      declare expected int; actual int; saved int;
      begin
        select total_count into expected from public.lookup_batches where session_id=p_session_id;
        select count(*) into actual from public.lookup_session_targets where session_id=p_session_id;
        saved:=private.kj_verified_power(p_session_id);
        if expected is distinct from actual or saved<>actual then
          v_status:='failed';
          p_message:=format('캐릭터 저장 확인 필요 · 대상 %s명 · 등록 %s명 · 저장 검증 %s명',expected,actual,saved);
          update public.lookup_batches set status='failed',message=p_message where session_id=p_session_id;
          update public.updater_sessions set status='failed',message=p_message where session_id=p_session_id;
          update public.updater_runtime_jobs set status='failed',message=p_message where session_id=p_session_id;
        end if;
      end;
    end if;
$body$);
end $guard$;
CREATE OR REPLACE FUNCTION private.kj_health()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'private'
AS $function$
with recent as (
 select session_id,started_at,status,total_count,postprocess_status from public.lookup_batches
 where source='server_automation' and started_at>now()-interval '7 days' order by started_at desc limit 24
), stats as (
 select b.session_id,b.started_at,b.status,b.total_count,b.postprocess_status,
 count(*) filter(where q.target_status='lookup_done' and p.master_sync_status='synced') done,
 count(*) filter(where q.target_status='lookup_done' and p.master_sync_status is distinct from 'synced') unsaved,count(*) filter(where q.target_status='final_failed') failed,
 string_agg(left(q.character_name,32)||' · '||left(coalesce(q.last_failure_code,q.target_status),75)||
 case when q.last_error like '%[판독:%' then left(substring(q.last_error from '\[판독:[^]]+\]'),80) else '' end,', ' order by q.lookup_order)
 filter(where q.target_status in ('missing','final_failed')) errors
 from recent b left join public.lookup_session_targets q using(session_id) left join public.extension_character_payloads p on p.id=q.payload_id and p.session_id=q.session_id group by 1,2,3,4,5
), items as (
 select b.session_id id,coalesce(a.started,b.started_at) dt,b.status,b.total_count total,b.done,b.failed,b.postprocess_status post,
 left(case when b.status in ('expired','completed','failed') and b.unsaved>0 then format('저장 미확인 %s명 · ',b.unsaved)||coalesce(b.errors,'') else b.errors end,400) errors,a.retries,a.rescues,a.slot,a.retry_of is not null manual
 from stats b full join (select * from private.kj_attempt where started>now()-interval '7 days') a on a.session_id=b.session_id
 order by dt desc limit 21
)
select jsonb_build_object('calendar',private.kj_patch_admin(),'matching',(select to_jsonb(m)-'request_id' from private.kj_matching m),
  'runs',coalesce((select jsonb_agg(to_jsonb(i) order by dt desc) from items i),'[]'::jsonb),
  'lastStatus',s.last_status,'running',s.running,'lastStart',s.last_started_at)
from public.kinojo_server_automation_settings s where automation_key='character_refresh'
$function$
;
