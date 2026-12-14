-- Keep the shared per-character lock. A full refresh can serve either view.
alter table public.character_detail_refresh_jobs
  add column arcana_only boolean not null default false;

create function public.kinojo_character_detail_start_scoped_v1(p_character_master_id bigint, p_arcana_only boolean)
returns jsonb language plpgsql security invoker
set search_path = public, pg_temp set lock_timeout = '3s'
as $$
declare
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

  if found and v_job.cooldown_until is not null and v_job.cooldown_until > now() then
    return jsonb_build_object('ok',true,'accepted',false,'cooldown',true,'job',public.kinojo_character_detail_job_payload_v302(v_job),'message','이 캐릭터는 30분 공용 갱신 대기시간이 적용 중입니다.');
  end if;

  insert into public.character_detail_refresh_jobs(
    character_master_id,server_id,character_name,status,phase,current_category,current_label,arcana_only
  ) values (
    v_master.id,v_master.server_id,v_master.character_name,'queued','INIT','basic',case when p_arcana_only then '스킬 정보 확인 대기' else '최신 캐릭터 상태 확인 대기' end,p_arcana_only
  ) returning * into v_job;

  return jsonb_build_object('ok',true,'accepted',true,'busy',false,'cooldown',false,'job',public.kinojo_character_detail_job_payload_v302(v_job),'message',case when p_arcana_only then '스킬 정보 갱신을 시작합니다.' else '전체 상세정보 갱신을 시작합니다.' end);
end;

$$;

create function public.kinojo_character_detail_full_status_v1(p_character_master_id bigint)
returns jsonb language plpgsql security invoker set search_path = public, pg_temp
as $$
declare
  v_job public.character_detail_refresh_jobs%rowtype;
  v_job_found boolean := false;
  v_equipment_count integer := 0;
  v_daevanion_count integer := 0;
begin
  select * into v_job
    from public.character_detail_refresh_jobs
   where character_master_id=p_character_master_id
     and (not arcana_only or status in ('queued','running','waiting'))
   order by created_at desc
   limit 1;
  v_job_found := found;

  select count(*) into v_equipment_count from public.character_equipment_detail_latest where character_master_id=p_character_master_id;
  select count(*) into v_daevanion_count from public.character_daevanion_detail_latest where character_master_id=p_character_master_id;

  if not v_job_found then
    return jsonb_build_object(
      'ok',true,'job',null,'hasStoredDetail',v_equipment_count>0 or v_daevanion_count>0,
      'storedEquipmentCount',v_equipment_count,'storedDaevanionCount',v_daevanion_count,
      'message','아직 전체 상세정보를 갱신한 기록이 없습니다.'
    );
  end if;

  return jsonb_build_object(
    'ok',true,'job',public.kinojo_character_detail_job_payload_v302(v_job),
    'hasStoredDetail',v_equipment_count>0 or v_daevanion_count>0,
    'storedEquipmentCount',v_equipment_count,'storedDaevanionCount',v_daevanion_count
  );
end;

$$;

revoke all on function public.kinojo_character_detail_start_scoped_v1(bigint, boolean), public.kinojo_character_detail_full_status_v1(bigint) from public, anon, authenticated;
grant execute on function public.kinojo_character_detail_start_scoped_v1(bigint, boolean), public.kinojo_character_detail_full_status_v1(bigint) to service_role;
