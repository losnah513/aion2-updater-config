begin;
set local lock_timeout='2s';
set local statement_timeout='30s';

CREATE OR REPLACE FUNCTION public.kinojo_official_snapshot_precheck_v285(p_session_id text, p_session_token text, p_target_id bigint, p_snapshot jsonb, p_previous_fingerprint text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_valid jsonb;
  v_target public.lookup_session_targets%rowtype;
  v_master public.character_master%rowtype;
  v_stats jsonb;
  v_parser_text text;
  v_gear_type text;
  v_item integer;
  v_power integer;
  v_char_key text;
  v_same public.extension_character_payloads%rowtype;
  v_opposite public.extension_character_payloads%rowtype;
  v_latest public.extension_character_payloads%rowtype;
  v_fingerprint text;
  v_requires_second boolean := false;
  v_cross_state_stale boolean := false;
  v_equipment_names jsonb := '[]'::jsonb;
begin
  v_valid := public.kinojo_validate_updater_session(p_session_id, p_session_token);
  if coalesce((v_valid->>'ok')::boolean, false) is not true then return v_valid; end if;

  select * into v_target
  from public.lookup_session_targets t
  where t.id = p_target_id
    and t.session_id = p_session_id;
  if not found then
    return jsonb_build_object('ok', false, 'retryable', false, 'code', 'TARGET_NOT_FOUND');
  end if;

  if public.kinojo_identity_name_v285(
       public.kinojo_strip_server_suffix(
         public.kinojo_json_text(p_snapshot, 'characterName', 'character_name', 'name')
       )
     ) <> public.kinojo_identity_name_v285(v_target.character_name)
     or public.kinojo_json_int(p_snapshot, 'serverId', 'server_id') is distinct from v_target.server_id then
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', false,
      'code', 'TARGET_IDENTITY_MISMATCH',
      'message', '공식 조회 Snapshot 식별정보가 Target과 달라 저장을 차단했습니다.'
    );
  end if;

  v_parser_text := concat_ws(
    chr(10),
    public.kinojo_json_text(p_snapshot, 'profileHtml', 'profile_html'),
    public.kinojo_json_text(p_snapshot, 'pageText', 'text', 'rawText', 'bodyText'),
    public.kinojo_json_text(p_snapshot, 'visibleText', 'visible_text', 'bodyInnerText')
  );
  v_stats := public.kinojo_extract_aion_stats_from_text(
    v_parser_text,
    v_target.character_name,
    public.kinojo_json_text(p_snapshot, 'gearType', 'gear_type')
  );
  v_gear_type := upper(coalesce(
    public.kinojo_json_text(v_stats, 'gearType', 'detectedGearType'),
    'UNKNOWN'
  ));
  v_item := public.kinojo_json_int(v_stats, 'itemLevel');
  v_power := public.kinojo_json_int(v_stats, 'combatPower');
  v_char_key := nullif(trim(coalesce(
    public.kinojo_json_text(v_stats, 'charKey', 'char_key'),
    public.kinojo_json_text(p_snapshot, 'charKey', 'char_key'),
    ''
  )), '');
  v_equipment_names := coalesce(v_stats#>'{gearEvidence,equipmentNames}', '[]'::jsonb);

  if v_gear_type not in ('PVE', 'PVP') or v_item is null or v_power is null then
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', true,
      'code', 'OFFICIAL_PRECHECK_PARSE_FAILED',
      'message', '공식 조회 수치와 장비 유형의 완전한 쌍을 확인하지 못했습니다.',
      'parser', v_stats
    );
  end if;

  select * into v_master
  from public.character_master cm
  where cm.server_id = v_target.server_id
    and public.kinojo_identity_name_v285(cm.character_name)
        = public.kinojo_identity_name_v285(v_target.character_name)
  order by
    case when cm.character_name = v_target.character_name then 0 else 1 end,
    cm.updated_at desc nulls last,
    cm.id desc
  limit 1;

  if v_master.id is not null
     and coalesce(trim(v_master.char_key), '') <> ''
     and coalesce(v_char_key, '') <> ''
     and trim(v_master.char_key) <> v_char_key then
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', false,
      'code', 'CHAR_KEY_MISMATCH',
      'message', '공식 조회 고유키가 기존 character_master와 달라 저장을 차단했습니다.'
    );
  end if;

  if v_char_key is not null and exists (
    select 1
    from public.character_master cm
    where trim(coalesce(cm.char_key, '')) = v_char_key
      and public.kinojo_identity_name_v285(cm.character_name)
          <> public.kinojo_identity_name_v285(v_target.character_name)
      and coalesce(cm.is_active, true) is true
      and coalesce(cm.visibility_excluded, false) is false
  ) then
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', false,
      'code', 'CHAR_KEY_ALREADY_BOUND',
      'message', '공식 조회 고유키가 다른 활성 캐릭터에 연결되어 저장을 차단했습니다.'
    );
  end if;

  select * into v_same
  from public.extension_character_payloads p
  where p.server_id = v_target.server_id
    and public.kinojo_identity_name_v285(p.character_name)
        = public.kinojo_identity_name_v285(v_target.character_name)
    and p.gear_type = v_gear_type
    and coalesce(p.intake_status, '') not like 'quarantined%'
    and coalesce(p.master_sync_status, '') not in ('failed', 'skipped')
    and p.parsed_item_level > 0
    and p.parsed_combat_power > 0
  order by p.received_at desc, p.id desc
  limit 1;

  select * into v_opposite
  from public.extension_character_payloads p
  where p.server_id = v_target.server_id
    and public.kinojo_identity_name_v285(p.character_name)
        = public.kinojo_identity_name_v285(v_target.character_name)
    and p.gear_type = case when v_gear_type = 'PVE' then 'PVP' else 'PVE' end
    and coalesce(p.intake_status, '') not like 'quarantined%'
    and coalesce(p.master_sync_status, '') not in ('failed', 'skipped')
    and p.parsed_item_level > 0
    and p.parsed_combat_power > 0
  order by p.received_at desc, p.id desc
  limit 1;

  select * into v_latest
  from public.extension_character_payloads p
  where p.server_id = v_target.server_id
    and public.kinojo_identity_name_v285(p.character_name)
        = public.kinojo_identity_name_v285(v_target.character_name)
    and p.gear_type in ('PVE', 'PVP')
    and coalesce(p.intake_status, '') not like 'quarantined%'
    and coalesce(p.master_sync_status, '') not in ('failed', 'skipped')
  order by p.received_at desc, p.id desc
  limit 1;

  v_cross_state_stale :=
    v_opposite.id is not null
    and v_same.id is not null
    and v_power = v_opposite.parsed_combat_power
    and v_item is distinct from v_opposite.parsed_item_level
    and v_power is distinct from v_same.parsed_combat_power;

  if v_cross_state_stale then
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', true,
      'code', 'OFFICIAL_CROSS_ENDPOINT_STALE_STATE',
      'message', '장비 유형은 바뀌었지만 전투력이 반대 장비 원본과 동일해 혼합 응답으로 판정했습니다.',
      'gearType', v_gear_type,
      'itemLevel', v_item,
      'combatPower', v_power,
      'sameGearPreviousPower', v_same.parsed_combat_power,
      'oppositeGearPower', v_opposite.parsed_combat_power
    );
  end if;

  v_requires_second :=
    (v_latest.id is not null and v_latest.gear_type is distinct from v_gear_type)
    or (
      v_same.id is not null
      and (
        abs(v_power - v_same.parsed_combat_power)
          >= greatest(50000, ceil(v_same.parsed_combat_power * 0.15)::integer)
        or abs(v_item - v_same.parsed_item_level) >= 500
      )
    );

  v_fingerprint := md5(concat_ws(
    '|',
    v_target.server_id::text,
    public.kinojo_identity_name_v285(v_target.character_name),
    coalesce(v_char_key, ''),
    v_gear_type,
    v_item::text,
    v_power::text,
    v_equipment_names::text
  ));

  if coalesce(trim(p_previous_fingerprint), '') <> ''
     and trim(p_previous_fingerprint) <> v_fingerprint then
    return jsonb_build_object(
      'ok', false,
      'accepted', false,
      'retryable', true,
      'code', 'OFFICIAL_STATE_CHANGED_DURING_READ',
      'message', '연속 공식 조회 사이에 장비 또는 수치가 바뀌어 이번 Snapshot 저장을 보류합니다.',
      'previousFingerprint', p_previous_fingerprint,
      'fingerprint', v_fingerprint
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'accepted', true,
    'retryable', false,
    'requiresSecondRead', v_requires_second and coalesce(trim(p_previous_fingerprint), '') = '',
    'fingerprint', v_fingerprint,
    'gearType', v_gear_type,
    'itemLevel', v_item,
    'combatPower', v_power,
    'charKey', v_char_key,
    'parser', v_stats,
    'message', case
      when v_requires_second and coalesce(trim(p_previous_fingerprint), '') = ''
        then '장비 전환 또는 급변 감지 · 연속 공식 조회 검증 필요'
      else '공식 조회 Snapshot 사전 검증 완료'
    end
  );
end;
$function$;

select cron.unschedule('kinojo-official-precheck-diagnostics-expiry');
drop function private.kinojo_record_official_precheck_failure(bigint,text,boolean,jsonb,jsonb);
drop table private.kinojo_official_precheck_failure_diagnostics;
commit;
