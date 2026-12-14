begin;

-- Only replace known definitions. Preserve signature, owner, execution grants and caller checks.
-- Legacy ...min_item_level... identifiers remain for dependencies, but now carry PvE combat power.
do $upgrade$
declare
  target record;
  pair text[];
  fn oid;
  definition text;
  body text;
begin
  for target in select * from (values
    ('public.kinojo_sanctuary_management_command_v454', '7c0483d485a6c97273cede4638c39876', '42238cbfb16fe096b737bf29b4670dba',array[
        array[$before$        raise exception '해당 포스 전투력을 충족하는 부캐가 없어 랜덤 부캐를 배치할 수 없습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '해당 포스 아이템레벨을 충족하는 부캐가 없어 랜덤 부캐를 배치할 수 없습니다.' using errcode = 'P0001';$after$],
        array[$before$         and coalesce(nullif(v_rule->>'powerThreshold', '')::integer, 0) < v_minimum then$before$,
              $after$         and coalesce(nullif(v_rule->>'itemLevelThreshold', '')::integer, 0) < v_minimum then$after$],
        array[$before$        raise exception '포스 전투력 배치 조건은 성역 최소치보다 낮을 수 없습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '포스 아이템레벨 배치 조건은 성역 최소치보다 낮을 수 없습니다.' using errcode = 'P0001';$after$],
        array[$before$        raise exception '해당 포스 전투력을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '해당 포스 아이템레벨을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001';$after$],
        array[$before$      raise exception '현재 포스 전투력을 충족하지 않는 지원 캐릭터가 있습니다.' using errcode = 'P0001';$before$,
              $after$      raise exception '현재 포스 아이템레벨을 충족하지 않는 지원 캐릭터가 있습니다.' using errcode = 'P0001';$after$],
        array[$before$      raise exception '해당 포스 전투력을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001';$before$,
              $after$      raise exception '해당 포스 아이템레벨을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001';$after$],
        array[$before$      if upper(coalesce(v_rule->>'ruleType', '')) = 'POWER_MIN'$before$,
              $after$      if upper(coalesce(v_rule->>'ruleType', '')) = 'ITEM_LEVEL_MIN'$after$]
    ]),
    ('private.kinojo_sm_force_roster_v454', '37eb6eb5eec68722215198b2ff3f5bd5', '4a890ae9117817725e89aee284c87fc7',array[
        array[$before$      'minimumCombatPower', v_record.minimum_item_level$before$,
              $after$      'minimumItemLevel', v_record.minimum_item_level$after$]
    ]),
    ('private.kinojo_sm_support_characters_v454', '5f5f266cff6a8ee3aa4e72ce82019455', '8514ef0b4aab3eb98b4e8dbbd0853d2b',array[
        array[$before$      'combatPowerEligible', jsonb_array_length(v_available) > 0$before$,
              $after$      'itemLevelEligible', jsonb_array_length(v_available) > 0$after$],
        array[$before$      'itemLevel', v_item_level, 'power', (select latest_pve_combat_power from public.character_master where id=v_character_id),$before$,
              $after$      'itemLevel', v_item_level,$after$]
    ]),
    ('private.kinojo_sm_support_payload_v454', '603e6a77d8d17af80613a748cff73b95', 'd8e46db0869976944e939201b9122cee',array[
        array[$before$        raise exception '해당 포스 전투력을 충족하는 캐릭터만 지원할 수 있습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '해당 포스 아이템레벨을 충족하는 캐릭터만 지원할 수 있습니다.' using errcode = 'P0001';$after$],
        array[$before$        raise exception '해당 포스 전투력을 충족하는 미선택 부캐가 없습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '해당 포스 아이템레벨을 충족하는 미선택 부캐가 없습니다.' using errcode = 'P0001';$after$]
    ]),
    ('public.kinojo_sanctuary_management_balance_proposal_v454', '13b7a9bd51f2da77cc44d49416b8c93e', 'ba381124f0e832889f685279ac3de173',array[
        array[$before$    raise exception '포스 전투력 조건이 바뀐 지원자가 있어 지원 현황을 먼저 정리해 주세요.' using errcode = 'P0001';$before$,
              $after$    raise exception '포스 아이템레벨 조건이 바뀐 지원자가 있어 지원 현황을 먼저 정리해 주세요.' using errcode = 'P0001';$after$]
    ]),
    ('public.kinojo_sanctuary_waitlist_slot_detail_v316', '1ea85b93dc6d19a8658377f2d3273896', 'aadf38ebe4abd6d31ac286a0fd6754ac',array[
        array[$before$    return jsonb_build_object('ok',false,'code','COMBAT_POWER_NOT_ELIGIBLE','message','현재 전투력으로 입장할 수 없는 성역입니다.');$before$,
              $after$    return jsonb_build_object('ok',false,'code','ITEM_LEVEL_NOT_ELIGIBLE','message','현재 아이템레벨로 입장할 수 없는 성역입니다.');$after$],
        array[$before$    where v_candidate.latest_pve_combat_power >= nullif(mode->>'minCombatPower','')::integer$before$,
              $after$    where v_candidate.latest_pve_item_level >= nullif(mode->>'minItemLevel','')::integer$after$]
    ]),
    ('public.kinojo_sanctuary_management_linked_alts_v453', 'a2034f7f0cd55b8126d78581759fc2f8', 'dcc3abefad0f70d569ac421d86a54f1a',array[
        array[$before$      when v_minimum is not null and coalesce(character.latest_pve_combat_power, 0) < v_minimum then 'COMBAT_POWER_INSUFFICIENT'$before$,
              $after$      when v_minimum is not null and coalesce(character.latest_pve_item_level, 0) < v_minimum then 'ITEM_LEVEL_INSUFFICIENT'$after$],
        array[$before$      when v_minimum is not null and coalesce(character.latest_pve_combat_power, 0) < v_minimum then '캐릭터의 전투력이 부족합니다'$before$,
              $after$      when v_minimum is not null and coalesce(character.latest_pve_item_level, 0) < v_minimum then '캐릭터의 아이템레벨이 부족합니다'$after$],
        array[$before$    'combatPowerEligible', v_minimum is null or coalesce(character.latest_pve_combat_power, 0) >= v_minimum,$before$,
              $after$    'itemLevelEligible', v_minimum is null or coalesce(character.latest_pve_item_level, 0) >= v_minimum,$after$],
        array[$before$    'minimumCombatPower', v_minimum,$before$,
              $after$    'minimumItemLevel', v_minimum,$after$]
    ]),
    ('public.kinojo_sanctuary_management_linked_alts_v454', '397027e41dea977cc9e79fb546c40cab', '1434bab8c2424cc5d7b301d6542eaa77',array[
        array[$before$  return (v_base - 'characters' - 'characterCount' - 'minimumCombatPower' - 'apiVersion' - 'schemaVersion' - 'databaseContract')$before$,
              $after$  return (v_base - 'characters' - 'characterCount' - 'minimumItemLevel' - 'apiVersion' - 'schemaVersion' - 'databaseContract')$after$],
        array[$before$        when not v_eligible then 'COMBAT_POWER_INSUFFICIENT'$before$,
              $after$        when not v_eligible then 'ITEM_LEVEL_INSUFFICIENT'$after$],
        array[$before$        when not v_eligible then '캐릭터의 전투력이 부족합니다'$before$,
              $after$        when not v_eligible then '캐릭터의 아이템레벨이 부족합니다'$after$],
        array[$before$      'combatPowerEligible', v_eligible,$before$,
              $after$      'itemLevelEligible', v_eligible,$after$],
        array[$before$      'minimumCombatPower', v_minimum,$before$,
              $after$      'minimumItemLevel', v_minimum,$after$]
    ]),
    ('public.kinojo_sanctuary_management_character_search_v457', '387478c3778d7d9adcf3fc5046bdff43', '2c3b5e33811f30a4178d45a030d219c3',array[
        array[$before$     and v_character.latest_pve_combat_power > 0 then$before$,
              $after$     and v_character.latest_pve_item_level is not null then$after$]
    ]),
    ('public.kinojo_sanctuary_management_linked_alts_v457', 'c0626d4fda86728efa2c972568cc67cb', '0f609e79351f8b2224e7100c03e9fbc8',array[
        array[$before$    'combatPowerEligible',true,'alreadyAssignedToOtherForce',false,'scheduleConflict',false,'disabledCode','','disabledMessage',''$before$,
              $after$    'itemLevelEligible',true,'alreadyAssignedToOtherForce',false,'scheduleConflict',false,'disabledCode','','disabledMessage',''$after$],
        array[$before$    'ok',true,'apiVersion',2.3,'schemaVersion',457,'databaseContract',457,'forceId',null,'minimumCombatPower',null,$before$,
              $after$    'ok',true,'apiVersion',2.3,'schemaVersion',457,'databaseContract',457,'forceId',null,'minimumItemLevel',null,$after$]
    ]),
    ('public.kinojo_sanctuary_management_character_search_v452', 'f7017b41bb08ed469d7b6d5328c9f8c7', '69a8ee3b0d23bbd59445557bce32fe10',array[
        array[$before$  if v_character.latest_pve_combat_power is not null and v_character.latest_pve_combat_power > 0 then$before$,
              $after$  if v_character.latest_pve_combat_power is not null and v_character.latest_pve_item_level is not null then$after$]
    ]),
    ('public.kinojo_sanctuary_management_command_v452', '57f1670bd7e097200480a4c150155a48', '0e5d2ec675aa691ee4abd17574f8126e',array[
        array[$before$      and not private.kinojo_sm_character_eligible_v452(nullif(slot_item->>'characterId', '')::bigint, coalesce(private.kinojo_sm_min_item_level_v452(v_sanctuary.id,force_item->>'difficulty'),v_minimum))$before$,
              $after$      and not private.kinojo_sm_character_eligible_v452(nullif(slot_item->>'characterId', '')::bigint, v_minimum)$after$],
        array[$before$            -- Optional gear targets are independent of entry power.$before$,
              $after$            or (v_minimum is not null and nullif(rule_item->>'itemLevelThreshold', '')::integer < v_minimum)$after$],
        array[$before$  ) then raise exception '해당 성역 전투력을 충족하는 부캐가 없어 랜덤 부캐를 배치할 수 없습니다.' using errcode = 'P0001'; end if;$before$,
              $after$  ) then raise exception '해당 성역 아이템레벨을 충족하는 부캐가 없어 랜덤 부캐를 배치할 수 없습니다.' using errcode = 'P0001'; end if;$after$],
        array[$before$      ) then raise exception '해당 성역 전투력을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001'; end if;$before$,
              $after$      ) then raise exception '해당 성역 아이템레벨을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001'; end if;$after$],
        array[$before$  ) then raise exception '현재 성역 전투력을 충족하지 않는 지원 캐릭터가 있습니다.' using errcode = 'P0001'; end if;$before$,
              $after$  ) then raise exception '현재 성역 아이템레벨을 충족하지 않는 지원 캐릭터가 있습니다.' using errcode = 'P0001'; end if;$after$],
        array[$before$  ) then raise exception '해당 성역 전투력을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001'; end if;$before$,
              $after$  ) then raise exception '해당 성역 아이템레벨을 충족하는 캐릭터만 배치할 수 있습니다.' using errcode = 'P0001'; end if;$after$],
        array[$before$    'difficulty', v_difficulty, 'minimumCombatPower', v_minimum, 'compositionRulesVersion', 2,$before$,
              $after$    'difficulty', v_difficulty, 'minimumItemLevel', v_minimum, 'compositionRulesVersion', 2,$after$],
        array[$before$          and character.latest_pve_combat_power >= coalesce(private.kinojo_sm_min_item_level_v452(v_sanctuary.id,force_item->>'difficulty'),v_minimum)$before$,
              $after$          and (v_minimum is null or character.latest_pve_item_level >= v_minimum)$after$]
    ]),
    ('public.kinojo_sanctuary_waitlist_assign_prepare_v316', '53949295424e78e0817ac0638cc3130f', '23dcf9515dfa44f819f5ebc6e38c77c5',array[
        array[$before$  if not exists(select 1 from jsonb_array_elements(coalesce(v_master.metadata->'entryModes','[]'::jsonb)) mode where v_candidate.latest_pve_combat_power>=nullif(mode->>'minCombatPower','')::integer) then return jsonb_build_object('ok',false,'code','COMBAT_POWER_NOT_ELIGIBLE','message','입장 전투력을 충족하지 못합니다.'); end if;$before$,
              $after$  if not exists(select 1 from jsonb_array_elements(coalesce(v_master.metadata->'entryModes','[]'::jsonb)) mode where v_candidate.latest_pve_item_level>=nullif(mode->>'minItemLevel','')::integer) then return jsonb_build_object('ok',false,'code','ITEM_LEVEL_NOT_ELIGIBLE','message','입장 아이템레벨을 충족하지 못합니다.'); end if;$after$]
    ]),
    ('public.kinojo_web_get_sanctuary_waitlist_v315', 'e2d109a10e614b4da8538b330d700cf9', '2e13b23877bb5a70f3de3c7492cc4219',array[
        array[$before$          where c.combat_power >= nullif(mode->>'minCombatPower', '')::integer$before$,
              $after$          where c.latest_pve_item_level >= nullif(mode->>'minItemLevel', '')::integer$after$],
        array[$before$      c.latest_pve_combat_power as combat_power,$before$,
              $after$      coalesce(c.latest_pve_combat_power, c.latest_power_total, 0) as combat_power,$after$],
        array[$before$        where c.latest_pve_combat_power >= nullif(mode->>'minCombatPower', '')::integer$before$,
              $after$        where c.latest_pve_item_level >= nullif(mode->>'minItemLevel', '')::integer$after$],
        array[$before$            min(nullif(mode->>'minCombatPower', '')::integer) as minimum_item_level,$before$,
              $after$            min(nullif(mode->>'minItemLevel', '')::integer) as minimum_item_level,$after$],
        array[$before$                  'minCombatPower', nullif(mode->>'minCombatPower', '')::integer,$before$,
              $after$                  'minItemLevel', nullif(mode->>'minItemLevel', '')::integer,$after$],
        array[$before$              'minimumCombatPower', eligible.minimum_item_level,$before$,
              $after$              'minimumItemLevel', eligible.minimum_item_level,$after$],
        array[$before$      'entryField', 'latest_pve_combat_power',$before$,
              $after$      'itemLevelField', 'latest_pve_item_level',$after$],
        array[$before$      and c.latest_pve_combat_power is not null$before$,
              $after$      and c.latest_pve_item_level is not null$after$]
    ]),
    ('public.kinojo_web_get_sanctuary_waitlist_recommendations_v315', '8c309763dcccfbf18ffb7aa6cae4cb84', '1802f06f7679eed59bdaf1749345108e',array[
        array[$before$  where v_candidate.latest_pve_combat_power >= nullif(mode->>'minCombatPower', '')::integer;$before$,
              $after$  where v_candidate.latest_pve_item_level >= nullif(mode->>'minItemLevel', '')::integer;$after$],
        array[$before$        'minCombatPower', nullif(mode->>'minCombatPower', '')::integer,$before$,
              $after$        'minItemLevel', nullif(mode->>'minItemLevel', '')::integer,$after$],
        array[$before$      'message', '현재 전투력으로는 이 성역에 입장할 수 없습니다.'$before$,
              $after$      'message', '현재 아이템레벨로는 이 성역에 입장할 수 없습니다.'$after$],
        array[$before$      'code', 'COMBAT_POWER_NOT_ELIGIBLE',$before$,
              $after$      'code', 'ITEM_LEVEL_NOT_ELIGIBLE',$after$]
    ]),
    ('public.kinojo_sanctuary_support_request_submit_v316', 'c6564f00813042572cb2442baf1b7e80', '2721e2ab747a791362aafc6c7fe6827a',array[
        array[$before$  if not exists(select 1 from jsonb_array_elements(coalesce(v_master.metadata->'entryModes','[]'::jsonb)) mode where v_candidate.latest_pve_combat_power>=nullif(mode->>'minCombatPower','')::integer) then$before$,
              $after$  if not exists(select 1 from jsonb_array_elements(coalesce(v_master.metadata->'entryModes','[]'::jsonb)) mode where v_candidate.latest_pve_item_level>=nullif(mode->>'minItemLevel','')::integer) then$after$],
        array[$before$    return jsonb_build_object('ok',false,'code','COMBAT_POWER_NOT_ELIGIBLE','message','현재 전투력으로 지원할 수 없는 성역입니다.');$before$,
              $after$    return jsonb_build_object('ok',false,'code','ITEM_LEVEL_NOT_ELIGIBLE','message','현재 아이템레벨로 지원할 수 없는 성역입니다.');$after$]
    ]),
    ('private.kinojo_sm_character_eligible_v452', '27e0b8b6309ed046c436dfd3adb09504', 'e46c70f6184977703db3278834e0bb2e',array[
        array[$before$      and (p_minimum_item_level is null or character.latest_pve_combat_power >= p_minimum_item_level)$before$,
              $after$      and (p_minimum_item_level is null or character.latest_pve_item_level >= p_minimum_item_level)$after$]
    ]),
    ('private.kinojo_sm_min_item_level_v452', '04c922262691996d606f2884cf61adab', 'aa00e84619aaa7a38030fb89b3e41700',array[
        array[$before$  select nullif(mode->>'minCombatPower', '')::integer$before$,
              $after$  select nullif(mode->>'minItemLevel', '')::integer$after$]
    ]),
    ('private.kinojo_sm_support_characters_v452', 'b372e47637613ff3fd9c85200811367c', 'dc7b0176552d7465fa5186fd0343106e',array[
        array[$before$      and (v_minimum is null or character.latest_pve_combat_power >= v_minimum);$before$,
              $after$      and (v_minimum is null or character.latest_pve_item_level >= v_minimum);$after$],
        array[$before$    if private.kinojo_sm_character_eligible_v452(v_character_id, v_minimum) then$before$,
              $after$    if v_minimum is null or v_item_level >= v_minimum then$after$],
        array[$before$    'minimumCombatPower', v_minimum,$before$,
              $after$    'minimumItemLevel', v_minimum,$after$],
        array[$before$      v_characters := v_characters || jsonb_build_array(v_character || jsonb_build_object('itemLevel', v_item_level, 'power', (select latest_pve_combat_power from public.character_master where id=v_character_id)));$before$,
              $after$      v_characters := v_characters || jsonb_build_array(v_character || jsonb_build_object('itemLevel', v_item_level));$after$]
    ]),
    ('private.kinojo_sm_enrich_team_v452', '65103d8f378ff7438c577b6474e22a3b', '66ecd299383def9ac608e2b5ea7ae2ee',array[
        array[$before$      'minimumCombatPower', v_team.minimum_item_level$before$,
              $after$      'minimumItemLevel', v_team.minimum_item_level$after$]
    ]),
    ('private.kinojo_sm_support_payload_v452', 'db490051bb02b8a2758d29bc42980ad1', '69349ab0875122ba2979cf8ffc79c09b',array[
        array[$before$      if v_character_id is null then raise exception '해당 성역 전투력을 충족하는 미선택 부캐가 없습니다.' using errcode = 'P0001'; end if;$before$,
              $after$      if v_character_id is null then raise exception '해당 성역 아이템레벨을 충족하는 미선택 부캐가 없습니다.' using errcode = 'P0001'; end if;$after$],
        array[$before$        raise exception '해당 성역 전투력을 충족하는 캐릭터만 지원할 수 있습니다.' using errcode = 'P0001';$before$,
              $after$        raise exception '해당 성역 아이템레벨을 충족하는 캐릭터만 지원할 수 있습니다.' using errcode = 'P0001';$after$],
        array[$before$        and (v_minimum is null or character.latest_pve_combat_power >= v_minimum)$before$,
              $after$        and (v_minimum is null or character.latest_pve_item_level >= v_minimum)$after$]
    ]),
    ('public.kinojo_sanctuary_management_linked_alts_v452', '4bacc08328a996534031ebac99cd6da8', '71aa8f6059c16de15f924accc08198b3',array[
        array[$before$    and (v_minimum is null or character.latest_pve_combat_power >= v_minimum);$before$,
              $after$    and (v_minimum is null or character.latest_pve_item_level >= v_minimum);$after$],
        array[$before$    'minimumCombatPower', v_minimum,$before$,
              $after$    'minimumItemLevel', v_minimum,$after$]
    ]),
    ('public.kinojo_sanctuary_management_balance_proposal_v452', 'b15cca8bec59cb57e132ad408136327a', 'f5cd9a6bc11e6f619f168e042fc10d88',array[
        array[$before$  ) then raise exception '전투력 조건이 바뀐 지원자가 있어 지원 현황을 먼저 정리해 주세요.' using errcode = 'P0001'; end if;$before$,
              $after$  ) then raise exception '아이템레벨 조건이 바뀐 지원자가 있어 지원 현황을 먼저 정리해 주세요.' using errcode = 'P0001'; end if;$after$]
    ]),
    ('private.kinojo_sm_balance_layout_v554', '5c9eb30b3c0216faf95470b23ff761c9', '9073caa98b01e936c267b30ecbcef225',array[
        array[$before$     OR coalesce((people[i]->>'power')::int,0)<coalesce((slots[pick]->>'minimum')::int,0) THEN$before$,
              $after$     OR coalesce((people[i]->>'itemLevel')::int,0)<coalesce((slots[pick]->>'minimum')::int,0) THEN$after$],
        array[$before$   AND coalesce((people[person]->>'power')::int,0)>=coalesce((slots[x]->>'minimum')::int,0)$before$,
              $after$   AND coalesce((people[person]->>'itemLevel')::int,0)>=coalesce((slots[x]->>'minimum')::int,0)$after$],
        array[$before$    RAISE EXCEPTION '잠금된 캐릭터의 클래스·전투력·위치를 확인해 주세요.' USING ERRCODE='22023';END IF;$before$,
              $after$    RAISE EXCEPTION '잠금된 캐릭터의 클래스·아이템레벨·위치를 확인해 주세요.' USING ERRCODE='22023';END IF;$after$]
    ]),
    ('private.kinojo_sm_assert_layout_v554', '34ed6a87f2bb55e1b8254b71c6056f1c', '8599764de1c73b5484ffc7d1a2eecea8',array[
        array[$before$    OR coalesce((s.guest_snapshot->>'power')::int,0)<private.kinojo_sm_force_min_item_level_v454(s.force_id))) THEN$before$,
              $after$    OR coalesce((s.guest_snapshot->>'itemLevel')::int,0)<private.kinojo_sm_force_min_item_level_v454(s.force_id))) THEN$after$],
        array[$before$  RAISE EXCEPTION '게스트의 클래스·전투력이 해당 자리의 조건을 충족하지 않습니다.' USING ERRCODE='22023';END IF;$before$,
              $after$  RAISE EXCEPTION '게스트의 클래스·아이템레벨이 해당 자리의 조건을 충족하지 않습니다.' USING ERRCODE='22023';END IF;$after$]
    ]),
    ('public.kinojo_sanctuary_management_public_bootstrap_v456', '8cca144101ce5d8653aff56c6fbae424', '3c41d4b6f38624f6a7972b261f068bc8',array[
        array[$before$      'entryCatalog', (select jsonb_agg(jsonb_build_object('category',category,'name',name,'level',min_level,'power',min_combat_power,'tier',tier,'mode',mode_label) order by position) from private.content_entry_requirements), 'sanctuaries', private.kinojo_sm_sanctuaries_v452(v_base->'sanctuaries')$before$,
              $after$      'sanctuaries', private.kinojo_sm_sanctuaries_v452(v_base->'sanctuaries')$after$]
    ]),
    ('public.kinojo_sanctuary_management_bootstrap_v456', '921598704083e75f12713decfc80dc35', '09da624563abd7d1f2cb9b0849787968',array[
        array[$before$      'entryCatalog', (select jsonb_agg(jsonb_build_object('category',category,'name',name,'level',min_level,'power',min_combat_power,'tier',tier,'mode',mode_label) order by position) from private.content_entry_requirements), 'sanctuaries',private.kinojo_sm_sanctuaries_v452(v_base->'sanctuaries'),$before$,
              $after$      'sanctuaries',private.kinojo_sm_sanctuaries_v452(v_base->'sanctuaries'),$after$]
    ])
  ) patch(routine, original_hash, result_hash, lines)
  loop
    select p.oid, pg_get_functiondef(p.oid), p.prosrc into strict fn, definition, body
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname||'.'||p.proname=target.routine;
    if md5(body)<>target.original_hash then raise exception 'Definition changed: %', target.routine; end if;
    foreach pair slice 1 in array target.lines loop
      definition := replace(definition, chr(10)||pair[1]||chr(10), chr(10)||pair[2]||chr(10));
    end loop;
    execute definition;
    if (select md5(prosrc) from pg_proc where oid=fn) is distinct from target.result_hash then
      raise exception 'Replacement mismatch: %', target.routine;
    end if;
  end loop;
end
$upgrade$;
update public.sanctuary_master m set metadata = m.metadata || jsonb_build_object('entryModes', prev.modes,'waitlistDefaultMode',case when m.code in ('bagot','rudra') then 'default' else 'normal' end),updated_at=now() from (values
('rudra', '[{"key":"default","label":"입장 가능","sortOrder":1,"minItemLevel":2700}]'::jsonb),
('bagot', '[{"key":"default","label":"입장 가능","sortOrder":1,"minItemLevel":3500}]'::jsonb),
('kaldrix', '[{"key":"normal","label":"보통","sortOrder":1,"minItemLevel":4300},{"key":"hard","label":"어려움","sortOrder":2,"minItemLevel":4500}]'::jsonb),
('sanctuary4', '[{"key":"easy","label":"쉬움","sortOrder":1,"minItemLevel":5800},{"key":"normal","label":"보통","sortOrder":2,"minItemLevel":6000},{"key":"hard","label":"어려움","sortOrder":3,"minItemLevel":6200}]'::jsonb)) prev(code,modes) where m.code=prev.code;
drop table private.content_entry_requirements;
commit;
