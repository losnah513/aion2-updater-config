-- KST. Private bookkeeping only; existing auth, rate gate and leases remain authoritative.
set local lock_timeout='2s';
create table private.kj_matching (
 singleton boolean primary key default true check(singleton), checked timestamptz,
 request_id bigint, url text, confirmed_day text default '20261212', confirmed_time text default '22:30',
 source_day text, revision bigint, state text not null default '대기'
);
insert into private.kj_matching(singleton) values(true);
create table private.kj_attempt (
 run_id text primary key, started timestamptz not null default now(), slot text, session_id text,
 retry_of text, retries int default 0, rescues int default 0, rescue_at timestamptz, outcome text default '시작 중'
);
create index kj_attempt_started on private.kj_attempt(started desc);
create table private.kj_retry_queue(
 request_id uuid primary key default gen_random_uuid(), prior text not null, requested timestamptz default now(), claimed text
);
revoke all on private.kj_matching,private.kj_retry_queue,private.kj_attempt from public,anon,authenticated;

create function private.kj_jikel_time(html text) returns text language plpgsql immutable set search_path=pg_catalog as $$
declare tbl text; rec text[]; targets text[]; times text[]:='{}'; groups text[]:='{}'; chosen text; hits int:=0;
begin
 if html is null or length(html)>1500000 then return null; end if;
 for tbl in select split_part(x,'</table>',1) from regexp_split_to_table(html,'<table[^>]*>') x where position('</table>' in x)>0 loop
  if tbl !~ '<th[^>]*>그룹</th>\s*<th[^>]*>아티팩트\s*(점령전|쟁탈전)' or tbl not like '%지켈%' then continue; end if;
  hits:=hits+1;
  for rec in select x from regexp_matches(tbl,'<tr[^>]*>\s*<td[^>]*>([ABC])</td>\s*<td[^>]*>(2[23]:[03]0)</td>\s*<td[^>]*>[^<]*</td>\s*<td[^>]*>([^<]+)</td>\s*</tr>','gi') x loop
    targets:=regexp_split_to_array(trim(rec[3]),'\s*,\s*');
    if cardinality(targets)<>14 or rec[1]=any(groups) or rec[2]=any(times) or rec[2] not in ('22:00','22:30','23:00') then return null;end if;
    groups:=array_append(groups,rec[1]); times:=array_append(times,rec[2]);
    if '지켈'=any(targets) then
     if chosen is not null or cardinality(array_positions(targets,'지켈'))<>1 then return null;end if;
     chosen:=rec[2];
    end if;
  end loop;
 end loop;
 if hits=1 and cardinality(groups)=3 then return chosen; end if;
 return null;
end $$;

create function private.kj_match_weekly() returns void language plpgsql security definer set search_path=pg_catalog,private as $$
declare m private.kj_matching%rowtype; s public.kinojo_server_automation_settings%rowtype;
 t timestamp:=clock_timestamp() at time zone 'Asia/Seoul'; page text; path text; d text; night text; morning text; alt text; j bigint; names text[]:=array['kinojo-character-refresh-6h-v377','kinojo-character-refresh-main2-v555']; times jsonb;
begin
 if extract(isodow from t)<>3 or extract(hour from t)<>9 then return;end if;
 select * into strict m from private.kj_matching where singleton for update;
 if extract(minute from t)=5 then
  if m.checked::date=(now()::date) then return;end if;
  update private.kj_matching set checked=now(),state='목록 조회 중',revision=(select character_schedule_revision from public.kinojo_server_automation_settings where automation_key='character_refresh'),
   request_id=net.http_get(url:='https://manlepnote.com/aion2/news',timeout_milliseconds:=12000);
  return;
 end if;
 if m.checked is null or m.checked<now()-interval '4 minutes' or m.state not in ('목록 조회 중','매칭표 조회 중') then return; end if;
 select content into page from net._http_response where id=m.request_id and status_code=200 and octet_length(content)<2000000;
 if page is null then update private.kj_matching set state='응답 오류 · 일정 유지';return;end if;
 if m.state='목록 조회 중' then
  select u into path from (select substring(x from 'href="(/aion2/news/issue/[a-z0-9-]+-[0-9]{8})"') u from (select left(split_part(z,'</a>',1),5000) x from regexp_split_to_table(page,'<a ') z where z like '%</a>%') b where x ~ '서버\s*매칭' and x ~ '(어비스|아티팩트|그룹)') a where u is not null order by right(u,8) desc limit 1;
  d:=right(path,8);
  if path is null or d<m.confirmed_day or d>to_char(t,'YYYYMMDD') then update private.kj_matching set state='유효한 새 매칭표 없음 · 일정 유지';return;end if;
  update private.kj_matching set source_day=d,url='https://manlepnote.com'||path,state='매칭표 조회 중',
    request_id=net.http_get(url:='https://manlepnote.com'||path,timeout_milliseconds:=12000);
  return;
 end if;
 night:=private.kj_jikel_time(page);
 if night is null or (m.source_day=m.confirmed_day and night<>m.confirmed_time) then update private.kj_matching set state='표 확인 필요 · 일정 유지';return;end if;
 if night=m.confirmed_time then update private.kj_matching set state='변경 없음',confirmed_day=m.source_day;return;end if;
 select * into strict s from public.kinojo_server_automation_settings where automation_key='character_refresh' for update;
 select t1 into strict alt from jsonb_array_elements_text(s.schedule_kst) t1 where not s.character_main_times ? t1;
 morning:=to_char(night::time-interval '12 hours','HH24:MI');
 if m.revision<>s.character_schedule_revision or s.running or not s.enabled or private.kinojo_storage_reclaim_active_v553()
   or alt in(morning,night) or s.character_main_times<>jsonb_build_array(to_char(m.confirmed_time::time-interval '12 hours','HH24:MI'),m.confirmed_time) then
   update private.kj_matching set state='실행 중 또는 수동 설정 · 확인 필요';return;
 end if;
 for i in 1..2 loop
  select jobid into strict j from cron.job where jobname=names[i] and active;
  perform cron.alter_job(j,schedule:=split_part(night,':',2)::int::text||' '||((split_part(night,':',1)::int+15-12*(2-i))%24)::text||' * * *');
 end loop;
 select jsonb_agg(x order by x) into times from unnest(array[alt,morning,night]) x;
 update public.kinojo_server_automation_settings set schedule_kst=times,character_main_times=jsonb_build_array(morning,night),
 character_schedule_revision=character_schedule_revision+1,updated_by='JIKEL_WEEKLY',updated_at=now() where automation_key='character_refresh';
 update private.kj_matching set state='본캐 시간 변경',confirmed_day=m.source_day,confirmed_time=night;
exception when others then update private.kj_matching set state='확인 오류 · 일정 유지';
end $$;
revoke all on function private.kj_match_weekly(),private.kj_jikel_time(text) from public,anon,authenticated;
select cron.schedule('kinojo-jikel-weekly','5,6,7 0 * * 3','select private.kj_match_weekly()');

-- Use only a fixed, existing automation command. No job SQL or credentials accepted from clients.
create function private.kj_dispatch(kind text, rid uuid default null) returns void
language plpgsql security definer set search_path=pg_catalog,private as $$
declare cmd text;
begin
 if kind not in ('cronRescue','cronRetry') then raise exception 'invalid kind';end if;
 select command into strict cmd from cron.job where jobname='kinojo-character-refresh-6h-v377' and active;
 if position('scheduled-maintenance-control' in cmd)=0 or position('''cronCharacter''' in cmd)=0 then raise exception 'automation unavailable';end if;
 execute replace(cmd,'''cronCharacter''',format('%L, ''requestId'', %L',kind,rid));
end $$;

create function public.kj_admin_retry(p_session_token text,p_prior text) returns jsonb
language plpgsql security definer set search_path=pg_catalog,private as $$
declare id uuid;
begin
 if coalesce((public.kinojo_web_admin_actor_v323(p_session_token)->>'level')::int,0)<5 then return jsonb_build_object('ok',false,'message','MASTER 권한 필요');end if;
 perform pg_advisory_xact_lock(555,612);
 if not exists(select 1 from public.kinojo_server_automation_settings where automation_key='character_refresh' and enabled and not running)
 or coalesce((public.kinojo_automation_window_v377('character_refresh')->>'manualBlocked')::boolean,true)
 or exists(select 1 from public.updater_lock_state where is_locked)
 or exists(select 1 from private.kj_retry_queue where requested>now()-interval '3 minutes')
 or not exists(select 1 from public.lookup_batches b join public.lookup_session_targets q using(session_id)
  where b.session_id=p_prior and b.source='server_automation' and b.status in ('completed','failed','expired') and b.started_at>now()-interval '7 days'
  and q.target_status in ('final_failed','missing','queued','claimed') and q.snapshot_id is null
  and not exists(select 1 from public.lookup_session_targets n where n.server_id=q.server_id and n.character_name=q.character_name and n.target_status='lookup_done' and n.created_at>q.created_at))
 then return jsonb_build_object('ok',false,'message','실행 중이거나 재조회 가능한 대상이 없습니다.');end if;
 insert into private.kj_retry_queue(prior) values(p_prior) returning request_id into id;
 perform private.kj_dispatch('cronRetry',id);
 return jsonb_build_object('ok',true,'message','미완료 대상 재조회를 요청했습니다.');
end $$;
revoke all on function public.kj_admin_retry(text,text) from public;
grant execute on function public.kj_admin_retry(text,text) to anon,authenticated,service_role;

create function public.kj_claim(p_token text,p_retry uuid default null) returns jsonb
language plpgsql security definer set search_path=pg_catalog,private as $$
declare r jsonb; old_id text; slot_id text; kst timestamp:=now() at time zone 'Asia/Seoul';
begin
 perform pg_advisory_xact_lock(555,612);
 if p_retry is not null then
  select prior into old_id from private.kj_retry_queue where request_id=p_retry and requested>now()-interval '3 minutes' and claimed is null for update;
  if not found then return '{"ok":false}'::jsonb;end if;
 else
  select to_char(kst,'YYYY-MM-DD')||' '||t into slot_id from public.kinojo_server_automation_settings s cross join lateral jsonb_array_elements_text(s.schedule_kst) t
   where automation_key='character_refresh' and kst-(kst::date+t::time) between interval '0' and interval '4 minutes';
  if slot_id is null or exists(select 1 from private.kj_attempt where slot=slot_id) then return '{"ok":true,"skipped":true,"code":"NO_DUE_SLOT"}'::jsonb;end if;
 end if;
 r:=public.kinojo_automation_cron_claim_v377(p_token,'character_refresh');
 if r->>'claimed'='true' then
  insert into private.kj_attempt(run_id,slot,retry_of) values(r->>'runId',slot_id,old_id);
  update private.kj_retry_queue set claimed=r->>'runId' where request_id=p_retry;
 end if;
 return r;
end $$;

create function public.kj_start(p_id text,p_attempt integer) returns jsonb
language plpgsql security definer set search_path=pg_catalog,private as $$
declare s public.kinojo_server_automation_settings%rowtype;r jsonb; old_id text;
begin
 select * into strict s from public.kinojo_server_automation_settings where automation_key='character_refresh' for update;
 if not s.running or s.active_run_id is distinct from p_id then return '{"ok":false,"code":"STALE_RUN"}'::jsonb;end if;
 update private.kj_attempt set retries=p_attempt where run_id=p_id returning retry_of into old_id;
 if not found then return '{"ok":false}'::jsonb;end if;
 if s.active_session_id is not null then
  select jsonb_build_object('ok',true,'sessionId',session_id,'sessionToken',session_token,'payload',raw_payload) into r from public.updater_sessions where session_id=s.active_session_id and finished_at is null;
  return coalesce(r,'{"ok":false}'::jsonb);
 end if;
 r:=public.kinojo_automation_system_character_start_v377(p_id);
 if r->>'ok'='true' then
  update private.kj_attempt set session_id=r->>'sessionId',outcome='진행 중' where run_id=p_id;
  if old_id is not null then
   update public.updater_sessions set raw_payload=raw_payload||'{"scheduledCharacterScope":"ALL","lookupFilterSummary":"미완료 대상 재조회"}'::jsonb where session_id=r->>'sessionId';
   r:=jsonb_set(r,'{payload}',(r->'payload')||'{"scheduledCharacterScope":"ALL","lookupFilterSummary":"미완료 대상 재조회"}'::jsonb);
  end if;
 end if;
 return r;
end $$;

create function private.kj_watch() returns void language plpgsql security definer set search_path=pg_catalog,private as $$
begin
 -- One fallback dispatch only when a scheduled HTTP call never claimed its slot.
 if exists(select 1 from public.kinojo_server_automation_settings s
   cross join lateral jsonb_array_elements_text(s.schedule_kst) t
   where s.automation_key='character_refresh' and s.enabled and not s.running
     and (now() at time zone 'Asia/Seoul')::time-t::time >=interval '2 minutes'
     and (now() at time zone 'Asia/Seoul')::time-t::time <interval '4 minutes'
     and not exists(select 1 from private.kj_attempt a where a.slot=to_char(now() at time zone 'Asia/Seoul','YYYY-MM-DD')||' '||t))
 then
   execute (select command from cron.job where jobname='kinojo-character-refresh-6h-v377' and active);
   return;
 end if;
 if exists(select 1 from public.kinojo_server_automation_settings s join private.kj_attempt a on a.run_id=s.active_run_id
   join public.lookup_batches b on b.session_id=a.session_id
   where s.automation_key='character_refresh' and s.running and s.enabled and a.rescues<2 and b.finished_at is null
    and greatest(b.last_heartbeat_at,b.worker_last_started_at,b.worker_last_finished_at,b.started_at,a.rescue_at)<now()-interval '140 seconds'
    and coalesce(b.worker_lease_until,'epoch')<now()) then perform private.kj_dispatch('cronRescue');end if;
end $$;

create function public.kj_rescue(p_token text) returns jsonb language plpgsql security definer set search_path=pg_catalog,private as $$
declare r jsonb;
begin
 if nullif(p_token,'') is null or p_token is distinct from (select decrypted_secret from vault.decrypted_secrets where name='kinojo_server_automation_cron_token' order by created_at desc limit 1) then return '{"ok":false}'::jsonb;end if;
 update private.kj_attempt a set rescues=rescues+1,rescue_at=now()
 from public.kinojo_server_automation_settings s,public.lookup_batches b,public.updater_sessions u,public.updater_lock_state l
 where s.automation_key='character_refresh' and s.enabled and s.running and a.run_id=s.active_run_id and a.session_id=s.active_session_id
 and b.session_id=a.session_id and b.source='server_automation' and u.session_id=b.session_id and l.session_id=b.session_id
 and l.id='global' and l.is_locked and l.expires_at>now() and u.expires_at>now() and u.finished_at is null and b.finished_at is null
 and coalesce(u.raw_payload->>'adminControlState','running') not in ('paused','cancelled')
 and greatest(b.last_heartbeat_at,b.worker_last_started_at,b.worker_last_finished_at,b.started_at,u.last_heartbeat_at,a.rescue_at)<now()-interval '140 seconds'
 and coalesce(b.worker_lease_until,'epoch')<now() and a.rescues<2
 returning jsonb_build_object('sessionId',u.session_id,'sessionToken',u.session_token,'ok',true) into r;
 return coalesce(r,'{"ok":true,"skipped":true}'::jsonb);
end $$;
revoke all on function private.kj_dispatch(text,uuid),private.kj_watch(),public.kj_claim(text,uuid),public.kj_start(text,int),public.kj_rescue(text) from public,anon,authenticated;
grant execute on function public.kj_claim(text,uuid),public.kj_start(text,int),public.kj_rescue(text) to service_role;
select cron.schedule('kinojo-auto-recovery','1-59/2 * * * *','select private.kj_watch()');

-- Only an authenticated, separately recorded recovery job can narrow the queue.
do $patch$
declare f text; marker text:='(v_lookup_mode = ''all'' or coalesce(t.existed, false) is false)';
begin
 select pg_get_functiondef('public.kinojo_prepare_lookup_queue_from_list_v296(text,text,jsonb,jsonb)'::regprocedure) into f;
 if position(marker in f)=0 then raise exception 'prepare contract changed';end if;
 execute replace(f,marker,marker||$filter$
    and (not exists(select 1 from private.kj_attempt where session_id=p_session_id and retry_of is not null)
       or exists(select 1 from private.kj_attempt a join public.lookup_session_targets q on q.session_id=a.retry_of
        where a.session_id=p_session_id and q.server_id=t.server_id and q.character_name=t.character_name
         and q.target_status in ('final_failed','missing','queued','claimed') and q.snapshot_id is null
         and not exists(select 1 from public.lookup_session_targets n where n.server_id=q.server_id and n.character_name=q.character_name and n.created_at>q.created_at and n.target_status='lookup_done')))
$filter$);
end $patch$;
create function private.kj_health() returns jsonb language sql stable security definer set search_path=pg_catalog,private as $$
with recent as (
 select session_id,started_at,status,total_count,postprocess_status from public.lookup_batches
 where source='server_automation' and started_at>now()-interval '7 days' order by started_at desc limit 24
), stats as (
 select b.session_id,b.started_at,b.status,b.total_count,b.postprocess_status,
 count(*) filter(where q.target_status='lookup_done') done,count(*) filter(where q.target_status='final_failed') failed,
 string_agg(left(q.character_name,32)||' · '||left(coalesce(q.last_failure_code,q.target_status),75)||
 case when q.last_error like '%[판독:%' then left(substring(q.last_error from '\[판독:[^]]+\]'),80) else '' end,', ' order by q.lookup_order)
 filter(where q.target_status in ('missing','final_failed')) errors
 from recent b left join public.lookup_session_targets q using(session_id) group by 1,2,3,4,5
), items as (
 select b.session_id id,coalesce(a.started,b.started_at) dt,b.status,b.total_count total,b.done,b.failed,b.postprocess_status post,
 left(b.errors,400) errors,a.retries,a.rescues,a.slot,a.retry_of is not null manual
 from stats b full join (select * from private.kj_attempt where started>now()-interval '7 days') a on a.session_id=b.session_id
 order by dt desc limit 21
)
select jsonb_build_object('matching',(select to_jsonb(m)-'request_id' from private.kj_matching m),
  'runs',coalesce((select jsonb_agg(to_jsonb(i) order by dt desc) from items i),'[]'::jsonb),
  'lastStatus',s.last_status,'running',s.running,'lastStart',s.last_started_at)
from public.kinojo_server_automation_settings s where automation_key='character_refresh'
$$;
revoke all on function private.kj_health() from public,anon,authenticated;
do $patch$
declare f text;
begin
 select pg_get_functiondef('public.kinojo_admin_server_routines_v533(text)'::regprocedure) into f;
 if position('''historyNote'',' in f)=0 then raise exception 'admin contract changed';end if;
 execute replace(f,'''historyNote'',','''automationHealth'',private.kj_health(),''historyNote'',');
end $patch$;

-- Shared equipment blocks. Skills, title, identity and per-observation metadata remain inline.
create table private.kj_blocks(
 id bigint generated always as identity primary key,
 server_id integer not null, char_key text not null, schema_ver text not null,
 digest text not null, equipment jsonb not null, unique(server_id,char_key,schema_ver,digest)
);
create table private.kj_block_links(
 snapshot_id bigint primary key references public.lookup_snapshots(id) on delete cascade deferrable initially deferred,
 block_id bigint not null references private.kj_blocks(id)
);
create index kj_block_links_idx on private.kj_block_links(block_id);
create table private.kj_block_control(enabled boolean primary key);
insert into private.kj_block_control values(false);
revoke all on private.kj_blocks,private.kj_block_links,private.kj_block_control from public,anon,authenticated;
create function private.kj_expand(sid bigint,raw jsonb) returns jsonb language plpgsql stable security definer set search_path=pg_catalog,private as $$
declare data jsonb;
begin
 if (raw#>'{officialRaw,equipment,equipment}') ? '_kjRef' then
  select b.equipment into strict data from private.kj_block_links l join private.kj_blocks b on b.id=l.block_id where l.snapshot_id=sid and b.id::text=raw#>>'{officialRaw,equipment,equipment,_kjRef}';
  return jsonb_set(raw,'{officialRaw,equipment,equipment}',data);
 end if;
 return raw;
end $$;
revoke all on function private.kj_expand(bigint,jsonb) from public,anon,authenticated;
grant execute on function private.kj_expand(bigint,jsonb) to service_role;
do $v$
declare cols text;
begin
 select string_agg(case when attname='raw_payload' then 'private.kj_expand(s.id,s.raw_payload) as raw_payload' else format('s.%I',attname) end,', ' order by attnum)
 into cols from pg_attribute where attrelid='public.lookup_snapshots'::regclass and attnum>0 and not attisdropped;
 execute 'create view public.kj_snapshot_read with (security_invoker=true) as select '||cols||' from public.lookup_snapshots s';
end $v$;
revoke all on public.kj_snapshot_read from public,anon,authenticated;
grant select on public.kj_snapshot_read to service_role;

create function private.kj_pack() returns trigger language plpgsql security definer set search_path=pg_catalog,private as $$
declare equipment_json jsonb:=new.raw_payload#>'{officialRaw,equipment,equipment}'; ck text:=new.raw_payload->>'charKey'; bid bigint; h text;
begin
 if tg_op='UPDATE' then
   if equipment_json is not distinct from old.raw_payload#>'{officialRaw,equipment,equipment}' and not (equipment_json is not null and new.raw_payload=old.raw_payload and coalesce(current_setting('kinojo.pack_history',true),'no')='yes') then return new; end if;
   if equipment_json is distinct from old.raw_payload#>'{officialRaw,equipment,equipment}' then delete from private.kj_block_links where snapshot_id=new.id;end if;
 end if;
 if equipment_json ? '_kjRef' then raise exception 'invalid equipment marker';end if;
 if new.status is distinct from 'OK' or new.server_id is null or nullif(ck,'') is null or length(ck)>300 or
   jsonb_typeof(equipment_json->'equipmentList') is distinct from 'array' or
   not exists(select 1 from private.kj_block_control where enabled) then return new;end if;
 h:=encode(sha256(convert_to(equipment_json::text,'UTF8')),'hex');
 insert into private.kj_blocks(server_id,char_key,schema_ver,digest,equipment)
 values(new.server_id,ck,coalesce(new.schema_version,''),h,equipment_json)
 on conflict do nothing returning id into bid;
 if bid is null then
   select id into bid from private.kj_blocks where server_id=new.server_id and char_key=ck and schema_ver=coalesce(new.schema_version,'') and digest=h and equipment=equipment_json for key share;
 end if;
 if bid is null then return new;end if;
 insert into private.kj_block_links(snapshot_id,block_id) values(new.id,bid);
 new.raw_payload:=jsonb_set(new.raw_payload,'{officialRaw,equipment,equipment}',jsonb_build_object('_kjRef',bid));
 return new;
end $$;
revoke all on function private.kj_pack() from public,anon,authenticated;
create trigger kj_pack_before before insert or update of raw_payload on public.lookup_snapshots for each row execute function private.kj_pack();

do $patch$
declare f text; src text; dst text; n regprocedure;
begin
 for n,src,dst in values
 ('public.kinojo_lookup_reuse_candidate_v276(text,text,bigint,integer)'::regprocedure,'from public.lookup_snapshots s','from public.kj_snapshot_read s'),
 ('public.kinojo_payload_gear_diagnosis(bigint)'::regprocedure,'public.kinojo_snapshot_parser_text(v_snapshot.raw_payload)','public.kinojo_snapshot_parser_text(private.kj_expand(v_snapshot.id,v_snapshot.raw_payload))'),
 ('private.kinojo_snapshot_text_cleanup_v504(boolean,integer)'::regprocedure,'public.kinojo_snapshot_parser_text(x.raw_payload)','public.kinojo_snapshot_parser_text(private.kj_expand(x.id,x.raw_payload))'),
 ('private.kinojo_snapshot_diagnostic_cleanup_v508(boolean,integer)'::regprocedure,'public.kinojo_snapshot_parser_text(x.raw_payload)','public.kinojo_snapshot_parser_text(private.kj_expand(x.id,x.raw_payload))')
 loop
   f:=pg_get_functiondef(n);
   if position(src in f)=0 then raise exception 'snapshot contract drift %',n;end if;
   execute replace(f,src,dst);
 end loop;
 -- Do not replay historical updates as fresh skill/legion observations.
 foreach n in array array['public.kinojo_character_skill_snapshot_sync_v415()'::regprocedure,'public.kinojo_sync_character_legion_from_snapshot_v296()'::regprocedure] loop
   f:=pg_get_functiondef(n);
   src:='-- Historical raw removal';
   if position(src in f)=0 then raise exception 'trigger changed';end if;
   execute replace(f,src,$guard$if tg_op='UPDATE' and current_setting('kinojo.pack_history',true)='yes' and
      (new.raw_payload#>'{officialRaw,equipment,equipment}') ? '_kjRef' and
      private.kj_expand(new.id,new.raw_payload)=old.raw_payload and
      (to_jsonb(new)-'raw_payload')=(to_jsonb(old)-'raw_payload') then return new;end if;
   $guard$||src);
 end loop;
end $patch$;

create function private.kj_repack(batch_size int default 40) returns int language plpgsql security definer set search_path=pg_catalog,private as $$
declare r record; processed int:=0;
begin
 delete from private.kj_retry_queue where requested<now()-interval '30 days';
 delete from private.kj_attempt where started<now()-interval '30 days';
 if not exists(select 1 from private.kj_block_control where enabled) or not pg_try_advisory_xact_lock(501,501)
 or exists(select 1 from public.updater_lock_state where is_locked) then return 0;end if;
 perform set_config('kinojo.pack_history','yes',true);
 for r in
  select s.id,s.raw_payload from public.lookup_snapshots s
  where s.status='OK' and s.created_at<now()-interval '1 day' and s.created_at>now()-interval '14 days'
    and s.raw_payload->>'charKey'<>'' and s.raw_payload#>'{officialRaw,equipment,equipment,equipmentList}' is not null
    and exists(select 1 from public.lookup_batches b where b.session_id=s.session_id and b.source='server_automation' and b.status='completed')
    and not exists(select 1 from public.character_master m where m.latest_snapshot_uid=s.snapshot_uid or m.legion_source_snapshot_id=s.id)
    and not exists(select 1 from private.character_snapshot_requests q where q.snapshot_id=s.id and q.completed_at is null)
  order by s.id limit least(greatest(batch_size,1),50) for update of s skip locked
 loop
  update public.lookup_snapshots set raw_payload=r.raw_payload where id=r.id;
  if not exists(select 1 from public.kj_snapshot_read where id=r.id and raw_payload=r.raw_payload) then raise exception 'roundtrip mismatch';end if;
  processed:=processed+1;
 end loop;
 perform set_config('kinojo.pack_history','no',true);
 delete from private.kj_blocks b where id in (select v.id from private.kj_blocks v where not exists(select 1 from private.kj_block_links l where l.block_id=v.id) limit 200 for update skip locked);
 return processed;
end $$;
revoke all on function private.kj_repack(int) from public,anon,authenticated;
select cron.schedule('kinojo-equipment-blocks','0,6,10,12,18,20,24,30,36,40,42,48,50,54,58 22 * * 2','set statement_timeout=''8s''; select private.kj_repack()');
notify pgrst,'reload schema';
