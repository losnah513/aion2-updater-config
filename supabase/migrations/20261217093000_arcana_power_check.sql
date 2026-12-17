-- One verified simulator result per registered character, separate from ranking and shared equipment.
create table private.arcana_power_snapshot(
  master_id bigint primary key references public.character_master(id) on delete cascade,
  source_job uuid not null unique,
  character_key text not null,
  observed_at timestamptz not null,
  payload jsonb not null
);
alter table private.arcana_power_snapshot enable row level security;
revoke all on private.arcana_power_snapshot from public,anon,authenticated;
create function public.arcana_power_read(p_master bigint)
returns jsonb language sql stable security definer set search_path=pg_catalog,pg_temp as $$
  select jsonb_build_object('id',s.source_job,'at',s.observed_at,'snapshot',s.payload)
  from private.arcana_power_snapshot s join public.character_master m on m.id=s.master_id
  where m.id=p_master and m.is_active and m.char_key::text=s.character_key
    and m.character_name=s.payload#>>'{profile,characterName}'
    and m.server_id::text=s.payload#>>'{profile,serverId}'
    and m.class_name=s.payload#>>'{profile,className}';
$$;
create function public.arcana_power_save(p_master bigint,p_key text,p_job uuid,p_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
  insert into private.arcana_power_snapshot(master_id,character_key,source_job,observed_at,payload)
  select m.id,p_key,g.id,(p_snapshot#>>'{detailRefresh,refreshedAt}')::timestamptz,p_snapshot
    from public.character_master m join private.arcana_guest g on g.server_id=m.server_id and g.name=lower(m.character_name)
    where m.id=p_master and m.is_active and m.char_key::text=p_key and g.id=p_job and g.state='running' and g.expires>now()
  on conflict(master_id) do update set source_job=excluded.source_job,character_key=excluded.character_key,
    observed_at=excluded.observed_at,payload=excluded.payload
    where excluded.observed_at>private.arcana_power_snapshot.observed_at;
  return jsonb_build_object('ok',found);
end $$;
revoke all on function public.arcana_power_read(bigint),public.arcana_power_save(bigint,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.arcana_power_read(bigint),public.arcana_power_save(bigint,text,uuid,jsonb) to service_role;

CREATE OR REPLACE FUNCTION public.kinojo_character_detail_rate_acquire_v302(p_job_id uuid, p_source text DEFAULT 'CHARACTER_DETAIL_REFRESH'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_state public.official_lookup_rate_state%rowtype;
  v_now timestamptz := clock_timestamp();
  v_reserved_at timestamptz;
  v_wait_ms integer := 0;
begin
  if not exists(select 1 from public.character_detail_refresh_jobs where id=p_job_id and status in ('queued','running','waiting'))
     and not (p_source is not distinct from 'ARCANA_POWER_CHECK' and exists(
       select 1 from public.character_detail_refresh_jobs where id=p_job_id and status='completed'))
     and not (p_source is not distinct from 'ARCANA_POWER_CHECK' and exists(
       select 1 from private.arcana_power_snapshot where source_job=p_job_id))
     and not exists(select 1 from private.arcana_guest where id=p_job_id and state='running' and expires>now()) then
    return jsonb_build_object('ok',false,'code','DETAIL_JOB_NOT_ACTIVE','message','활성 상세 갱신 작업이 아닙니다.');
  end if;

  insert into public.official_lookup_rate_state(provider) values('plaync') on conflict(provider) do nothing;
  select * into v_state from public.official_lookup_rate_state where provider='plaync' for update;

  if v_state.paused_until is not null and v_state.paused_until>v_now then
    v_wait_ms:=greatest(1,ceil(extract(epoch from (v_state.paused_until-v_now))*1000)::integer);
    return jsonb_build_object('ok',true,'allowed',false,'rateLimited',true,'waitMs',v_wait_ms,'pausedUntil',v_state.paused_until,'retryAfterSeconds',greatest(1,ceil(v_wait_ms/1000.0)::integer),'message','PLAYNC 요청 제한 대기 중입니다.');
  end if;

  v_reserved_at:=greatest(coalesce(v_state.next_request_at,v_now),v_now);
  v_wait_ms:=greatest(0,ceil(extract(epoch from (v_reserved_at-v_now))*1000)::integer);
  update public.official_lookup_rate_state
     set paused_until=null,next_request_at=v_reserved_at+interval '700 milliseconds',
         last_session_id=p_job_id::text,last_source=left(coalesce(nullif(trim(p_source),''),'CHARACTER_DETAIL_REFRESH'),120),updated_at=now()
   where provider='plaync';
  return jsonb_build_object('ok',true,'allowed',true,'rateLimited',false,'waitMs',v_wait_ms,'reservedAt',v_reserved_at,'minIntervalMs',700);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.arcana_refresh_changed(p_character_master_id bigint, p_previous uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
 SET lock_timeout TO '3s'
AS $function$
declare
  p_arcana_only constant boolean := true;
  v_master public.character_master%rowtype;
  v_job public.character_detail_refresh_jobs%rowtype;
begin
  if p_character_master_id is null then
    return jsonb_build_object('ok',false,'code','CHARACTER_MASTER_ID_REQUIRED','message','캐릭터 Master ID가 필요합니다.');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('kinojo-character-detail-v302:'||p_character_master_id::text,0));

  select * into v_master from public.character_master
   where id=p_character_master_id and coalesce(is_active,true)=true;
  if not found then
    return jsonb_build_object('ok',false,'code','CHARACTER_MASTER_NOT_FOUND','message','활성 캐릭터 Master를 찾지 못했습니다.');
  end if;

  select * into v_job
    from public.character_detail_refresh_jobs
   where character_master_id=p_character_master_id
     and (p_arcana_only or not arcana_only or status in ('queued','running','waiting'))
   order by created_at desc
   limit 1;

  if found and v_job.status in ('queued','running','waiting') then
    return jsonb_build_object('ok',true,'accepted',false,'busy',true,'job',public.kinojo_character_detail_job_payload_v302(v_job),'message','이미 이 캐릭터의 정보를 갱신하고 있습니다.');
  end if;

  if found and v_job.id is distinct from p_previous and v_job.cooldown_until is not null and v_job.cooldown_until > now() then
    return jsonb_build_object('ok',true,'accepted',false,'cooldown',true,'job',public.kinojo_character_detail_job_payload_v302(v_job),'message','이 캐릭터는 30분 공용 갱신 대기시간이 적용 중입니다.');
  end if;

  insert into public.character_detail_refresh_jobs(
    character_master_id,server_id,character_name,status,phase,current_category,current_label,arcana_only
  ) values (
    v_master.id,v_master.server_id,v_master.character_name,'queued','INIT','basic',case when p_arcana_only then '스킬 정보 확인 대기' else '최신 캐릭터 상태 확인 대기' end,p_arcana_only
  ) returning * into v_job;

  return jsonb_build_object('ok',true,'accepted',true,'busy',false,'cooldown',false,'job',public.kinojo_character_detail_job_payload_v302(v_job),'message',case when p_arcana_only then '스킬 정보 갱신을 시작합니다.' else '전체 상세정보 갱신을 시작합니다.' end);
end;

$function$
;

create or replace function public.arcana_guest_retry(p_server text,p_name text,p_previous uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,pg_temp as $$
begin
  perform pg_advisory_xact_lock(hashtext('arcana_guest_begin'));
  update private.arcana_guest set expires=now()
    where id=p_previous and name=lower(p_name) and state='completed' and expires>now();
  return public.arcana_guest_begin(p_server,p_name,true);
end $$;
revoke all on function public.arcana_refresh_changed(bigint,uuid), public.arcana_guest_retry(text,text,uuid) from public,anon,authenticated;
grant execute on function public.arcana_refresh_changed(bigint,uuid), public.arcana_guest_retry(text,text,uuid) to service_role;
