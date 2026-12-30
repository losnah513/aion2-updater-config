(function(){
  'use strict';

  const API_VERSION=2.6;
  const SCHEMA_VERSION=554;
  const SLOT_CLASS_CODES=Object.freeze(['ALL','TEMPLAR','GLADIATOR','ASSASSIN','RANGER','SORCERER','ELEMENTALIST','CLERIC','CHANTER','FIGHTER']);
  const CLASS_ICON_MAP=Object.freeze({'수호성':'templar','검성':'gladiator','살성':'assassin','궁성':'ranger','마도성':'sorcerer','정령성':'elementalist','치유성':'cleric','호법성':'chanter','권성':'fighter'});
  const CLASS_NAME_BY_CODE=Object.freeze({TEMPLAR:'수호성',GLADIATOR:'검성',ASSASSIN:'살성',RANGER:'궁성',SORCERER:'마도성',ELEMENTALIST:'정령성',CLERIC:'치유성',CHANTER:'호법성',FIGHTER:'권성'});
  const POWER_ICON_URL='https://assets.playnccdn.com/static-aion2/characters/img/info/profile_power_icon_pc.png';
  const BACKGROUND_CHECK_INTERVAL=60000;
  const ALT_DETAIL_IDLE_MS=5000;
  const DIFFICULTY_LABELS=Object.freeze({EASY:'쉬움',NORMAL:'보통',HARD:'어려움'});
  let requestSequence=0;
  let monthRequestSequence=0;
  let bootstrapData=null;
  let pendingBootstrapData=null;
  let currentBootstrapFingerprint='';
  let currentRevisionKey='';
  const bootstrapCache=new Map();
  let backgroundCheckActive=false;
  let monthData=null;
  let monthError='';
  let calendarMonthData=null;
  let calendarMonthError='';
  let selectedSanctuary='';
  let sanctuaryMasterData=null;
  let selectedMonth=new Date(Date.now()+9*60*60*1000).toISOString().slice(0,7);
  let selectedWeekStart='';
  let operationLayer=null;
  let operationOpener=null;
  let bossRoleSession=null;
  let forceOverviewLayer=null;
  let forceOverviewOpener=null;
  let forceOverviewTeamId=0;
  let forceOverviewForceId=0;
  let forceCarouselResizeBound=false;
  let forceCarouselResizeFrame=0;
  let altTooltipSequence=0;
  const altDetailIdleTimers=new WeakMap();
  let deepLinkApplied=false;
  let currentAuthProjection='';

  const byId=id=>document.getElementById(id);
  const value=value=>String(value??'').trim();
  const integer=input=>Number.isSafeInteger(Number(input))?Number(input):0;
  const escapeHtml=input=>String(input??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const normalizeDifficulty=input=>DIFFICULTY_LABELS[value(input||'NORMAL').toUpperCase()]?value(input||'NORMAL').toUpperCase():'NORMAL';
  function classIconFor(className){const key=CLASS_ICON_MAP[value(className).replace(/[\s\u200B-\u200D\uFEFF]+/g,'').replace(/[\[(（].*?[\])）]\s*$/g,'')];return key?'/assets/images/classes/class_icon_'+key+'.png':'';}

  function contractSupported(data){
    const api=Number(data?.apiVersion),schema=Number(data?.schemaVersion);
    return api===API_VERSION&&schema===SCHEMA_VERSION||api===2.5&&schema===480||api===2.4&&schema===458||api===2.3&&schema===457||api===2.2&&(schema===454||schema===453||schema===452)||api===2.1&&schema===451||api===2&&schema===450||api===1.9&&schema===449||api===1.8&&schema===446;
  }
  function combatPowerValue(input){const power=Number(input);return Number.isFinite(power)&&power>0?Math.round(power):0;}
  function itemLevelValue(input){const level=Number(input);return Number.isFinite(level)&&level>0?Math.round(level):0;}
  function formatCombatPower(input){const power=combatPowerValue(input);return power?(power>=1000000?(power/1000000).toFixed(3)+'M':(power/1000).toFixed(1)+'K'):'—';}
  function combatPowerMarkup(input,prefix=''){return '<span class="sanctuary-management-power-value" title="전투력 '+escapeHtml(formatCombatPower(input))+'">'+(prefix?'<span>'+escapeHtml(prefix)+'</span>':'')+'<img src="'+POWER_ICON_URL+'" alt="전투력"><b>'+escapeHtml(formatCombatPower(input))+'</b></span>';}
  function validateCombatPower(item){
    const source=item&&typeof item==='object'&&!Array.isArray(item)?item:{};
    const power={average:combatPowerValue(source.average),total:combatPowerValue(source.total),knownCount:integer(source.knownCount),occupiedCount:integer(source.occupiedCount),unknownCount:integer(source.unknownCount)};
    if(power.knownCount<0||power.occupiedCount<0||power.unknownCount<0||power.knownCount+power.unknownCount!==power.occupiedCount)throw new Error('성역 관리 전투력 집계가 올바르지 않습니다.');
    return power;
  }
  function validateRequirements(item,capacity){
    const source=item&&typeof item==='object'&&!Array.isArray(item)?item:{};
    const rules=(Array.isArray(source.rules)?source.rules:[]).map(rule=>({
      compositionRuleId:integer(rule?.compositionRuleId),scopeType:value(rule?.scopeType).toUpperCase(),ruleType:value(rule?.ruleType).toUpperCase(),
      minimumCount:integer(rule?.minimumCount),powerThreshold:combatPowerValue(rule?.powerThreshold),itemLevelThreshold:itemLevelValue(rule?.itemLevelThreshold),matchingCount:integer(rule?.matchingCount),
      satisfied:rule?.satisfied===true,message:value(rule?.message)
    }));
    if(rules.some(rule=>!['FORCE','PARTY'].includes(rule.scopeType)||!['MAIN_MIN','POWER_MIN','ITEM_LEVEL_MIN'].includes(rule.ruleType)||rule.minimumCount<1||rule.minimumCount>capacity||rule.matchingCount<0||rule.matchingCount>capacity||rule.satisfied!==(rule.matchingCount>=rule.minimumCount)||rule.ruleType==='POWER_MIN'&&(!rule.powerThreshold||rule.itemLevelThreshold)||rule.ruleType==='ITEM_LEVEL_MIN'&&(!rule.itemLevelThreshold||rule.powerThreshold)||rule.ruleType==='MAIN_MIN'&&(rule.powerThreshold||rule.itemLevelThreshold)))throw new Error('성역 관리 포스 구성 조건이 올바르지 않습니다.');
    const unsatisfiedCount=rules.filter(rule=>!rule.satisfied).length;
    const result={satisfied:unsatisfiedCount===0,ruleCount:rules.length,unsatisfiedCount,rules};
    if(source.ruleCount!=null&&integer(source.ruleCount)!==result.ruleCount||source.unsatisfiedCount!=null&&integer(source.unsatisfiedCount)!==result.unsatisfiedCount||source.satisfied!=null&&(source.satisfied===true)!==result.satisfied)throw new Error('성역 관리 포스 구성 조건 집계가 올바르지 않습니다.');
    return result;
  }

  function validateSlot(item){
    if(!item||typeof item!=='object'||Array.isArray(item))throw new Error('성역 관리 슬롯 데이터가 올바르지 않습니다.');
    const occupied=item.occupied===true;
    const assignmentKind=value(item.assignmentKind||'ACTUAL_CHARACTER').toUpperCase();
    const requiredClassCode=value(item.requiredClassCode||'ALL').toUpperCase();
    const placementLocked=item.placementLocked===true;
    const character=item.character&&typeof item.character==='object'&&!Array.isArray(item.character)?Object.assign({},item.character,{power:combatPowerValue(item.character.power??item.character.latestPveCombatPower??item.character.latest_pve_combat_power),itemLevel:itemLevelValue(item.character.itemLevel??item.character.latestPveItemLevel??item.character.latest_pve_item_level)}):null;
    if(character)character.bossRoles=(character.isTemporaryGuest?character.bossRoles:item.bossRoles)||{boss1:null,boss2:[]};
    if(character?.isRandomAlt===true){character.randomClassCode=requiredClassCode;character.className=CLASS_NAME_BY_CODE[requiredClassCode]||'';}
    if(occupied!==Boolean(character))throw new Error('성역 관리 슬롯 점유 상태가 일치하지 않습니다.');
    const slot=Object.assign({},item,{
      slotId:integer(item.slotId),
      slotNo:integer(item.slotNo),
      revision:integer(item.revision),
      assignmentKind,
      requiredClassCode,
      requiredClassName:value(item.requiredClassName),
      placementLocked,
      occupied,
      character
    });
    const actualValid=assignmentKind==='ACTUAL_CHARACTER'&&(!occupied||integer(character?.characterId)>0&&value(character?.name));
    const randomValid=assignmentKind==='RANDOM_ALT'&&occupied&&integer(character?.mainCharacterId)>0&&value(character?.name)&&character?.isRandomAlt===true;
    const guestValid=assignmentKind==='TEAM_GUEST'&&occupied&&character?.isTemporaryGuest===true&&/^[0-9a-f-]{36}$/i.test(value(character.guestId))&&value(character.name);
    if(slot.slotId<1||slot.slotNo<1||slot.revision<1||!SLOT_CLASS_CODES.includes(requiredClassCode)||!['ACTUAL_CHARACTER','RANDOM_ALT','TEAM_GUEST'].includes(assignmentKind)||!(actualValid||randomValid||guestValid)||placementLocked&&!occupied){
      throw new Error('성역 관리 슬롯 식별 정보가 올바르지 않습니다.');
    }
    return slot;
  }

  function validateParty(item){
    if(!item||typeof item!=='object'||Array.isArray(item)||!Array.isArray(item.slots)||item.slots.length!==5){
      throw new Error('성역 관리 파티 슬롯 데이터가 올바르지 않습니다.');
    }
    const slots=item.slots.map(validateSlot).sort((left,right)=>left.slotNo-right.slotNo);
    if(slots.some((slot,index)=>slot.slotNo!==index+1))throw new Error('성역 관리 파티 슬롯 순서가 올바르지 않습니다.');
    const party=Object.assign({},item,{
      partyId:integer(item.partyId),
      partyNo:integer(item.partyNo),
      capacity:integer(item.capacity),
      occupiedCount:integer(item.occupiedCount),
      vacancyCount:integer(item.vacancyCount),
      combatPower:validateCombatPower(item.combatPower),
      requirements:validateRequirements(item.requirements,5),
      slots
    });
    const occupiedCount=slots.filter(slot=>slot.occupied).length;
    if(party.partyId<1||party.capacity!==5||party.occupiedCount!==occupiedCount||party.vacancyCount!==party.capacity-occupiedCount){
      throw new Error('성역 관리 파티 인원 집계가 올바르지 않습니다.');
    }
    return party;
  }

  function validateCreatorCandidate(item){
    if(!item||typeof item!=='object'||Array.isArray(item))throw new Error('성역 관리 생성자 캐릭터 후보가 올바르지 않습니다.');
    const candidate=Object.assign({},item,{
      characterId:integer(item.characterId),
      serverId:integer(item.serverId),
      mainCharacterId:integer(item.mainCharacterId),
      characterName:value(item.characterName),
      serverName:value(item.serverName),
      className:value(item.className),
      profileImageUrl:value(item.profileImageUrl),
      relation:value(item.relation).toUpperCase(),
      isMain:item.isMain===true,
      ownerMemberId:integer(item.ownerMemberId)
      ,power:combatPowerValue(item.power??item.latestPveCombatPower??item.latest_pve_combat_power)
      ,itemLevel:itemLevelValue(item.itemLevel??item.latestPveItemLevel??item.latest_pve_item_level)
    });
    if(candidate.characterId<1||candidate.serverId<1||candidate.mainCharacterId<1||!candidate.characterName||!candidate.serverName||!['MAIN','ALT'].includes(candidate.relation)||candidate.isMain!==(candidate.relation==='MAIN')){
      throw new Error('성역 관리 생성자 캐릭터 후보 식별 정보가 올바르지 않습니다.');
    }
    return candidate;
  }

  function validateSupportCharacter(item){
    if(!item||typeof item!=='object'||Array.isArray(item))throw new Error('지원 캐릭터 데이터가 올바르지 않습니다.');
    const character=Object.assign({},item,{
      characterId:integer(item.characterId),mainCharacterId:integer(item.mainCharacterId),serverId:integer(item.serverId),
      characterName:value(item.characterName),serverName:value(item.serverName),className:value(item.className),
      profileImageUrl:value(item.profileImageUrl),relation:value(item.relation).toUpperCase(),isMain:item.isMain===true,
      classCode:value(item.classCode).toUpperCase(),
      availableForceIds:Array.isArray(item.availableForceIds)?item.availableForceIds.map(integer).filter(id=>id>0):[],
      disabledCode:value(item.disabledCode),disabledMessage:value(item.disabledMessage),
      conflicts:Array.isArray(item.conflicts)?item.conflicts.filter(conflict=>conflict&&typeof conflict==='object'):[],
      power:combatPowerValue(item.power??item.latestPveCombatPower??item.latest_pve_combat_power),
      itemLevel:itemLevelValue(item.itemLevel??item.latestPveItemLevel??item.latest_pve_item_level)
    });
    if(character.characterId<1||character.mainCharacterId<1||character.serverId<1||!character.characterName||!character.serverName||!['MAIN','ALT'].includes(character.relation))throw new Error('지원 캐릭터 식별 정보가 올바르지 않습니다.');
    if(new Set(character.availableForceIds).size!==character.availableForceIds.length)throw new Error('지원 가능한 포스 정보가 중복되었습니다.');
    return character;
  }

  function validateRandomSupportCharacter(item){
    if(!item||typeof item!=='object'||Array.isArray(item))return null;
    const candidate=Object.assign({},item,{
      assignmentKind:'RANDOM_ALT',characterId:integer(item.characterId),mainCharacterId:integer(item.mainCharacterId),
      serverId:integer(item.serverId),characterName:value(item.characterName),serverName:value(item.serverName),
      relation:'RANDOM_ALT',isMain:false,isRandomAlt:true,eligibleAltCount:integer(item.eligibleAltCount),
      availableForceIds:Array.isArray(item.availableForceIds)?item.availableForceIds.map(integer).filter(id=>id>0):[]
    });
    if(candidate.mainCharacterId<1||candidate.serverId<1||!candidate.characterName||!candidate.serverName||candidate.eligibleAltCount<1||new Set(candidate.availableForceIds).size!==candidate.availableForceIds.length)throw new Error('랜덤 부캐 지원 후보가 올바르지 않습니다.');
    return candidate;
  }

  function validateSupportBatch(item){
    if(!item||typeof item!=='object'||Array.isArray(item)||!Array.isArray(item.items))throw new Error('지원 요청 데이터가 올바르지 않습니다.');
    const items=item.items.map(entry=>Object.assign({},entry,{
      supportItemId:integer(entry.supportItemId),forceId:integer(entry.forceId),forceNo:integer(entry.forceNo),characterId:integer(entry.characterId),
      characterName:value(entry.characterName),serverName:value(entry.serverName),className:value(entry.className),status:value(entry.status).toUpperCase(),
      resultCode:value(entry.resultCode),resultMessage:value(entry.resultMessage)
    }));
    if(items.some(entry=>entry.supportItemId<1||entry.forceId<1||entry.forceNo<1||entry.characterId<1||!entry.characterName||!['PENDING','APPLIED','REJECTED','CANCELLED'].includes(entry.status)))throw new Error('지원 요청 항목 식별 정보가 올바르지 않습니다.');
    return Object.assign({},item,{
      supportBatchId:integer(item.supportBatchId),teamId:integer(item.teamId),requesterMemberId:integer(item.requesterMemberId),requesterName:value(item.requesterName),
      status:value(item.status).toUpperCase(),itemCount:integer(item.itemCount),appliedCount:integer(item.appliedCount),pendingCount:integer(item.pendingCount),
      rejectedCount:integer(item.rejectedCount),cancelledCount:integer(item.cancelledCount),decisionNote:value(item.decisionNote),items
    });
  }

  function validateForce(item,options={}){
    if(!item||typeof item!=='object'||Array.isArray(item)||!Array.isArray(item.parties)||item.parties.length!==2){
      throw new Error('성역 관리 포스 파티 데이터가 올바르지 않습니다.');
    }
    const parties=item.parties.map(validateParty).sort((left,right)=>left.partyNo-right.partyNo);
    if(parties.some((party,index)=>party.partyNo!==index+1))throw new Error('성역 관리 포스 파티 순서가 올바르지 않습니다.');
    const force=Object.assign({},item,{
      forceId:integer(item.forceId),
      forceNo:integer(item.forceNo),
      capacity:integer(item.capacity),
      revision:integer(item.revision),
      occupiedCount:integer(item.occupiedCount),
      vacancyCount:integer(item.vacancyCount),
      creatorMemberId:integer(item.creatorMemberId),
      creatorOwnerResolved:item.creatorOwnerResolved===true,
      creatorAlreadyAssigned:item.creatorAlreadyAssigned===true,
      creatorCandidateCode:value(item.creatorCandidateCode),
      creatorCandidateCount:integer(item.creatorCandidateCount),
      creatorCandidates:Array.isArray(item.creatorCandidates)?item.creatorCandidates.map(validateCreatorCandidate):[],
      viewerAlreadyAssigned:item.viewerAlreadyAssigned===true,
      viewerPending:item.viewerPending===true,
      canSupport:item.canSupport===true,
      supportDisabledCode:value(item.supportDisabledCode),
      supportDisabledMessage:value(item.supportDisabledMessage),
      difficulty:value(item.difficulty||options.teamDifficulty||'NORMAL').toUpperCase(),
      minimumCombatPower:combatPowerValue(item.minimumCombatPower),
      minimumItemLevel:item.minimumItemLevel==null?null:itemLevelValue(item.minimumItemLevel),
      combatPower:validateCombatPower(item.combatPower),
      requirements:validateRequirements(item.requirements,10),
      parties
    });
    const occupiedCount=parties.reduce((sum,party)=>sum+party.occupiedCount,0);
    const candidateIds=new Set(force.creatorCandidates.map(candidate=>candidate.characterId));
    const publicRead=options.publicRead===true;
    if(!['EASY','NORMAL','HARD'].includes(force.difficulty)||force.forceId<1||force.capacity!==10||force.revision<1||force.occupiedCount!==occupiedCount||force.vacancyCount!==force.capacity-occupiedCount||(!publicRead&&force.creatorMemberId<1)||force.creatorCandidateCount!==force.creatorCandidates.length||candidateIds.size!==force.creatorCandidates.length||(!force.creatorOwnerResolved&&force.creatorCandidates.length)||(force.creatorAlreadyAssigned&&force.creatorCandidates.length)){
      throw new Error('성역 관리 포스 인원 집계가 올바르지 않습니다.');
    }
    return force;
  }

  function validateTeam(item,options={}){
    if(!item||typeof item!=='object'||Array.isArray(item)||!Array.isArray(item.forces))throw new Error('성역 관리 팀 편성 데이터가 올바르지 않습니다.');
    const teamDifficulty=value(item.difficulty||'NORMAL').toUpperCase();
    const forces=item.forces.map(force=>validateForce(force,Object.assign({},options,{teamDifficulty}))).sort((left,right)=>left.forceNo-right.forceNo);
    if(forces.length<1||forces.length>9||forces.some((force,index)=>force.forceNo!==index+1))throw new Error('성역 관리 포스 순서가 올바르지 않습니다.');
    const team=Object.assign({},item,{
      schedule:item.schedule&&typeof item.schedule==='object'&&!Array.isArray(item.schedule)?Object.assign({},item.schedule):null,
      forceCount:integer(item.forceCount),
      slotCount:integer(item.slotCount),
      occupiedCount:integer(item.occupiedCount),
      vacancyCount:integer(item.vacancyCount),
      forces,
      difficulty:teamDifficulty,
      minimumCombatPower:combatPowerValue(item.minimumCombatPower),
      minimumItemLevel:item.minimumItemLevel==null?null:itemLevelValue(item.minimumItemLevel),
      supportCharacters:item.supportCharacters&&typeof item.supportCharacters==='object'&&!Array.isArray(item.supportCharacters)?{
        ownerResolved:item.supportCharacters.ownerResolved===true,
        code:value(item.supportCharacters.code),
        candidateCount:integer(item.supportCharacters.candidateCount),
        minimumItemLevel:item.supportCharacters.minimumItemLevel==null?null:itemLevelValue(item.supportCharacters.minimumItemLevel),
        characters:Array.isArray(item.supportCharacters.characters)?item.supportCharacters.characters.map(validateSupportCharacter):[],
        randomAltCandidate:validateRandomSupportCharacter(item.supportCharacters.randomAltCandidate)
      }:{ownerResolved:false,code:'MISSING',candidateCount:0,minimumItemLevel:null,characters:[],randomAltCandidate:null},
      supportBatches:Array.isArray(item.supportBatches)?item.supportBatches.map(validateSupportBatch):[],
      canEdit:item.capabilities?.canEditInfo===true||item.capabilities?.canEditRoster===true,
      canEditInfo:item.capabilities?.canEditInfo===true,
      canEditRoster:item.capabilities?.canEditRoster===true,
      canManageSchedule:item.capabilities?.canManageSchedule===true,
      canDecideSupport:item.capabilities?.canDecideSupport===true,
      canArchive:item.capabilities?.canArchive===true,
      scheduleEditScopes:Array.isArray(item.scheduleEditScopes)?item.scheduleEditScopes.map(value):[]
    });
    const slotCount=forces.reduce((sum,force)=>sum+force.capacity,0);
    const occupiedCount=forces.reduce((sum,force)=>sum+force.occupiedCount,0);
    if(!['NORMAL','HARD'].includes(team.difficulty)||team.forceCount!==forces.length||team.slotCount!==slotCount||team.occupiedCount!==occupiedCount||team.vacancyCount!==slotCount-occupiedCount||team.supportCharacters.candidateCount!==team.supportCharacters.characters.length){
      throw new Error('성역 관리 팀 인원 집계가 올바르지 않습니다.');
    }
    return team;
  }

  function validateBootstrap(data){
    if(!data||typeof data!=='object'||Array.isArray(data))throw new Error('성역 관리 Server 응답이 올바르지 않습니다.');
    if(!contractSupported(data)){
      throw new Error('성역 관리 Server 계약 버전이 일치하지 않습니다.');
    }
    if(!Array.isArray(data.sanctuaries)||!Array.isArray(data.teams))throw new Error('성역 관리 Server 데이터 형식이 올바르지 않습니다.');
    const publicRead=data.publicRead===true;
    const sourceRollout=data.rollout&&typeof data.rollout==='object'&&!Array.isArray(data.rollout)?data.rollout:{};
    const rollout={
      mode:value(sourceRollout.mode).toUpperCase(),
      globalWriteEnabled:sourceRollout.globalWriteEnabled===true,
      effectiveWriteEnabled:sourceRollout.effectiveWriteEnabled===true,
      pilotApproved:sourceRollout.pilotApproved===true,
      pilotApprovedAt:value(sourceRollout.pilotApprovedAt),
      pilotExpiresAt:value(sourceRollout.pilotExpiresAt),
      reasonCode:value(sourceRollout.reasonCode),
      message:value(sourceRollout.message)
    };
    if(!['CLOSED','PILOT','OPEN'].includes(rollout.mode)||rollout.effectiveWriteEnabled!==(data.writeEnabled===true)){
      throw new Error('성역 관리 시험 운영 상태가 Server 쓰기 권한과 일치하지 않습니다.');
    }
    const sourceTransition=data.transitionReview&&typeof data.transitionReview==='object'&&!Array.isArray(data.transitionReview)?data.transitionReview:{};
    const transitionReview={
      canReview:sourceTransition.canReview===true,
      canApprove:sourceTransition.canApprove===true,
      approved:sourceTransition.approved===true,
      executed:sourceTransition.executed===true,
      completed:sourceTransition.completed===true,
      runId:sourceTransition.runId==null?null:integer(sourceTransition.runId),
      stage7State:value(sourceTransition.stage7State),
      scopeHash:value(sourceTransition.scopeHash),
      unresolvedCount:integer(sourceTransition.unresolvedCount)
    };
    if(transitionReview.canReview&&(!/^[0-9a-f]{64}$/.test(transitionReview.scopeHash)||transitionReview.unresolvedCount<0)){
      throw new Error('성역 관리 전환 검수 상태가 올바르지 않습니다.');
    }
    if(transitionReview.completed&&transitionReview.stage7State!=='COMPLETE'){
      throw new Error('성역 관리 전환 완료 상태가 Server 응답과 일치하지 않습니다.');
    }
    const composerSource=data.composerCharacters&&typeof data.composerCharacters==='object'&&!Array.isArray(data.composerCharacters)?data.composerCharacters:{};
    const composerCharacters={
      ownerResolved:composerSource.ownerResolved===true,
      code:value(composerSource.code)||'MISSING',
      candidateCount:integer(composerSource.candidateCount),
      characters:Array.isArray(composerSource.characters)?composerSource.characters.map(validateCreatorCandidate):[]
    };
    if(composerCharacters.candidateCount!==composerCharacters.characters.length||new Set(composerCharacters.characters.map(item=>item.characterId)).size!==composerCharacters.characters.length)throw new Error('팀 편성용 내 캐릭터 목록이 올바르지 않습니다.');
    return {
      apiVersion:Number(data.apiVersion),
      schemaVersion:Number(data.schemaVersion),
      serverTime:value(data.serverTime),
      publicRead,
      readEnabled:data.readEnabled===true,
      writeEnabled:data.writeEnabled===true,
      globalWriteEnabled:data.globalWriteEnabled===true,
      rollout,
      transitionReview,
      actor:data.actor&&typeof data.actor==='object'?data.actor:{},
      composerCharacters,
      selectedSanctuaryId:integer(data.selectedSanctuaryId),
      selectedSanctuaryCode:value(data.selectedSanctuaryCode),
      revisionKey:value(data.revisionKey),
      entryCatalog:Array.isArray(data.entryCatalog)?data.entryCatalog:[],
      sanctuaries:data.sanctuaries.filter(item=>item&&typeof item==='object'),
      teams:data.teams.filter(item=>item&&typeof item==='object').map(item=>validateTeam(item,{publicRead}))
    };
  }

  function validateCharacterCard(item){
    if(!item||typeof item!=='object'||Array.isArray(item))throw new Error('캐릭터 조회 결과가 올바르지 않습니다.');
    const card=Object.assign({},item,{
      characterId:integer(item.characterId),serverId:integer(item.serverId),raceId:integer(item.raceId),
      mainCharacterId:integer(item.mainCharacterId),ownerMemberId:integer(item.ownerMemberId),
      characterName:value(item.characterName),serverName:value(item.serverName),className:value(item.className),
      legionName:value(item.legionName),profileImageUrl:value(item.profileImageUrl),relation:value(item.relation).toUpperCase(),
      familyRelation:value(item.familyRelation||(item.isMain===true||integer(item.mainCharacterId)===integer(item.characterId)?'MAIN':value(item.relation).toUpperCase()==='ALT'?'ALT':'MAIN')).toUpperCase(),membershipRelation:value(item.membershipRelation||item.relation).toUpperCase(),isMain:item.isMain===true,
      isOperationalLegion:item.isOperationalLegion===true,
      canSelectAlts:item.canSelectAlts===true,
      power:combatPowerValue(item.power??item.latestPveCombatPower??item.latest_pve_combat_power),
      itemLevel:itemLevelValue(item.itemLevel??item.latestPveItemLevel??item.latest_pve_item_level)
    });
    if((card.characterId<1&&!(card.isTemporaryGuest===true&&/^[0-9a-f-]{36}$/i.test(value(card.guestId))))||card.serverId<1||!card.characterName||!card.serverName||!['MAIN','ALT','GUEST'].includes(card.relation)||!['MAIN','ALT'].includes(card.familyRelation)||!['MAIN','ALT','GUEST'].includes(card.membershipRelation))throw new Error('캐릭터 조회 식별 정보가 올바르지 않습니다.');
    return card;
  }

  function validateOfficialCandidate(source){
    if(!source||typeof source!=='object'||Array.isArray(source))throw new Error('공식 캐릭터 조회 결과가 올바르지 않습니다.');
    const candidate=Object.assign({},source,{
      candidateId:value(source.candidateId),characterName:value(source.characterName),serverId:integer(source.serverId),raceId:integer(source.raceId),
      serverName:value(source.serverName),className:value(source.className),legionName:value(source.legionName),profileImageUrl:value(source.profileImageUrl),
      isOperationalLegion:source.isOperationalLegion===true,
      membershipRelation:value(source.membershipRelation).toUpperCase(),
      allowedRelations:Array.isArray(source.allowedRelations)?source.allowedRelations.map(item=>value(item).toUpperCase()):[],
      power:combatPowerValue(source.power??source.pveCombatPower),
      itemLevel:itemLevelValue(source.itemLevel??source.pveItemLevel)
    });
    if(!candidate.candidateId||candidate.serverId<1||!candidate.characterName||!candidate.serverName||!candidate.allowedRelations.length||candidate.allowedRelations.some(item=>!['MAIN','ALT','GUEST'].includes(item)))throw new Error('공식 캐릭터 관계 정보가 올바르지 않습니다.');
    return candidate;
  }

  function validateCharacterSearch(data){
    if(!data||typeof data!=='object'||data.ok!==true||!contractSupported(data))throw new Error(value(data?.message)||'캐릭터 검색 Server 계약이 올바르지 않습니다.');
    if(value(data.source)==='CHARACTER_MASTER')return Object.assign({},data,{character:validateCharacterCard(data.character)});
    if(value(data.source)!=='OFFICIAL')throw new Error('공식 캐릭터 조회 결과가 올바르지 않습니다.');
    const candidate=validateOfficialCandidate(data.candidate);
    return Object.assign({},data,{candidate});
  }

  function validateLeaseStatus(data){
    if(!data||typeof data!=='object'||data.ok!==true||!contractSupported(data)||!Array.isArray(data.states))throw new Error(value(data?.message)||'편집 상태 Server 계약이 올바르지 않습니다.');
    const states=data.states.map(item=>({teamId:integer(item?.teamId),active:item?.active===true,ownedByViewer:item?.ownedByViewer===true,lockedByOther:item?.lockedByOther===true,canEdit:item?.canEdit===true,expiresAt:value(item?.expiresAt)}));
    if(states.some(item=>item.teamId<1||item.lockedByOther&&(!item.active||item.ownedByViewer)))throw new Error('편집 상태 정보가 올바르지 않습니다.');
    return Object.assign({},data,{states});
  }

  function validateSlotCharacterSearch(data){
    if(!data||typeof data!=='object'||data.ok!==true||!contractSupported(data)||!Array.isArray(data.results))throw new Error(value(data?.message)||'전체 서버 캐릭터 조회 계약이 올바르지 않습니다.');
    const results=data.results.map(item=>{
      const kind=value(item?.kind).toUpperCase();
      if(kind==='CHARACTER_MASTER')return {kind,character:validateCharacterCard(item.character)};
      if(kind==='OFFICIAL')return {kind,candidate:validateOfficialCandidate(item.candidate)};
      throw new Error('전체 서버 캐릭터 조회 항목이 올바르지 않습니다.');
    });
    return Object.assign({},data,{results});
  }

  function validateLinkedAlts(data){
    if(!data||typeof data!=='object'||data.ok!==true||!contractSupported(data)||!data.mainCharacter||typeof data.mainCharacter!=='object'||!Array.isArray(data.characters))throw new Error(value(data?.message)||'연결된 부캐 목록이 올바르지 않습니다.');
    const main={characterId:integer(data.mainCharacter.characterId),characterName:value(data.mainCharacter.characterName),serverId:integer(data.mainCharacter.serverId),serverName:value(data.mainCharacter.serverName),ownerMemberId:integer(data.mainCharacter.ownerMemberId)};
    if(main.characterId<1||!main.characterName)throw new Error('연결된 본캐 식별 정보가 올바르지 않습니다.');
    const characters=data.characters.map(validateCharacterCard);
    const random=data.randomCandidate?Object.assign({},data.randomCandidate, {assignmentKind:'RANDOM_ALT',mainCharacterId:integer(data.randomCandidate?.mainCharacterId),ownerMemberId:integer(data.randomCandidate?.ownerMemberId),characterName:value(data.randomCandidate?.characterName),serverId:integer(data.randomCandidate?.serverId),serverName:value(data.randomCandidate?.serverName),relation:'ALT',isMain:false,isRandomAlt:true,power:0,itemLevel:0}):null;
    if(random&&(random.mainCharacterId!==main.characterId||random.ownerMemberId!==main.ownerMemberId||!random.characterName))throw new Error('랜덤 부캐 후보 정보가 올바르지 않습니다.');
    return Object.assign({},data,{mainCharacter:main,randomCandidate:random,characters});
  }

  const ServerAdapter=Object.freeze({
    kind:'SERVER_ONLY',
    apiVersion:API_VERSION,
    schemaVersion:SCHEMA_VERSION,
    async bootstrap(sanctuaryCode=''){
      const api=window.KinojoSupabase;
      if(!api||typeof api.getSanctuaryManagementBootstrap!=='function')throw new Error('성역 관리 Server 어댑터를 불러오지 못했습니다.');
      return validateBootstrap(await api.getSanctuaryManagementBootstrap(value(sanctuaryCode)));
    },
    async revision(sanctuaryCode=''){
      const api=window.KinojoSupabase;
      if(!api||typeof api.getSanctuaryManagementRevision!=='function')throw new Error('성역 관리 변경 확인 어댑터를 불러오지 못했습니다.');
      const result=await api.getSanctuaryManagementRevision(value(sanctuaryCode));
      if(!result||typeof result!=='object'||result.ok!==true||!contractSupported(result)||!value(result.revisionKey))throw new Error(value(result?.message)||'성역 관리 변경 확인 계약이 올바르지 않습니다.');
      return {revisionKey:value(result.revisionKey),sanctuaryCode:value(result.sanctuaryCode),serverTime:value(result.serverTime)};
    },
    async month(month){
      const api=window.KinojoSupabase;
      if(!api||typeof api.getSanctuaryManagementMonth!=='function')throw new Error('월간 일정 Server 어댑터를 불러오지 못했습니다.');
      const result=await api.getSanctuaryManagementMonth(value(month));
      if(!result||typeof result!=='object'||result.ok!==true||!contractSupported(result)||!Array.isArray(result.occurrences)||!Array.isArray(result.weekStarts))throw new Error(value(result?.message)||'월간 일정 Server 계약이 올바르지 않습니다.');
      return Object.assign({},result,{month:value(result.month),rangeStart:value(result.rangeStart),rangeEnd:value(result.rangeEnd),weekStarts:result.weekStarts.map(value),occurrences:result.occurrences.filter(item=>item&&typeof item==='object')});
    },
    async transitionReport(month){
      const api=window.KinojoSupabase;
      if(!api||typeof api.getSanctuaryManagementTransitionReport!=='function')throw new Error('전환 검수 Server 어댑터를 불러오지 못했습니다.');
      const result=await api.getSanctuaryManagementTransitionReport(value(month));
      if(!result||typeof result!=='object'||result.ok!==true||!contractSupported(result)||!result.targets||typeof result.targets!=='object'||!Array.isArray(result.evidence)||!result.operations||typeof result.operations!=='object'||!/^[0-9a-f]{64}$/.test(value(result.scopeHash))){
        throw new Error(value(result?.message)||'전환 검수 Server 계약이 올바르지 않습니다.');
      }
      return result;
    },
    async approveTransition(month,report,confirmation){
      const api=window.KinojoSupabase;
      if(!api||typeof api.approveSanctuaryManagementTransition!=='function')throw new Error('전환 승인 Server 어댑터를 불러오지 못했습니다.');
      const result=await api.approveSanctuaryManagementTransition(value(month),value(report?.scopeHash),report?.targets,value(confirmation));
      if(!result||typeof result!=='object'||result.ok!==true||result.approved!==true||!contractSupported(result))throw new Error(value(result?.message)||'전환 범위를 승인하지 못했습니다.');
      return result;
    },
    async command(command,payload,expectedRevision=null,requestKey=''){
      const api=window.KinojoSupabase;
      if(!api||typeof api.runSanctuaryManagementCommand!=='function')throw new Error('성역 관리 Server 명령 어댑터를 불러오지 못했습니다.');
      const result=await api.runSanctuaryManagementCommand(command,payload,expectedRevision,requestKey);
      if(!result||typeof result!=='object'||result.ok!==true)throw new Error(value(result?.message)||'성역 팀 초안을 저장하지 못했습니다.');
      return result;
    },
    async archivePreview(teamId){
      const api=window.KinojoSupabase;
      if(!api||typeof api.getSanctuaryManagementArchivePreview!=='function')throw new Error('팀 해산 영향 Server 어댑터를 불러오지 못했습니다.');
      const result=await api.getSanctuaryManagementArchivePreview(Number(teamId));
      if(!result||result.ok!==true||!contractSupported(result))throw new Error(value(result?.message)||'팀 해산 영향을 확인하지 못했습니다.');
      return result;
    },
    async searchCharacter(teamId,query){
      const api=window.KinojoSupabase;
      if(!api||typeof api.searchSanctuaryManagementCharacter!=='function')throw new Error('캐릭터 검색 Server 어댑터를 불러오지 못했습니다.');
      return validateCharacterSearch(await api.searchSanctuaryManagementCharacter(Number(teamId),value(query)));
    },
    async registerCharacter(teamId,candidateId,relationType,mainCharacterId,mainCandidateId,listSyncEnabled,requestKey){
      const api=window.KinojoSupabase;
      if(!api||typeof api.registerSanctuaryManagementCharacter!=='function')throw new Error('캐릭터 관계 확정 Server 어댑터를 불러오지 못했습니다.');
      const result=await api.registerSanctuaryManagementCharacter(Number(teamId),value(candidateId),value(relationType),mainCharacterId==null?null:Number(mainCharacterId),value(mainCandidateId)||null,listSyncEnabled!==false,value(requestKey));
      if(!result||typeof result!=='object'||result.ok!==true)return Promise.reject(new Error(value(result?.message)||'캐릭터 관계를 확정하지 못했습니다.'));
      return Object.assign({},result,{character:validateCharacterCard(result.character)});
    },
    async retryCharacterList(registrationId){
      const api=window.KinojoSupabase;
      if(!api||typeof api.retrySanctuaryManagementCharacterList!=='function')throw new Error('List 반영 재시도 Server 어댑터를 불러오지 못했습니다.');
      const result=await api.retrySanctuaryManagementCharacterList(value(registrationId));
      if(!result||typeof result!=='object'||result.ok!==true||!result.listSync)return Promise.reject(new Error(value(result?.message)||'List 반영을 다시 시도하지 못했습니다.'));
      return result;
    },
    async leaseStatus(teamIds){
      const api=window.KinojoSupabase;
      if(!api||typeof api.getSanctuaryManagementLeaseStatus!=='function')throw new Error('편집 상태 Server 어댑터를 불러오지 못했습니다.');
      return validateLeaseStatus(await api.getSanctuaryManagementLeaseStatus(teamIds));
    },
    async searchSlotCharacters(teamId,query){
      const api=window.KinojoSupabase;
      if(!api||typeof api.searchSanctuaryManagementSlotCharacters!=='function')throw new Error('전체 서버 캐릭터 검색 어댑터를 불러오지 못했습니다.');
      return validateSlotCharacterSearch(await api.searchSanctuaryManagementSlotCharacters(Number(teamId),value(query)));
    }
  });
  window.KinojoSanctuaryManagementData=ServerAdapter;

  function authState(){
    const auth=window.KinojoAuth||{};
    const core=window.KinojoAuthSessionCore||{};
    const session=(typeof auth.getSession==='function'?auth.getSession():null)||(typeof core.getSession==='function'?core.getSession():null);
    const account=(typeof auth.getAccount==='function'?auth.getAccount():null)||(typeof core.getAccount==='function'?core.getAccount():null);
    const combined=Object.assign({},session||{},account||{});
    const loggedIn=Boolean(session&&value(session.token));
    const canEdit=loggedIn&&window.KinojoPermissions?.canEditSanctuary?.(combined)===true;
    const memberId=integer(combined.memberId||combined.member_id||combined.id||combined.userId||combined.user_id);
    const role=value(combined.role||combined.grade||combined.permission).toUpperCase();
    return {loggedIn,canEdit,projection:loggedIn?['MEMBER',memberId||'pending',role||'pending',canEdit?'edit':'read'].join(':'):'PUBLIC'};
  }

  function setAccess(state,title,message,action){
    const region=byId('sanctuaryManagementAccess');
    if(!region)return;
    const folded=state==='ready'||state==='rollout';
    region.hidden=folded;
    region.dataset.state=state;
    region.setAttribute('aria-busy',state==='loading'?'true':'false');
    byId('sanctuaryManagementAccessTitle').textContent=title;
    byId('sanctuaryManagementAccessMessage').textContent=message;
    const button=byId('sanctuaryManagementAccessAction');
    button.hidden=!action;
    button.textContent=action==='login'?'로그인':action==='back'?'성역으로 돌아가기':'다시 시도';
    button.dataset.action=action||'';
    const summary=byId('sanctuaryManagementConnectionCard');
    if(summary){
      summary.dataset.state=state;
      byId('sanctuaryManagementConnectionState').textContent=state==='ready'?'연결됨':state==='rollout'?'준비 중':'확인 중';
      const summaryTitle=byId('sanctuaryManagementConnectionTitle');
      const summaryMessage=byId('sanctuaryManagementConnectionMessage');
      summaryTitle.textContent=title;
      summaryTitle.title=title;
      summaryMessage.textContent=message;
      summaryMessage.title=message;
    }
  }

  function contractLabel(data){return 'API '+data.apiVersion+' · DB '+data.schemaVersion;}
  function sanctuaryKey(item){return value(item.code)||value(item.id);}
  function sanctuaryOrder(item,index=0){return integer(item?.displayOrder)||integer(item?.id)||index+1;}
  function sanctuaryLabel(item,index=0){return '성역 '+sanctuaryOrder(item,index);}
  function sanctuaryOfficialName(item){return value(item?.name);}
  function sanctuaryFullLabel(item,index=0){
    const short=sanctuaryLabel(item,index);const official=sanctuaryOfficialName(item);
    return official&&official.replace(/\s+/g,'')!==short.replace(/\s+/g,'')?short+' | '+official:short;
  }
  function sanctuaryForSelection(){return bootstrapData?.sanctuaries.find(item=>sanctuaryKey(item)===selectedSanctuary)||null;}
  function sanctuaryAsset(value){return window.KinojoSanctuaryAssets?.get?.(value)||null;}
  function sanctuaryMasterForSelection(){return sanctuaryMasterData?.items?.find(item=>sanctuaryKey(item)===selectedSanctuary)||null;}
  function safeHeroImage(input){const image=value(input);return image&&(image.startsWith('/')||image.startsWith('https://'))?image.replace(/["'()]/g,encodeURIComponent):'';}
  function renderSanctuaryBanner(){
    const item=sanctuaryForSelection();if(!item)return;
    const master=sanctuaryMasterForSelection()||{};
    const code=sanctuaryKey(item);const order=sanctuaryOrder(item);const asset=sanctuaryAsset(code)||{};
    const image=safeHeroImage(master.bannerImage||item.bannerImage||asset.background);
    const background=value(master.cardBackground||item.cardBackground);
    const bg=byId('sanctuaryManagementHeroBg');
    if(bg){
      bg.style.background='';bg.style.backgroundImage='';
      if(image)bg.style.backgroundImage='url("'+image+'")';
      else if(/^(radial-gradient|linear-gradient)\(/i.test(background)&&!/[;{}]/.test(background))bg.style.background=background;
    }
    const hero=byId('sanctuaryManagementHero');if(hero)hero.dataset.sanctuaryCode=code;
    byId('sanctuaryManagementHeroKicker').textContent='성역 '+order;
    byId('sanctuaryManagementTitle').textContent=sanctuaryOfficialName(item)||value(master.name)||sanctuaryLabel(item);
    if(workspace&&hero){
      hero.dataset.pageTitle=order+'성역 · '+byId('sanctuaryManagementTitle').textContent;
      document.title='KINOJO INFO - '+hero.dataset.pageTitle;
    }
    const boss=value(master.bossName||item.bossName||asset.bossName);
    byId('sanctuaryManagementHeroSub').textContent=boss?'Boss. '+boss+' · 성역 '+order:'성역 '+order+' · 팀·포스 운영 관리';
  }
  function acceptSanctuaryMaster(payload){if(!Array.isArray(payload?.items))return;sanctuaryMasterData=payload;if(bootstrapData)renderSanctuaryBanner();}

  function resolveInitialSelection(data){
    const requested=value(new URLSearchParams(location.search).get('id'));
    if(requested&&data.sanctuaries.some(item=>sanctuaryKey(item)===requested))return requested;
    return sanctuaryKey(data.sanctuaries[0]);
  }

  function syncLocation(){
    const url=new URL(location.href);
    if(selectedSanctuary)url.searchParams.set('id',selectedSanctuary);
    else url.searchParams.delete('id');
    history.replaceState(null,'',url.pathname+url.search+url.hash);
  }

  function renderScope(){
    const shell=byId('sanctuaryManagementScopeShell');
    const root=byId('sanctuaryManagementScope');
    root.replaceChildren();
    const items=bootstrapData.sanctuaries.map((item,index)=>({key:sanctuaryKey(item),short:workspace?sanctuaryOrder(item,index)+'성역':sanctuaryLabel(item,index),full:sanctuaryFullLabel(item,index)}));
    items.forEach(item=>{
      const button=document.createElement('button');
      button.type='button';
      button.dataset.sanctuaryScope=item.key;
      button.setAttribute('aria-pressed',item.key===selectedSanctuary?'true':'false');
      button.setAttribute('aria-label',item.full);
      button.title=item.full;
      const short=document.createElement('span');short.className='sanctuary-management-scope-short';short.textContent=item.short;
      const detail=document.createElement('span');detail.className='sanctuary-management-scope-detail';detail.setAttribute('aria-hidden','true');
      Array.from(item.full.slice(item.short.length)).forEach((character,index)=>{
        const glyph=document.createElement('span');glyph.className='sanctuary-management-scope-detail-char';glyph.textContent=character;glyph.style.setProperty('--scope-char-index',String(index));detail.appendChild(glyph);
      });
      button.append(short,detail);
      root.appendChild(button);
      requestAnimationFrame(()=>{
        const detailWidth=Math.min(260,detail.scrollWidth);
        detail.style.setProperty('--scope-detail-width',detailWidth+'px');
      });
    });
    shell.hidden=false;
    const statusShell=byId('sanctuaryManagementStatusShell');if(statusShell)statusShell.hidden=false;
  }

  function setFlagState(id,enabled){
    const target=byId(id);
    target.textContent=enabled?'활성':'준비 중';
    target.classList.toggle('is-on',enabled);
    target.classList.toggle('is-off',!enabled);
  }

  function renderWriteState(data){
    const target=byId('sanctuaryManagementWriteState');
    const meta=byId('sanctuaryManagementWriteMeta');
    const rollout=data.rollout||{};
    let label=data.writeEnabled?'활성':'준비 중';
    let detail='Server 기능 플래그';
    if(data.publicRead){
      label='로그인 필요';
      detail='팀·일정 공개 · 쓰기는 로그인 후';
    }else if(rollout.mode==='PILOT'){
      label=data.writeEnabled?'시험 운영':'읽기 전용';
      detail=data.writeEnabled?'승인됨 · Server 허용 목록':'시험 사용자만 쓰기';
    }else if(rollout.mode==='OPEN'){
      label=data.writeEnabled?'전체 운영':'준비 중';
      detail='Server 전체 쓰기';
    }else if(rollout.mode==='CLOSED'){
      label='중지';
      detail='Server 쓰기 중지';
    }
    target.textContent=label;
    target.classList.toggle('is-on',data.writeEnabled);
    target.classList.toggle('is-off',!data.writeEnabled);
    if(meta)meta.textContent=detail;
  }

  function bootstrapFingerprint(data){
    return JSON.stringify({
      readEnabled:data?.readEnabled===true,writeEnabled:data?.writeEnabled===true,globalWriteEnabled:data?.globalWriteEnabled===true,
      rollout:data?.rollout||{},actor:data?.actor||{},composerCharacters:data?.composerCharacters||{},entryCatalog:data?.entryCatalog||[],sanctuaries:data?.sanctuaries||[],teams:data?.teams||[]
    });
  }

  function renderRefreshIndicator(hasUpdate,checking=false){
    const card=byId('sanctuaryManagementRefreshCard');
    const state=byId('sanctuaryManagementRefreshState');
    const meta=byId('sanctuaryManagementRefreshMeta');
    const action=byId('sanctuaryManagementRefreshAction');
    if(!card||!state||!meta||!action)return;
    card.classList.toggle('has-update',hasUpdate);
    card.classList.toggle('is-checking',checking);
    card.setAttribute('aria-disabled',hasUpdate&&!checking?'false':'true');
    card.title=hasUpdate&&!checking?'새로운 내용을 불러옵니다.':checking?'새 내용을 확인하고 있습니다.':'현재 표시 중인 내용이 최신입니다.';
    state.textContent=checking?'확인 중':hasUpdate?'새 내용':'최신';
    meta.textContent=hasUpdate?'새로운 내용이 추가되었습니다.':checking?'백그라운드에서 확인하고 있습니다.':'변경 없음';
    action.hidden=!hasUpdate;
  }

  function teamModeLabel(team){return value(team.mode)==='FIXED'?'고정 팀':value(team.mode)==='PARTICIPATION'?'참여 팀':value(team.mode)||'팀';}
  function teamModeShortLabel(team){return value(team.mode)==='PARTICIPATION'?'[참여]':'[고정]';}
  function teamStatusLabel(team){
    const status=value(team.status);
    return ({DRAFT:'DRAFT',ACTIVE:'운영 중',FULL:'모집 완료',ARCHIVED:'보관됨'})[status]||status||'상태 확인 중';
  }
  function durationLabel(minutes){const normalized=integer(minutes)||30;return normalized===720?'무제한':normalized===60?'1시간':normalized===120?'2시간':normalized+'분';}
  function scheduleLabel(team){
    const occurrence=(monthData?.occurrences||[]).filter(item=>Number(item.teamId)===Number(team?.teamId)).sort((left,right)=>value(left.startAt).localeCompare(value(right.startAt)))[0];
    if(occurrence){
      const time=new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(occurrence.startAt));
      return value(occurrence.occurrenceDate)+' '+time+' · '+durationLabel(occurrence.durationMinutes);
    }
    const schedule=team?.schedule||{};
    const time=value(schedule.startsAt).slice(0,5)||'시간 미정';
    const duration=integer(schedule.durationMinutes)||30;
    if(value(schedule.kind)==='ONCE')return value(schedule.startsOn)+' '+time+' · '+durationLabel(duration);
    const labels={1:'월',2:'화',3:'수',4:'목',5:'금',6:'토',7:'일'};
    const days=(Array.isArray(schedule.weekdays)?schedule.weekdays:[]).map(day=>labels[Number(day)]).filter(Boolean).join('·');
    return '매주 '+(days||'요일 미정')+' '+time+' · '+durationLabel(duration)+(value(schedule.startsOn)?' · '+value(schedule.startsOn)+'부터':'');
  }

  function createEmpty(title,message){
    const empty=document.createElement('div');
    empty.className='sanctuary-management-empty';
    const icon=document.createElement('span');icon.className='sanctuary-management-empty-icon';icon.textContent='S';icon.setAttribute('aria-hidden','true');
    const strong=document.createElement('strong');strong.textContent=title;
    const text=document.createElement('p');text.textContent=message;
    empty.append(icon,strong,text);
    return empty;
  }

  function viewerCharacterMap(){
    return new Map((bootstrapData?.composerCharacters?.characters||[]).map(character=>[integer(character.characterId),character]));
  }

  function slotCharacterState(character){
    const owned=viewerCharacterMap().get(integer(character?.characterId))||null;
    const relation=value(character?.relation||owned?.relation).toUpperCase();
    return {owned,relation:relation==='MAIN'||character?.isMain===true||owned?.isMain===true?'MAIN':relation==='ALT'?'ALT':''};
  }

  function createMaskedCharacterName(name){
    const fullName=value(name)||'이름 없음';
    const characters=Array.from(fullName);
    const node=document.createElement('strong');
    node.className='sanctuary-management-force-slot-name';
    node.setAttribute('aria-label',fullName);
    node.title=fullName;
    characters.slice(0,7).forEach((character,index)=>{
      const letter=document.createElement('span');
      letter.textContent=character;
      if(characters.length>6&&index===6)letter.className='is-faded';
      node.appendChild(letter);
    });
    return node;
  }

  function hasCanonicalAltRelation(character){
    const characterId=integer(character?.characterId),mainId=integer(character?.mainCharacterId);
    return character?.isMain===false&&characterId>0&&mainId>0&&mainId!==characterId;
  }

  function altMainCharacterName(character,owned){
    const direct=value(character?.mainCharacterName||character?.mainName||owned?.mainCharacterName||owned?.mainName);
    if(direct)return direct;
    const randomMatch=value(character?.name).match(/^(.+?)(?:의\s*)?랜덤\s*부캐/);
    return randomMatch?.[1]||'본캐';
  }

  function createAltRelationshipTooltip(character,owned){
    const tooltip=document.createElement('span');
    tooltip.className='sanctuary-management-alt-tooltip';
    tooltip.id='sanctuaryAltTooltip'+(++altTooltipSequence);
    tooltip.setAttribute('role','tooltip');
    const alt=document.createElement('strong');alt.className='sanctuary-management-alt-name';alt.textContent=value(character?.name)||'부캐 이름 미확인';
    const relation=document.createElement('span');relation.className='sanctuary-management-alt-relation';
    const main=document.createElement('b');main.className='sanctuary-management-main-name';main.textContent=altMainCharacterName(character,owned);
    const suffix=document.createElement('small');suffix.textContent='의 부캐';
    relation.append(main,suffix);tooltip.append(alt,relation);
    return tooltip;
  }

  function clearAltDetailIdle(item){const timer=altDetailIdleTimers.get(item);if(timer)window.clearTimeout(timer);altDetailIdleTimers.delete(item);}
  function closeAltDetail(item){if(!item)return;clearAltDetailIdle(item);item.classList.remove('is-alt-detail-open');item.setAttribute('aria-expanded','false');}
  function closeAltDetails(except=null){document.querySelectorAll('[data-sanctuary-alt-detail].is-alt-detail-open').forEach(item=>{if(item!==except)closeAltDetail(item);});}
  function scheduleAltDetailIdleClose(item){clearAltDetailIdle(item);altDetailIdleTimers.set(item,window.setTimeout(()=>closeAltDetail(item),ALT_DETAIL_IDLE_MS));}
  function activateAltDetail(item){if(!item)return;closeAltDetails(item);item.classList.add('is-alt-detail-open');item.setAttribute('aria-expanded','true');scheduleAltDetailIdleClose(item);}
  function noteAltDetailActivity(item){if(!item)return;if(!item.classList.contains('is-alt-detail-open')){activateAltDetail(item);return;}const now=Date.now(),last=Number(item.dataset.altDetailActivity||0);if(now-last<180)return;item.dataset.altDetailActivity=String(now);scheduleAltDetailIdleClose(item);}

  function bossRoleMarkup(roles){
    const badges=[];
    if(roles?.boss1)badges.push('<span class="sanctuary-boss-badge is-boss1" title="1보스 역할">'+escapeHtml(roles.boss1)+'</span>');
    for(const n of Array.isArray(roles?.boss2)?roles.boss2:[])badges.push('<span class="sanctuary-boss-badge is-boss2" title="2보스 '+escapeHtml(n)+'시">'+escapeHtml(n)+'시</span>');
    return badges.length?'<span class="sanctuary-boss-badges">'+badges.join('')+'</span>':'';
  }

  function roleChoice(selected,taken,locked,limitReached){
    // A conflict blocks assignment, but must not lock the existing owner out of clearing it.
    const disabled=locked||(!selected&&(taken||limitReached));
    const title=selected?(taken?'중복 역할 · 선택 해제':'선택 해제'):(taken?'다른 캐릭터에게 배정됨':'역할 선택');
    return ' aria-pressed="'+selected+'"'+(disabled?' disabled':'')+' title="'+title+'"';
  }
  function roleGrid(roles,peers,busy=false){
    const choices=(boss,options)=>options.map(code=>{
      const selected=boss===1?roles.boss1===code:roles.boss2.includes(code);
      const taken=peers.some(r=>boss===1?r?.boss1===code:r?.boss2?.includes(code));
      const attrs=roleChoice(selected,taken,busy,boss===2&&roles.boss2.length>=2);
      return '<button type="button" data-boss="'+boss+'" data-role-code="'+escapeHtml(code)+'"'+attrs+'>'+String(code).replace('>','→')+(boss===2?'시':'')+'</button>';
    }).join('');
    return '<section class="sg-roles"><h3>1보스　드리블</h3><div>'+choices(1,['3>3','6>6','9>12','12>9'])+'</div>'
      +'<h3>2보스　신호등　<small>'+roles.boss2.length+' / 2</small></h3><div>'+choices(2,Array.from({length:12},(_,i)=>i+1))+'</div></section>';
  }

  function toggleRole(roles,button){
    const code=button.dataset.roleCode;
    if(button.dataset.boss==='1')roles.boss1=roles.boss1===code?null:code;
    else{
      const n=Number(code);
      roles.boss2=roles.boss2.includes(n)?roles.boss2.filter(i=>i!==n):[...roles.boss2,n].sort((a,b)=>a-b);
    }
  }

  function renderBossRoleChoices(){
    const s=bossRoleSession;if(!s||!operationLayer)return;
    const host=operationLayer.querySelector('[data-role-choices]');if(!host)return;
    const options=s.boss===1?['3>3','6>6','9>12','12>9']:Array.from({length:12},(_,i)=>i+1);
    const peers=s.force.parties.flatMap(p=>p.slots).filter(x=>x.character&&x.slotId!==s.slot.slotId);
    if(workspace){
      host.classList.add('sg-grid');
      host.innerHTML=roleGrid(s.roles,peers.map(x=>x.character.bossRoles),!s.acquired||s.saving||s.saved);
      operationLayer.querySelector('.sanctuary-boss-role-tabs').hidden=true;
      operationLayer.querySelector('[data-role-limit]').hidden=true;
    }else host.innerHTML=options.map(code=>{
      const chosen=s.boss===1?s.roles.boss1===code:s.roles.boss2.includes(code);
      const used=peers.some(x=>s.boss===1?x.character.bossRoles?.boss1===code:(x.character.bossRoles?.boss2||[]).includes(code));
      const attrs=roleChoice(chosen,used,!s.acquired||s.saving||s.saved,s.boss===2&&s.roles.boss2.length>=2);
      return '<button type="button" data-role-code="'+escapeHtml(code)+'"'+attrs+'>'+escapeHtml(code)+(s.boss===2?'시':'')+'</button>';
    }).join('');
    operationLayer.querySelector('[data-role-selected]').innerHTML=bossRoleMarkup(s.roles)||'지정된 역할 없음';
    operationLayer.querySelector('[data-role-limit]').textContent=s.boss===1?'캐릭터당 1개 · 같은 포스에서 역할별 1명':'캐릭터당 최대 2개 · 같은 포스에서 숫자별 1명';
    operationLayer.querySelectorAll('[data-role-tab]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.roleTab)===s.boss)));
    operationLayer.querySelector('[data-role-save]').disabled=!s.acquired||s.saving||s.saved;
  }

  async function openBossRoleDialog(opener){
    if(bossRoleSession?.saving)return;
    const team=selectedDraftTeam(opener.dataset.sanctuaryBossRole);
    const sanctuary=bootstrapData?.sanctuaries.find(x=>integer(x.id)===integer(team?.sanctuaryId));
    const force=team?.forces.find(x=>integer(x.forceId)===integer(opener.dataset.roleForce));
    const slot=force?.parties.flatMap(p=>p.slots).find(x=>integer(x.slotId)===integer(opener.dataset.roleSlot));
    if(value(sanctuary?.code)!=='kaldrix'||!slot?.character||slot.character.isRandomAlt)return;
    closeOperationLayer();closeAltDetails();
    const tokenBytes=new Uint8Array(32);crypto.getRandomValues(tokenBytes);
    const s={team,force,slot,boss:1,roles:structuredClone(slot.character.bossRoles||{boss1:null,boss2:[]}),leaseToken:'smrole_'+Array.from(tokenBytes,b=>b.toString(16).padStart(2,'0')).join(''),acquired:false,saving:false,saved:false,requestKey:''};
    bossRoleSession=s;
    openOperationLayer(opener,'<section class="sanctuary-management-operation-dialog is-boss-role" role="dialog" aria-modal="true" aria-labelledby="sanctuaryBossRoleTitle" tabindex="-1"><header><span>성역 3 · '+force.forceNo+'포스</span><h2 id="sanctuaryBossRoleTitle">'+escapeHtml(slot.character.name)+'['+escapeHtml(slot.character.serverName)+'] 역할 부여</h2><p data-role-selected></p></header><div class="sanctuary-management-operation-body"><div class="sanctuary-boss-role-tabs"><button type="button" data-role-tab="1" aria-pressed="true">1보스 역할부여</button><button type="button" data-role-tab="2" aria-pressed="false">2보스 역할부여</button></div><p data-role-limit></p><div class="sanctuary-boss-role-options" data-role-choices></div><p class="sanctuary-management-operation-status" data-role-status aria-live="polite">편집 권한과 잠금을 확인하고 있습니다.</p></div><footer><button type="button" class="kinojo-btn" data-role-save disabled>저장</button><button type="button" class="kinojo-btn secondary" data-operation-close>닫기</button></footer></section>');
    const dialog=operationLayer.querySelector('.is-boss-role');
    dialog.addEventListener('click',async event=>{
      const tab=event.target.closest('[data-role-tab]');if(tab){s.boss=Number(tab.dataset.roleTab);renderBossRoleChoices();return;}
      const choice=event.target.closest('[data-role-code]');
      if(choice&&!choice.disabled){const code=choice.dataset.roleCode;
        if(choice.dataset.boss)toggleRole(s.roles,choice);
        else if(s.boss===1)s.roles.boss1=s.roles.boss1===code?null:code;
        else{const n=Number(code);s.roles.boss2=s.roles.boss2.includes(n)?s.roles.boss2.filter(x=>x!==n):[...s.roles.boss2,n].sort((a,b)=>a-b);}
        s.requestKey='';renderBossRoleChoices();return;
      }
      if(!event.target.closest('[data-role-save]')||!s.acquired||s.saving||s.saved)return;
      s.saving=true;renderBossRoleChoices();const status=dialog.querySelector('[data-role-status]');status.textContent='역할을 저장하고 있습니다.';
      try{
        await lease(team.teamId,'RENEW',s.leaseToken);
        s.requestKey=s.requestKey||'sm-role-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,12);
        const result=await ServerAdapter.command('SET_BOSS_ROLES',{teamId:team.teamId,forceId:force.forceId,slotId:slot.slotId,characterId:slot.character.characterId,guestId:slot.character.guestId||null,bossRoles:s.roles,leaseToken:s.leaseToken,teamEditorContract:554},team.revision,s.requestKey);
        s.saved=true;await load();
        const savedTeam=selectedDraftTeam(team.teamId),savedSlot=savedTeam?.forces.flatMap(f=>f.parties.flatMap(p=>p.slots)).find(x=>x.slotId===slot.slotId);
        if(integer(savedTeam?.revision)<integer(result.revision)||JSON.stringify(savedSlot?.character?.bossRoles)!==JSON.stringify(result.bossRoles))throw new Error('역할은 저장됐지만 화면 재조회에 실패했습니다. 닫은 뒤 새로고침해 주세요.');
        s.saving=false;closeOperationLayer();window.KinojoToast?.success?.('역할을 저장했습니다.');
      }catch(error){s.saving=false;status.textContent=value(error?.message)||'역할을 저장하지 못했습니다.';status.classList.add('is-error');renderBossRoleChoices();}
    });
    renderBossRoleChoices();
    if(!bootstrapData.writeEnabled||team.canEditRoster!==true){dialog.querySelector('[data-role-status]').textContent='역할 부여는 이 팀의 편성 편집 권한이 필요합니다.';return;}
    try{
      await lease(team.teamId,'ACQUIRE',s.leaseToken);
      if(bossRoleSession!==s){await lease(team.teamId,'RELEASE',s.leaseToken);return;}
      s.acquired=true;dialog.querySelector('[data-role-status]').textContent=workspace?'':'선택한 역할을 저장하면 팀 카드와 복사 이미지에 표시됩니다.';renderBossRoleChoices();
      s.leaseTimer=window.setInterval(async()=>{
        if(bossRoleSession!==s||s.saving||s.renewing)return;
        s.renewing=true;
        try{await lease(team.teamId,'RENEW',s.leaseToken);}
        catch(error){if(bossRoleSession===s){s.acquired=false;dialog.querySelector('[data-role-status]').textContent=value(error?.message)||'편집 잠금이 만료되었습니다. 닫은 뒤 다시 열어 주세요.';renderBossRoleChoices();window.clearInterval(s.leaseTimer);}}
        finally{s.renewing=false;}
      },30000);
    }catch(error){if(bossRoleSession===s){dialog.querySelector('[data-role-status]').textContent=value(error?.message)||'편집 잠금을 얻지 못했습니다.';renderBossRoleChoices();}}
  }

  function createForceCard(team,force){
    const participation=value(team.mode)==='PARTICIPATION'&&['ACTIVE','FULL'].includes(value(team.status));
    const supportEnabled=participation&&bootstrapData?.writeEnabled&&force.canSupport;
    const card=document.createElement('article');
    if(participation){
      card.dataset.sanctuarySupportForce=value(force.forceId);card.dataset.sanctuarySupportTeam=value(team.teamId);card.dataset.sanctuarySupportAvailable=supportEnabled?'true':'false';
      card.setAttribute('role',supportEnabled?'button':'group');
      if(supportEnabled)card.tabIndex=0;
    }
    card.className='sanctuary-management-force-card'+(participation?' is-supportable':'')+(force.canSupport?' can-support':' is-unavailable')+(force.viewerAlreadyAssigned?' is-assigned':'')+(force.viewerPending?' is-pending':'');
    if(participation)card.setAttribute('aria-label',force.forceNo+'포스. '+(supportEnabled?'지원 창 열기':value(force.supportDisabledMessage)||'지원 상태 확인'));
    const head=document.createElement('span');head.className='sanctuary-management-force-card-head';
    const titleWrap=document.createElement('span');titleWrap.className='sanctuary-management-force-title-row';
    const name=document.createElement('strong');name.textContent=force.forceNo+'포스';
    const sanctuary=bootstrapData?.sanctuaries?.find(item=>String(item.id)===String(team.sanctuaryId));
    const forceDifficultyEnabled=Array.isArray(sanctuary?.entryModes)&&sanctuary.entryModes.length>1;
    const difficulty=normalizeDifficulty(force.difficulty);
    const difficultyBadge=document.createElement('span');difficultyBadge.className='sanctuary-management-force-difficulty is-'+difficulty.toLowerCase();
    const mode=sanctuary?.entryModes?.find(m=>m.key===difficulty.toLowerCase()||m.key==='default');
    const threshold=integer(mode?.minCombatPower||force.minimumCombatPower);
    const difficultyLabel=mode?.label||DIFFICULTY_LABELS[difficulty];
    difficultyBadge.textContent=threshold?[mode?.key==='default'?'':difficultyLabel,mode?.minLevel?'Lv.'+integer(mode.minLevel):'',formatCombatPower(threshold)+'+'].filter(Boolean).join(' · '):difficultyLabel;
    difficultyBadge.title=threshold?'입장 전투력 '+threshold.toLocaleString('ko-KR')+' 이상':difficultyLabel;
    const power=document.createElement('small');power.className='sanctuary-management-force-average';power.innerHTML=combatPowerMarkup(force.combatPower?.average,'평균')+'<span> · '+escapeHtml(force.combatPower.knownCount)+'/'+escapeHtml(force.occupiedCount)+'명 확인</span>';
    const copyButton=document.createElement('button');copyButton.type='button';copyButton.className='sanctuary-management-copy-button';copyButton.dataset.sanctuaryCopyForce=value(force.forceId);copyButton.dataset.sanctuaryCopyTeam=value(team.teamId);copyButton.setAttribute('aria-label',force.forceNo+'포스 이미지 클립보드 복사');copyButton.title='해당 포스 전체를 이미지로 복사';copyButton.innerHTML='<span aria-hidden="true"><i></i><i></i></span>';
    titleWrap.append(name);if(forceDifficultyEnabled||threshold)titleWrap.appendChild(difficultyBadge);titleWrap.append(copyButton);
    if(value(sanctuary?.code)==='kaldrix'){
      const textButton=document.createElement('button');textButton.type='button';textButton.className='sanctuary-management-copy-button sanctuary-management-role-text-button';textButton.dataset.sanctuaryCopyRoles=value(force.forceId);textButton.dataset.sanctuaryRoleTeam=value(team.teamId);textButton.textContent='TEXT복사';textButton.setAttribute('aria-label',force.forceNo+'포스 역할 텍스트 복사');textButton.title='해당 포스의 드리블·신호 역할 복사';titleWrap.appendChild(textButton);
    }
    titleWrap.appendChild(power);
    const count=document.createElement('em');count.textContent=force.occupiedCount+'/'+force.capacity+'명';head.append(titleWrap,count);
    const withRoles=workspace&&value(sanctuary?.code)==='kaldrix';
    const parties=document.createElement('span');parties.className='sanctuary-management-force-parties';
    if(workspace){
      parties.classList.toggle('san-with-roles',withRoles);
      const textButton=titleWrap.querySelector('[data-sanctuary-copy-roles]');
      if(textButton)textButton.textContent='역할 복사';
      if(threshold)difficultyBadge.textContent=mode?.key==='default'?'':difficultyLabel;
      power.hidden=!force.combatPower?.average;
      titleWrap.append(copyButton);
      if(textButton)titleWrap.append(textButton);
    }
    force.parties.forEach(party=>{
      const partyNode=document.createElement('span');partyNode.className='sanctuary-management-force-party'+(party.requirements.satisfied?'':' has-unmet-requirements');
      const partyHead=document.createElement('span');partyHead.className='sanctuary-management-force-party-head';
      const label=document.createElement('strong');label.textContent=party.partyNo+'파티';
      const partyCount=document.createElement('small');partyCount.textContent=party.occupiedCount+'/'+party.capacity+'명';partyHead.append(label,partyCount);partyNode.appendChild(partyHead);
      if(workspace){
        partyCount.textContent=party.occupiedCount+'/'+party.capacity;
        label.append(partyCount);
        for(const title of withRoles?['드리블','신호등','전투력']:['전투력']){
          const column=document.createElement('span');
          column.textContent=title;partyHead.append(column);
        }
      }
      party.slots.forEach(slot=>{
        const characterState=slotCharacterState(slot.character);
        const requiredClass=value(slot.requiredClassCode).toUpperCase();
        const classRecruiting=!slot.occupied&&requiredClass&&requiredClass!=='ALL';
        const isAlt=slot.occupied&&(characterState.relation==='ALT'||slot.character?.isRandomAlt===true);
        const item=document.createElement(slot.occupied?'span':'button');
        if(!slot.occupied){item.type='button';item.dataset.sanctuarySlotAdd='';item.dataset.sanctuarySlotTeam=value(team.teamId);item.dataset.sanctuarySlotForce=value(force.forceId);item.dataset.sanctuarySlotParty=value(party.partyNo);item.dataset.sanctuarySlotNo=value(slot.slotNo);item.dataset.sanctuarySlotId=value(slot.slotId);}
        item.className='sanctuary-management-force-slot'+(slot.occupied?' is-occupied':' is-empty')+(characterState.relation==='MAIN'?' is-main':isAlt?' is-alt':' is-guest')+(characterState.owned?' is-viewer-character':'')+(classRecruiting?' is-class-slot':'');item.dataset.slotNumber=String((party.partyNo-1)*5+slot.slotNo);
        if(slot.character?.isTemporaryGuest)item.dataset.temporaryGuest='';
        const icon=document.createElement('span');icon.className='sanctuary-management-force-slot-icon';
        const iconPath=slot.occupied&&!slot.character?.isRandomAlt?classIconFor(slot.character?.className):requiredClass&&requiredClass!=='ALL'?classIconFor(CLASS_NAME_BY_CODE[requiredClass]):'';
        if(iconPath){const image=document.createElement('img');image.src=iconPath;image.alt=value(slot.character?.className)||(CLASS_NAME_BY_CODE[requiredClass]||'클래스');icon.appendChild(image);}
        else icon.textContent=slot.character?.isRandomAlt?'R':slot.occupied?Array.from(value(slot.character?.className)||'?')[0]||'?':requiredClass&&requiredClass!=='ALL'?'!':'+';
        const copy=document.createElement('span');copy.className='sanctuary-management-force-slot-copy';
        if(classRecruiting){const recruitment=document.createElement('strong');recruitment.className='sanctuary-management-force-slot-recruitment';recruitment.textContent=(CLASS_NAME_BY_CODE[requiredClass]||'지정 클래스')+' 모집 중';copy.appendChild(recruitment);}
        else{
          const slotName=slot.occupied?createMaskedCharacterName(slot.character?.name):createMaskedCharacterName('빈 슬롯');
          if(slot.occupied)slotName.appendChild(document.createTextNode('['+(value(slot.character?.serverName)||'서버 미상')+']'));
          const slotMeta=document.createElement('small');slotMeta.className='sanctuary-management-force-slot-server';slotMeta.textContent=slot.occupied?'['+(value(slot.character?.serverName)||'서버 미상')+']':'[대기]';
          const slotPower=document.createElement('small');slotPower.className='sanctuary-management-force-slot-power';slotPower.innerHTML=slot.character?.isRandomAlt?'랜덤 부캐':slot.occupied?combatPowerMarkup(slot.character?.power):'캐릭터 대기';copy.append(slotName,slotPower);
          if(!workspace&&slot.occupied&&value(sanctuary?.code)==='kaldrix'){const roles=document.createElement('span');roles.innerHTML=bossRoleMarkup(slot.character?.bossRoles);roles.className='sanctuary-management-force-slot-roles';if(roles.firstElementChild)item.appendChild(roles);}
        }
        if(workspace&&slot.occupied){
          const identity=document.createElement('span');
          identity.className='san-identity';
          const metric=copy.querySelector('.sanctuary-management-force-slot-power');
          identity.append(icon,copy);
          item.append(identity);
          if(withRoles){
            const roles=slot.character?.bossRoles||slot.bossRoles;
            for(const boss of [1,2]){
              const column=document.createElement('span');
              column.className='san-duty';
              column.setAttribute('aria-label',boss===1?'드리블':'신호등');
              const labels=boss===1?(roles?.boss1?[String(roles.boss1).replace('>',' → ')]:[]):(roles?.boss2||[]).map(n=>n+'시');
              for(const text of labels){
                const badge=document.createElement('span');
                badge.textContent=text;
                column.append(badge);
              }
              item.append(column);
            }
          }
          item.append(metric);
        }else if(workspace){
          const number=document.createElement('span');
          number.textContent=slot.slotNo+'번'+(classRecruiting?'':' 빈자리');
          item.append(number);
          if(classRecruiting)item.append(icon,copy);
        }else item.append(icon,copy);
        if(slot.occupied&&!slot.character?.isRandomAlt&&value(sanctuary?.code)==='kaldrix'){
          item.dataset.sanctuaryBossRole=String(team.teamId);item.dataset.roleForce=String(force.forceId);item.dataset.roleSlot=String(slot.slotId);
          item.tabIndex=0;item.setAttribute('role','button');item.setAttribute('aria-haspopup','dialog');item.setAttribute('aria-label',value(slot.character.name)+' 역할 부여');
        }
        if(isAlt||(slot.occupied&&hasCanonicalAltRelation(slot.character))){const tooltip=createAltRelationshipTooltip(slot.character,characterState.owned);item.dataset.sanctuaryAltDetail='';item.tabIndex=0;item.setAttribute('aria-describedby',tooltip.id);item.setAttribute('aria-expanded','false');item.appendChild(tooltip);}
        else{item.title=slot.occupied?[value(slot.character?.name),value(slot.character?.className)].filter(Boolean).join(' · '):'빈 슬롯 '+((party.partyNo-1)*5+slot.slotNo)+'에 캐릭터 추가';if(!slot.occupied)item.setAttribute('aria-label',force.forceNo+'포스 '+party.partyNo+'파티 '+slot.slotNo+'번 빈 슬롯에 캐릭터 추가');}
        partyNode.appendChild(item);
      });
      parties.appendChild(partyNode);
    });
    const stateText=document.createElement('span');stateText.className='sanctuary-management-force-card-state';
    if(force.viewerAlreadyAssigned)stateText.textContent='내 캐릭터 참여 중';
    else if(force.viewerPending)stateText.textContent='승인 대기 중';
    else if(force.canSupport)stateText.textContent='빈자리 '+force.vacancyCount+' · 눌러서 지원';
    else stateText.textContent=value(force.supportDisabledMessage)||'편성 확인';
    if(workspace&&!participation&&!force.viewerAlreadyAssigned&&!force.viewerPending&&!force.supportDisabledMessage)stateText.hidden=true;
    if(!force.requirements.satisfied){card.classList.add('has-unmet-requirements');const warning=document.createElement('span');warning.className='sanctuary-management-requirement-warning';warning.textContent='구성 조건 '+force.requirements.unsatisfiedCount+'개 미충족';card.append(head,parties,warning,stateText);}
    else card.append(head,parties,stateText);
    if(workspace&&threshold){
      const entry=document.createElement('div');
      entry.className='san-entry-line';
      entry.textContent='입장 기준'+(mode?.minLevel?' · Lv.'+integer(mode.minLevel)+' 이상':'');
      const required=document.createElement('span');
      required.textContent='전투력 '+formatCombatPower(threshold)+' 이상';
      entry.append(required);
      parties.after(entry);
    }
    return card;
  }

  function forceCarouselCards(track){return Array.from(track?.querySelectorAll(':scope > .sanctuary-management-force-card')||[]);}
  function forceCarouselCompact(){return workspace||matchMedia('(max-width: 900px)').matches;}
  function forceCarouselPages(cards){
    if(forceCarouselCompact())return cards.map((_card,index)=>index);
    if(cards.length<=2)return [0];
    const starts=[];for(let index=0;index<cards.length;index+=2)starts.push(index);
    if(cards.length%2===1)starts[starts.length-1]=cards.length-2;
    return Array.from(new Set(starts));
  }
  function forceCarouselCurrent(carousel){
    const cards=forceCarouselCards(carousel?.querySelector('.sanctuary-management-force-grid'));const pages=forceCarouselPages(cards);if(!pages.length)return 0;
    const requested=Math.max(0,integer(carousel?.dataset.forceStart));const exact=pages.indexOf(requested);
    if(exact>=0)return exact;
    return pages.reduce((best,start,index)=>Math.abs(start-requested)<Math.abs(pages[best]-requested)?index:best,0);
  }
  function forceCarouselCurrentStart(carousel){
    const cards=forceCarouselCards(carousel?.querySelector('.sanctuary-management-force-grid'));const pages=forceCarouselPages(cards);return pages[forceCarouselCurrent(carousel)]||0;
  }
  function setForceCardVisibility(card,active){
    if(!card)return;
    if(!card.dataset.carouselTabindex)card.dataset.carouselTabindex=String(card.tabIndex);
    card.classList.toggle('is-active',active);
    card.toggleAttribute('inert',!active);
    if(active){card.removeAttribute('aria-hidden');card.tabIndex=integer(card.dataset.carouselTabindex);}
    else{card.setAttribute('aria-hidden','true');card.tabIndex=-1;}
  }
  function updateForceCarousel(carousel){
    const track=carousel?.querySelector('.sanctuary-management-force-grid');const cards=forceCarouselCards(track);if(!track||!cards.length)return;
    const pages=forceCarouselPages(cards);const current=Math.min(pages.length-1,forceCarouselCurrent(carousel));const start=pages[current]||0;const visibleCount=forceCarouselCompact()?1:2;const activeIndexes=new Set(Array.from({length:visibleCount},(_item,index)=>start+index).filter(index=>index<cards.length));
    carousel.querySelectorAll('[data-force-tab]').forEach(tab=>tab.setAttribute('aria-pressed',String(Number(tab.dataset.forceTab)===current)));
    carousel.dataset.forcePage=String(current);carousel.dataset.forceStart=String(start);carousel.dataset.forceVisible=String(activeIndexes.size);
    cards.forEach((card,index)=>setForceCardVisibility(card,activeIndexes.has(index)));
    const previous=carousel.querySelector('[data-sanctuary-force-shift="-1"]');const next=carousel.querySelector('[data-sanctuary-force-shift="1"]');
    const position=carousel.closest('.sanctuary-management-team-card')?.querySelector('[data-sanctuary-force-position]');const announcer=carousel.querySelector('[data-sanctuary-force-announcer]');const activeCards=cards.filter((_card,index)=>activeIndexes.has(index));
    carousel.classList.toggle('has-pages',pages.length>1);if(previous)previous.disabled=current===0;if(next)next.disabled=current===pages.length-1;
    if(position)position.textContent=(current+1)+' / '+pages.length;
    if(announcer)announcer.textContent=activeCards.map(card=>card.querySelector('.sanctuary-management-force-card-head strong')?.textContent).filter(Boolean).join(' · ')+' 편성 정보';
  }
  function setForceCarouselIndex(carousel,targetIndex,animate=true){
    const track=carousel?.querySelector('.sanctuary-management-force-grid');const cards=forceCarouselCards(track);if(!track||!cards.length||carousel.dataset.forceAnimating==='true')return;
    const pages=forceCarouselPages(cards);const current=Math.min(pages.length-1,forceCarouselCurrent(carousel));const target=Math.max(0,Math.min(pages.length-1,integer(targetIndex)));
    if(current===target){updateForceCarousel(carousel);return;}
    const direction=target>current?'forward':'backward';const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    carousel.dataset.forceStart=String(pages[target]||0);updateForceCarousel(carousel);
    const incoming=cards.filter(card=>card.classList.contains('is-active'));
    if(!animate||reduced){updateForceCarousel(carousel);return;}
    carousel.dataset.forceAnimating='true';incoming.forEach(card=>card.classList.add('is-page-entering-'+direction));
    window.setTimeout(()=>{incoming.forEach(card=>card.classList.remove('is-page-entering-forward','is-page-entering-backward'));carousel.dataset.forceAnimating='false';updateForceCarousel(carousel);},480);
  }
  function shiftForceCarousel(button){
    const carousel=button.closest('.sanctuary-management-force-carousel');if(!carousel)return;
    setForceCarouselIndex(carousel,forceCarouselCurrent(carousel)+Number(button.dataset.sanctuaryForceShift||0));
  }
  function bindForceCarouselGestures(carousel){
    if(carousel.dataset.carouselBound==='true')return;carousel.dataset.carouselBound='true';
    let touchStart=null;
    carousel.addEventListener('touchstart',event=>{const touch=event.touches?.[0];touchStart=touch?{x:touch.clientX,y:touch.clientY}:null;},{passive:true});
    carousel.addEventListener('touchend',event=>{if(!touchStart)return;const touch=event.changedTouches?.[0];if(!touch){touchStart=null;return;}const deltaX=touch.clientX-touchStart.x,deltaY=touch.clientY-touchStart.y;touchStart=null;if(Math.abs(deltaX)<48||Math.abs(deltaX)<=Math.abs(deltaY)*1.2)return;event.preventDefault();carousel.dataset.swipeSuppress='true';setForceCarouselIndex(carousel,forceCarouselCurrent(carousel)+(deltaX<0?1:-1));window.setTimeout(()=>{carousel.dataset.swipeSuppress='false';},360);},{passive:false});
    carousel.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight'].includes(event.key)||event.target.matches('input,textarea,select'))return;event.preventDefault();setForceCarouselIndex(carousel,forceCarouselCurrent(carousel)+(event.key==='ArrowRight'?1:-1));});
  }
  function initializeForceCarousels(){
    document.querySelectorAll('.sanctuary-management-force-carousel').forEach(carousel=>{
      bindForceCarouselGestures(carousel);updateForceCarousel(carousel);
    });
    if(!forceCarouselResizeBound){forceCarouselResizeBound=true;window.addEventListener('resize',()=>{cancelAnimationFrame(forceCarouselResizeFrame);forceCarouselResizeFrame=requestAnimationFrame(()=>document.querySelectorAll('.sanctuary-management-force-carousel').forEach(updateForceCarousel));});}
  }

  function ensureForceOverviewLayer(){
    if(forceOverviewLayer)return forceOverviewLayer;
    forceOverviewLayer=document.createElement('div');forceOverviewLayer.className='sanctuary-management-force-overview-layer';forceOverviewLayer.hidden=true;forceOverviewLayer.setAttribute('aria-hidden','true');document.body.appendChild(forceOverviewLayer);
    forceOverviewLayer.addEventListener('click',event=>{
      if(event.target.closest('[data-force-overview-close]')){closeForceOverview();return;}
      const altDetail=event.target.closest('[data-sanctuary-alt-detail]');
      if(altDetail){event.preventDefault();event.stopPropagation();activateAltDetail(altDetail);return;}
      closeAltDetails();
      const support=event.target.closest('[data-sanctuary-support-force]');
      if(support){
        const team=selectedDraftTeam(support.dataset.sanctuarySupportTeam);if(!team||!bootstrapData?.writeEnabled)return;
        forceOverviewForceId=integer(support.dataset.sanctuarySupportForce);suspendForceOverview();
        window.KinojoSanctuaryManagementSupportUI?.open?.(team,forceOverviewForceId,forceOverviewOpener,{onClose:()=>resumeForceOverview(forceOverviewForceId)});return;
      }
      const edit=event.target.closest('[data-force-overview-edit]');
      if(edit&&!edit.disabled){const team=selectedDraftTeam(edit.dataset.forceOverviewEdit);const opener=forceOverviewOpener;closeForceOverview({restoreFocus:false});if(team)window.KinojoSanctuaryManagementDraftUI?.openDraft?.(team,opener);}
    });
    forceOverviewLayer.addEventListener('keydown',event=>{
      const altDetail=event.target.closest('[data-sanctuary-alt-detail]');
      if(altDetail&&(event.key==='Enter'||event.key===' ')){event.preventDefault();event.stopPropagation();activateAltDetail(altDetail);return;}
      if(event.key==='Escape'&&document.querySelector('[data-sanctuary-alt-detail].is-alt-detail-open')){event.preventDefault();closeAltDetails();return;}
      if(event.key==='Escape'){event.preventDefault();closeForceOverview();return;}if(event.key!=='Tab')return;
      const focusable=Array.from(forceOverviewLayer.querySelectorAll('button:not(:disabled),[tabindex="0"]')).filter(item=>item.offsetParent!==null);if(!focusable.length)return;const first=focusable[0],last=focusable.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    });
    return forceOverviewLayer;
  }
  function renderForceOverview(preferredForceId=0){
    const team=selectedDraftTeam(forceOverviewTeamId);const layer=ensureForceOverviewLayer();if(!team){closeForceOverview();return;}
    forceOverviewForceId=integer(preferredForceId)||integer(team.forces?.[0]?.forceId);
    const backdrop=document.createElement('div');backdrop.className='sanctuary-management-force-overview-backdrop';backdrop.dataset.forceOverviewClose='';
    const dialog=document.createElement('section');dialog.className='sanctuary-management-force-overview-dialog';dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','sanctuaryForceOverviewTitle');dialog.tabIndex=-1;
    const header=document.createElement('header');const heading=document.createElement('div');const kicker=document.createElement('span');kicker.textContent='ALL FORCE ROSTER';const title=document.createElement('h2');title.id='sanctuaryForceOverviewTitle';title.textContent=(value(team.title)||'이름 없는 팀')+' 전체 포스';const summary=document.createElement('p');summary.textContent=scheduleLabel(team)+' · '+value(team.forceCount)+'포스 · '+value(team.occupiedCount)+'/'+value(team.slotCount)+'명';heading.append(kicker,title,summary);
    const close=document.createElement('button');close.type='button';close.dataset.forceOverviewClose='';close.setAttribute('aria-label','전체 포스 보기 닫기');close.textContent='×';header.append(heading,close);
    const scroll=document.createElement('div');scroll.className='sanctuary-management-force-overview-scroll';
    const grid=document.createElement('div');grid.className='sanctuary-management-force-overview-grid';grid.setAttribute('aria-label',value(team.title)+' 전체 포스 편성');team.forces.forEach(force=>grid.appendChild(createForceCard(team,force)));scroll.appendChild(grid);
    const footer=document.createElement('footer');const status=document.createElement('p');status.textContent=value(team.mode)==='PARTICIPATION'?'포스 카드를 누르면 기존 다중 포스 지원·승인 화면으로 연결됩니다.':'고정 팀 편성을 한 화면에서 확인할 수 있습니다.';const actions=document.createElement('div');
    const teamCopy=document.createElement('button');teamCopy.type='button';teamCopy.className='kinojo-btn secondary';teamCopy.dataset.sanctuaryCopyTeam=value(team.teamId);teamCopy.textContent='팀 이미지 복사';actions.appendChild(teamCopy);
    if(team.canEdit&&value(team.status)!=='ARCHIVED'){
      const edit=document.createElement('button');edit.type='button';edit.className='kinojo-btn sanctuary-management-edit-team is-checking';edit.dataset.forceOverviewEdit=value(team.teamId);edit.disabled=true;edit.textContent='확인 중';actions.appendChild(edit);
    }
    const done=document.createElement('button');done.type='button';done.className='kinojo-btn secondary';done.dataset.forceOverviewClose='';done.textContent='닫기';actions.appendChild(done);footer.append(status,actions);dialog.append(header,scroll,footer);layer.replaceChildren(backdrop,dialog);window.dispatchEvent(new CustomEvent('kinojo:sanctuary-management-rendered'));
  }
  function openForceOverview(team,opener,preferredForceId=0){
    if(!team)return;forceOverviewTeamId=integer(team.teamId);forceOverviewForceId=integer(preferredForceId)||integer(team.forces?.[0]?.forceId);forceOverviewOpener=opener||document.activeElement;renderForceOverview(forceOverviewForceId);const layer=ensureForceOverviewLayer();layer.hidden=false;layer.setAttribute('aria-hidden','false');document.body.classList.add('sanctuary-management-force-overview-open');requestAnimationFrame(()=>layer.querySelector('.sanctuary-management-force-overview-dialog')?.focus());
  }
  function suspendForceOverview(){const layer=ensureForceOverviewLayer();layer.hidden=true;layer.setAttribute('aria-hidden','true');document.body.classList.remove('sanctuary-management-force-overview-open');}
  function resumeForceOverview(preferredForceId=0){
    if(!forceOverviewTeamId||!selectedDraftTeam(forceOverviewTeamId))return;renderForceOverview(preferredForceId);const layer=ensureForceOverviewLayer();layer.hidden=false;layer.setAttribute('aria-hidden','false');document.body.classList.add('sanctuary-management-force-overview-open');requestAnimationFrame(()=>{const force=layer.querySelector('[data-sanctuary-support-force="'+CSS.escape(String(preferredForceId))+'"]');(force||layer.querySelector('.sanctuary-management-force-overview-dialog'))?.focus?.({preventScroll:true});});
  }
  function closeForceOverview(options={}){const restoreFocus=options.restoreFocus!==false;const target=forceOverviewOpener,layer=ensureForceOverviewLayer();layer.hidden=true;layer.setAttribute('aria-hidden','true');layer.replaceChildren();document.body.classList.remove('sanctuary-management-force-overview-open');forceOverviewTeamId=0;forceOverviewForceId=0;forceOverviewOpener=null;if(restoreFocus)target?.focus?.({preventScroll:true});}

  function createSingleForceBossVisual(team){
    if((team?.forces||[]).length!==1)return null;
    const sanctuary=bootstrapData?.sanctuaries?.find(item=>String(item.id)===String(team.sanctuaryId));
    const source=sanctuaryAsset(sanctuaryKey(sanctuary))?.boss;
    if(!source)return null;
    const visual=document.createElement('div');visual.className='sanctuary-management-force-boss-visual';visual.setAttribute('aria-hidden','true');
    const image=document.createElement('img');image.src=source;image.alt='';image.loading='lazy';image.decoding='async';
    visual.appendChild(image);return visual;
  }

  function requestedSanctuary(){return value(new URLSearchParams(location.search).get('id'));}
  function bootstrapCacheKey(sanctuaryCode){return currentAuthProjection+'|'+value(sanctuaryCode);}

  function teamTime(team){
    const schedule=team.schedule||{};
    const time=value(schedule.startsAt).slice(0,5);
    if(schedule.kind!=='WEEKLY'||!/^\d{2}:\d{2}$/.test(time))return scheduleLabel(team);
    const days=(schedule.weekdays||[]).map(day=>' 월화수목금토일'[Number(day)]).filter(Boolean);
    const [hour,minute]=time.split(':').map(Number);
    const end=hour*60+minute+(integer(schedule.durationMinutes)||30);
    const pad=n=>String(n).padStart(2,'0');
    return '매주 '+days.join('·')+(days.length?'요일 ':'')+time+' – '+pad(Math.floor(end/60)%24)+':'+pad(end%60);
  }

  function createTeamCard(team){
    const card=document.createElement('article');card.className='sanctuary-management-team-card';card.dataset.sanctuaryTeam=value(team.teamId);
    const head=document.createElement('div');head.className='sanctuary-management-team-card-head';
    const schedule=document.createElement('div');schedule.className='sanctuary-management-team-schedule';const scheduleLabelNode=document.createElement('span');scheduleLabelNode.textContent='TEAM SCHEDULE';const scheduleValue=document.createElement('strong');scheduleValue.textContent=scheduleLabel(team);schedule.append(scheduleLabelNode,scheduleValue);
    const titleBand=document.createElement('div');titleBand.className='sanctuary-management-team-title-band';
    const titleRow=document.createElement('div');titleRow.className='sanctuary-management-team-title-row';
    const mode=document.createElement('span');mode.className='sanctuary-management-team-mode '+(value(team.mode)==='PARTICIPATION'?'is-participation':'is-fixed');mode.textContent=teamModeShortLabel(team);
    const title=document.createElement('h3');title.textContent=value(team.title)||'이름 없는 팀';
    const copyButton=document.createElement('button');copyButton.type='button';copyButton.className='sanctuary-management-copy-button';copyButton.dataset.sanctuaryCopyTeam=value(team.teamId);copyButton.setAttribute('aria-label',(value(team.title)||'이름 없는 팀')+' 전체 이미지 클립보드 복사');copyButton.title='해당 팀의 모든 포스를 이미지로 복사';copyButton.innerHTML='<span aria-hidden="true"><i></i><i></i></span>';
    titleRow.append(mode,title,copyButton);
    const headActions=document.createElement('div');headActions.className='sanctuary-management-team-head-actions';
    const overview=document.createElement('button');overview.type='button';overview.className='kinojo-btn sanctuary-management-force-overview-button';overview.dataset.sanctuaryForceOverview=value(team.teamId);overview.textContent='전체 포스 보기';headActions.appendChild(overview);
    const position=document.createElement('span');position.className='sanctuary-management-force-position';position.dataset.sanctuaryForcePosition='';position.textContent='1 / '+team.forces.length;headActions.appendChild(position);
    if(!['ACTIVE','FULL'].includes(value(team.status))){const badge=document.createElement('span');badge.className='sanctuary-management-team-badge';badge.textContent=teamStatusLabel(team);headActions.appendChild(badge);}
    const pending=(team.supportBatches||[]).reduce((sum,batch)=>sum+integer(batch.pendingCount),0);
    if(pending){const pendingBadge=document.createElement('span');pendingBadge.className='sanctuary-management-team-badge is-pending';pendingBadge.textContent='승인 대기 '+pending;headActions.appendChild(pendingBadge);}
    if(value(team.status)!=='ARCHIVED'){
      if(team.canManageSchedule&&['ACTIVE','FULL'].includes(value(team.status))){const schedule=document.createElement('button');schedule.type='button';schedule.className='kinojo-btn secondary';schedule.textContent='일정 관리';schedule.dataset.sanctuaryScheduleTeam=value(team.teamId);schedule.disabled=!bootstrapData?.writeEnabled;headActions.appendChild(schedule);}
      if(team.canEdit){const edit=document.createElement('button');edit.type='button';edit.className='kinojo-btn sanctuary-management-edit-team is-checking';edit.textContent='확인 중';edit.dataset.sanctuaryEditTeam=value(team.teamId);edit.disabled=true;headActions.appendChild(edit);}
      if(team.canArchive){const archive=document.createElement('button');archive.type='button';archive.className='kinojo-btn danger sanctuary-management-archive-team';archive.textContent='팀 해산';archive.dataset.sanctuaryArchiveTeam=value(team.teamId);archive.disabled=!bootstrapData?.writeEnabled;headActions.appendChild(archive);}
      if(team.forces.some(force=>force.viewerAlreadyAssigned)){const leave=document.createElement('button');leave.type='button';leave.className='kinojo-btn secondary';leave.textContent='참가 취소';leave.dataset.sanctuaryLeaveTeam=value(team.teamId);leave.disabled=!bootstrapData?.writeEnabled;
        if(workspace){
          leave.textContent='내 참가 취소';
          leave.title='이 팀에 참가하거나 승인 대기 중인 내 캐릭터 모두 제외';
          leave.hidden=true;
          leave.addEventListener('click',()=>{
            const current=selectedDraftTeam(leave.dataset.sanctuaryLeaveTeam);
            if(current&&!leave.disabled)leaveTeam(current,leave);
          });
          byId('sanLeaveActions').append(leave);
        }else headActions.appendChild(leave);
      }
    }
    titleBand.append(titleRow,headActions);head.append(schedule,titleBand);
    const carousel=document.createElement('div');carousel.className='sanctuary-management-force-carousel';
    const announcer=document.createElement('span');announcer.className='sanctuary-management-sr-only';announcer.dataset.sanctuaryForceAnnouncer='';announcer.setAttribute('aria-live','polite');
    const viewport=document.createElement('div');viewport.className='sanctuary-management-force-viewport';
    const previous=document.createElement('button');previous.type='button';previous.className='sanctuary-management-force-arrow is-previous';previous.dataset.sanctuaryForceShift='-1';previous.setAttribute('aria-label','이전 포스 보기');previous.textContent='‹';
    const forces=document.createElement('div');forces.className='sanctuary-management-force-grid';forces.setAttribute('aria-label',value(team.title)+' 포스 편성');
    team.forces.forEach(force=>forces.appendChild(createForceCard(team,force)));
    const bossVisual=createSingleForceBossVisual(team);if(bossVisual)forces.appendChild(bossVisual);
    const next=document.createElement('button');next.type='button';next.className='sanctuary-management-force-arrow is-next';next.dataset.sanctuaryForceShift='1';next.setAttribute('aria-label','다음 포스 보기');next.textContent='›';
    viewport.append(previous,forces,next);carousel.append(announcer,viewport);card.append(head,carousel);
    if(workspace){
      const tabs=document.createElement('div');
      tabs.className='san-forces';
      for(const [index,force] of team.forces.entries()){
        const tab=document.createElement('button');
        tab.type='button';
        tab.dataset.forceTab=String(index);
        tab.textContent=force.forceNo+'포스　'+force.occupiedCount+'/'+force.capacity;
        tab.addEventListener('click',()=>setForceCarouselIndex(carousel,index,false));
        tabs.append(tab);
      }
      overview.textContent='전체 보기';
      overview.setAttribute('aria-haspopup','dialog');
      overview.className='san-all';
      tabs.append(overview);
      carousel.prepend(tabs);
      const actions=document.createElement('div');
      actions.className='san-management';
      actions.id='sanActions'+team.teamId;
      actions.hidden=true;
      const controls=headActions.querySelectorAll('[data-sanctuary-edit-team],[data-sanctuary-schedule-team],[data-sanctuary-archive-team]');
      if(controls.length){
        if(team.schedule?.kind==='WEEKLY'&&team.schedule.startsOn){
          const start=document.createElement('small');
          start.textContent=team.schedule.startsOn+' 시작';
          actions.append(start);
        }
        actions.append(...controls);
      }
      card.dataset.teamTitle=title.textContent;
      card.dataset.time=teamTime(team);
      card.dataset.mode=teamModeShortLabel(team).replace(/[\[\]]/g,'');
      position.hidden=true;
      head.replaceChildren(actions,headActions);
      headActions.hidden=!headActions.querySelector('button,.sanctuary-management-team-badge');
    }
    return card;
  }

  function visibleTeams(){
    const selected=sanctuaryForSelection();
    return bootstrapData.teams.filter(team=>String(team.sanctuaryId)===String(selected?.id));
  }

  function renderTeams(){
    const root=byId('sanctuaryManagementTeamList');
    if(workspace){byId('sanTeamBar').hidden=true;byId('sanLeaveActions').replaceChildren();}
    root.replaceChildren();
    const addButton=byId('sanctuaryManagementAddTeam');
    addButton.disabled=!bootstrapData.writeEnabled||bootstrapData.actor?.canCreateTeam!==true;
    addButton.title=!addButton.disabled?'새 성역 팀을 생성합니다.':bootstrapData.publicRead?'로그인 후 팀을 생성할 수 있습니다.':'팀 생성 권한이 없습니다.';
    renderRecruitmentSummary();
    if(!bootstrapData.readEnabled){
      byId('sanctuaryManagementTeamStatus').textContent='Server 읽기 플래그가 비활성 상태입니다. 팀 생성도 운영 승인 전까지 열리지 않습니다.';
      root.appendChild(createEmpty('실제 팀 읽기는 아직 열리지 않았습니다.','Server 어댑터 연결은 완료됐으며 별도 승인 전까지 운영 팀 데이터는 표시하지 않습니다.'));
      return;
    }
    const teams=visibleTeams();
    byId('sanctuaryManagementTeamStatus').textContent=bootstrapData.writeEnabled?'Server 팀 데이터를 생성·참여·편집할 수 있습니다.':bootstrapData.publicRead?'운영 팀과 포스는 로그인 없이 볼 수 있습니다. 팀 생성·지원·편집은 로그인 후 사용할 수 있습니다.':value(bootstrapData.rollout?.message)||'읽기 전용으로 Server 팀 데이터를 표시합니다.';
    if(!teams.length){
      root.appendChild(createEmpty('등록된 팀이 없습니다.','선택한 성역에 Server가 반환한 운영 팀이 없습니다.'));
      return;
    }
    teams.forEach(team=>root.appendChild(createTeamCard(team)));
    requestAnimationFrame(()=>{initializeForceCarousels();window.dispatchEvent(new CustomEvent('kinojo:sanctuary-management-rendered'));});
  }

  function dateKeyKst(){return new Date(Date.now()+9*60*60*1000).toISOString().slice(0,10);}
  function shiftDateKey(dateKey,days){const date=new Date(value(dateKey)+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+Number(days||0));return date.toISOString().slice(0,10);}
  function wednesdayStart(dateKey){const date=new Date(value(dateKey)+'T00:00:00Z');const offset=(date.getUTCDay()+4)%7;return shiftDateKey(dateKey,-offset);}
  function weekDateKeys(start){return Array.from({length:7},(_,index)=>shiftDateKey(start,index));}
  function occurrenceTime(item){return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value(item?.startAt)));}
  function selectedOccurrences(source=monthData){return (source?.occurrences||[]).filter(item=>String(item.sanctuaryId)===String(sanctuaryForSelection()?.id));}

  function renderRecruitmentSummary(){
    const root=byId('sanctuaryManagementRecruitmentState');if(!root||!bootstrapData)return;
    const teams=visibleTeams().filter(team=>value(team.mode)==='PARTICIPATION'&&['ACTIVE','FULL'].includes(value(team.status)));
    const forces=teams.flatMap(team=>team.forces||[]);const vacancies=forces.reduce((sum,force)=>sum+Math.max(0,integer(force.vacancyCount)),0);const openForces=forces.filter(force=>force.canSupport&&integer(force.vacancyCount)>0).length;
    root.innerHTML='<div class="sanctuary-management-recruitment-counts"><article><strong>'+escapeHtml(openForces)+'</strong><span>지원 가능한 포스</span></article><article><strong>'+escapeHtml(vacancies)+'</strong><span>남은 캐릭터 자리</span></article></div><p>'+(openForces?'아래 참여 팀의 포스 카드를 눌러 지원할 수 있습니다.':'현재 선택한 성역에는 지원 가능한 빈자리가 없습니다.')+'</p>';
  }

  // The calendar may contain teams from other sanctuaries. Only the selected
  // bootstrap supplies the roster and action buttons for any given team.
  const workspace = !!document.body?.classList?.contains('san-v3');
  let pickedDay='', pickedTeam=workspace?value(new URLSearchParams(location.search).get('team')):'';
  let weekScope=workspace?requestedSanctuary():'';

  function showTeam(id){
    const list=byId('sanctuaryManagementTeamList');
    const cards=Array.from(list.querySelectorAll('[data-sanctuary-team]'));
    const active=cards.find(card=>card.dataset.sanctuaryTeam===value(id))||cards[0];
    const current=active?.dataset.sanctuaryTeam||'';
    for(const card of cards)card.hidden=card!==active;
    const selector=byId('sanTeamSwitch');
    if(selector){
      byId('sanTeamBar').hidden=!active;
      renderOptions(selector,cards.map(c=>[c.dataset.sanctuaryTeam,c.dataset.teamTitle]),current);
    }
    for(const button of document.querySelectorAll('[data-week-team]')){
      button.setAttribute('aria-pressed',String(button.dataset.weekTeam===current&&button.dataset.day===pickedDay));
    }
    const schedule=active?.querySelector('[data-sanctuary-schedule-team]');
    if(schedule)schedule.dataset.occurrence=(monthData?.occurrences||[]).some(item=>value(item.teamId)===current&&item.occurrenceDate===pickedDay)?pickedDay:'';
    for(const leave of byId('sanLeaveActions').children)leave.hidden=leave.dataset.sanctuaryLeaveTeam!==current;
    const edit=byId('sanEditCurrent');
    const actions=active?.querySelector('.san-management');
    edit.hidden=!actions?.querySelector('button');
    if(actions){
      edit.setAttribute('aria-controls',actions.id);
      edit.setAttribute('aria-expanded',String(!actions.hidden));
      edit.textContent=actions.hidden?'팀 관리':'관리 닫기';
    }
    const carousel=active?.querySelector('.sanctuary-management-force-carousel');
    if(carousel)updateForceCarousel(carousel);

  }

  function renderWorkspaceWeek(root){
    const days=weekDateKeys(selectedWeekStart);
    const today=dateKeyKst();
    const scopes=bootstrapData.sanctuaries;
    const items=(monthData?.occurrences||[]).filter(item=>days.includes(item.occurrenceDate))
      .map(item=>({item,scope:scopes.find(s=>String(s.id)===String(item.sanctuaryId))}))
      .filter(({scope})=>scope&&(!weekScope||sanctuaryKey(scope)===weekScope))
      .sort((a,b)=>value(a.item.startAt).localeCompare(value(b.item.startAt)));
    if(!days.includes(pickedDay)){
      pickedDay=items.find(({item})=>value(item.teamId)===pickedTeam)?.item.occurrenceDate||
        (days.includes(today)?today:days[0]);
    }
    if(!pickedTeam){
      const first=items.find(({item,scope})=>item.occurrenceDate===pickedDay&&sanctuaryKey(scope)===selectedSanctuary);
      if(first)pickedTeam=value(first.item.teamId);
    }
    const scopeSelect=byId('sanScope');
    if(scopeSelect){
      byId('sanEntry').hidden=!bootstrapData.entryCatalog?.length;
      byId('sanEntry').onclick=openEntryCatalog;
      if(!scopes.some(s=>sanctuaryKey(s)===weekScope))weekScope='';
      renderOptions(scopeSelect,[['','전체'],...scopes.map((s,i)=>[sanctuaryKey(s),sanctuaryOrder(s,i)+'성역'])],weekScope);
      byId('sanDates').textContent=days[0].slice(5).replace('-','.')+' – '+days[6].slice(5).replace('-','.');
    }
    const add=byId('sanctuaryManagementAddTeam');
    add.dataset.startDay=pickedDay;
    function occurrence({item,scope}){
      const team=selectedDraftTeam(item.teamId);
      const seats=team?' · '+(team.vacancyCount?'빈자리 '+team.vacancyCount:'마감'):'';
      return '<button type="button" class="san-event" data-week-team="'+escapeHtml(item.teamId)+'" data-day="'+escapeHtml(item.occurrenceDate)+'" data-scope="'+escapeHtml(sanctuaryKey(scope))+'" title="'+escapeHtml(item.teamTitle)+'"><b>'+escapeHtml(occurrenceTime(item))+'</b><span>'+escapeHtml(item.teamTitle)+'</span><small>성역 '+escapeHtml(sanctuaryOrder(scope))+escapeHtml(seats)+'</small></button>';
    }
    root.innerHTML=days.map((day,i)=>{
      const events=items.filter(({item})=>item.occurrenceDate===day);
      return '<article class="sanctuary-management-week-day"><button type="button" class="san-day" data-day="'+day+'" aria-pressed="'+(day===pickedDay)+'" aria-label="'+day+' 일정 '+events.length+'건">'+'수목금토일월화'[i]+' <b>'+Number(day.slice(8))+'</b>'+(day===today?'<small>오늘</small>':'')+'<i>'+'•'.repeat(Math.min(4,events.length))+'</i></button><div class="san-events" '+(pickedDay===day?'data-selected':'')+'>'+events.map(occurrence).join('')+(!events.length?'<small>일정 없음</small>':'')+'</div></article>';
    }).join('');
    if(!monthData)root.insertAdjacentHTML('beforeend','<span class="san-loading" role="status">'+escapeHtml(monthError||'일정 조회 중…')+'</span>');
    showTeam(pickedTeam);
  }

  async function chooseWeekItem(day,button){
    pickedDay=day;
    const event=button||Array.from(document.querySelectorAll('[data-week-team]')).find(b=>b.dataset.day===day);
    if(event){
      pickedTeam=event.dataset.weekTeam;
      if(event.dataset.scope!==selectedSanctuary)await selectSanctuary(event.dataset.scope);
    }
    if(bootstrapData)renderWeek();
  }

  function showWeek(open){
    const toggle=byId('sanWeekToggle');
    if(!toggle)return;
    const panel=byId('sanWeekPanel');
    const from=panel.hidden?0:panel.getBoundingClientRect().height;
    panel.getAnimations().forEach(animation=>animation.cancel());
    panel.hidden=false;
    const to=open?panel.scrollHeight:0;
    if(from!==to&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      const slide=panel.animate([{height:from+'px'},{height:to+'px'}],{duration:210,easing:'ease-out'});
      slide.onfinish=()=>{panel.hidden=toggle.getAttribute('aria-expanded')!=='true';};
    }else panel.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent=open?'일정 접기':'주간 일정';
  }

  function bindWorkspace(){
    const toolbar=byId('sanWeekTools');
    if(!toolbar)return;
    byId('sanWeekToggle').addEventListener('click',()=>showWeek(byId('sanWeekToggle').getAttribute('aria-expanded')!=='true'));
    toolbar.addEventListener('click',async event=>{
      const control=event.target.closest('[data-week-step]');
      if(!control||!bootstrapData)return;
      const step=Number(control.dataset.weekStep);
      selectedWeekStart=step?shiftDateKey(selectedWeekStart,7*step):wednesdayStart(dateKeyKst());
      pickedDay=step?selectedWeekStart:dateKeyKst();
      const month=shiftDateKey(selectedWeekStart,3).slice(0,7);
      if(!monthData||monthData.rangeStart>selectedWeekStart||monthData.rangeEnd<shiftDateKey(selectedWeekStart,6))await loadMonth(month);
      else renderWeek();
      if(!step)await chooseWeekItem(pickedDay);
    });
    byId('sanScope').addEventListener('click',async e=>{
      const choice=e.target.closest('button');
      if(!choice)return;
      weekScope=choice.value;
      if(weekScope&&weekScope!==selectedSanctuary){pickedTeam='';await selectSanctuary(weekScope);}
      renderWeek();
    });
    byId('sanTeamSwitch').addEventListener('click',event=>{
      if(!event.target.matches('button'))return;
      pickedTeam=event.target.value;
      pickedDay=document.querySelector('[data-week-team="'+CSS.escape(pickedTeam)+'"]')?.dataset.day||pickedDay;
      renderWeek();
    });
    byId('sanEditCurrent').addEventListener('click',event=>{
      const button=event.currentTarget;
      const actions=byId(button.getAttribute('aria-controls'));
      if(!actions)return;
      actions.hidden=!actions.hidden;
      button.setAttribute('aria-expanded',String(!actions.hidden));
      button.textContent=actions.hidden?'팀 관리':'관리 닫기';
    });
    byId('sanctuaryManagementScheduleState').addEventListener('click',event=>{
      const button=event.target.closest('[data-day]');
      if(button)chooseWeekItem(button.dataset.day,button.matches('[data-week-team]')?button:null);
    });
  }

  function openEntryCatalog(){
    const rows=bootstrapData?.entryCatalog||[];
    if(!rows.length)return;
    const panel=document.createElement('dialog');
    panel.className='sg-panel san-entry';
    panel.setAttribute('aria-label','콘텐츠 입장 기준');
    panel.innerHTML='<header><h2>콘텐츠 입장 기준</h2><button type="button" aria-label="닫기">×</button></header>'
      +'<div class="san-options" role="group" aria-label="콘텐츠"></div>'
      +'<table><thead><tr><th>콘텐츠</th><th>레벨</th><th>PvE 전투력</th></tr></thead><tbody></tbody></table>';
    const tabs=panel.querySelector('.san-options');
    const categories=[...new Set(rows.map(r=>r.category))];
    function select(category){
      renderOptions(tabs,categories.map(c=>[c,c]),category);
      panel.querySelector('tbody').innerHTML=rows.filter(r=>r.category===category).map(r=>
        '<tr><td>'+(r.tier?integer(r.tier)+'티어 · ':'')+escapeHtml(r.name)+(r.mode?' <b>'+escapeHtml(r.mode)+'</b>':'')
        +'</td><td>Lv.'+integer(r.level)+'</td><td>'+(r.power?formatCombatPower(r.power):'—')+'</td></tr>').join('');
    }
    tabs.onclick=e=>{if(e.target.matches('button'))select(e.target.value);};
    panel.querySelector('header button').onclick=()=>panel.close();
    panel.onclose=()=>panel.remove();
    document.body.appendChild(panel);
    select('성역');panel.showModal();
  }
  function renderOptions(group,items,current){
    const focus=group.contains(document.activeElement);
    group.replaceChildren(...items.map(([id,label,short])=>{
      const button=document.createElement('button');
      button.type='button';button.value=id;button.textContent=label;
      if(short){
        button.setAttribute('aria-label',label);button.title=label;
        button.innerHTML='<span>'+escapeHtml(label)+'</span><b>'+escapeHtml(short)+'</b>';
      }
      button.setAttribute('aria-pressed',String(id===current));
      return button;
    }));
    const active=group.querySelector('[aria-pressed=true]');
    if(active){
      group.scrollLeft+=active.getBoundingClientRect().left-group.getBoundingClientRect().left+(active.offsetWidth-group.clientWidth)/2;
      if(focus)active.focus({preventScroll:true});
    }
  }
  function renderWeek(){
    const root=byId('sanctuaryManagementScheduleState');if(!root)return;
    if(!selectedWeekStart)selectedWeekStart=wednesdayStart(dateKeyKst());
    if(workspace&&bootstrapData){renderWorkspaceWeek(root);return;}
    if(!monthData){root.innerHTML='<p class="sanctuary-management-week-empty">'+escapeHtml(monthError||'이번 주 일정을 불러오는 중입니다.')+'</p>';return;}
    const today=dateKeyKst();const labels=['수','목','금','토','일','월','화'];const occurrences=selectedOccurrences();
    root.innerHTML=weekDateKeys(selectedWeekStart).map((day,index)=>{
      const items=occurrences.filter(item=>value(item.occurrenceDate)===day).sort((left,right)=>value(left.startAt).localeCompare(value(right.startAt))).map(item=>{
        const time=occurrenceTime(item);return '<button type="button" class="sanctuary-management-week-event" data-sanctuary-calendar-team="'+escapeHtml(item.teamId)+'" data-sanctuary-calendar-date="'+escapeHtml(day)+'" title="'+escapeHtml(item.teamTitle+' · '+time)+'"><time datetime="'+escapeHtml(value(item.startAt))+'">'+escapeHtml(time)+'</time><span>'+escapeHtml(item.teamTitle)+'</span></button>';
      }).join('');
      return '<article class="sanctuary-management-week-day'+(day===today?' is-today':'')+'"><header><strong>'+labels[index]+'</strong><time datetime="'+day+'">'+Number(day.slice(5,7))+'/'+Number(day.slice(8))+'</time></header><div>'+(items||'<span class="sanctuary-management-week-empty">일정 없음</span>')+'</div></article>';
    }).join('');
  }

  function monthlyCalendarMarkup(){
    if(!calendarMonthData)return '<p class="sanctuary-management-operation-status">'+escapeHtml(calendarMonthError||'월간 일정을 불러오는 중입니다.')+'</p>';
    const occurrences=selectedOccurrences(calendarMonthData);const start=new Date(calendarMonthData.rangeStart+'T00:00:00Z');const end=new Date(calendarMonthData.rangeEnd+'T00:00:00Z');const days=[];
    for(let cursor=new Date(start);cursor<=end;cursor.setUTCDate(cursor.getUTCDate()+1))days.push(cursor.toISOString().slice(0,10));
    const cells=days.map(day=>{const outside=!day.startsWith(calendarMonthData.month);const items=occurrences.filter(item=>value(item.occurrenceDate)===day).map(item=>{const starts=value(item.startAt),time=occurrenceTime(item);return '<button type="button" data-sanctuary-calendar-team="'+escapeHtml(item.teamId)+'" data-sanctuary-calendar-date="'+escapeHtml(day)+'" title="'+escapeHtml(item.teamTitle+' · '+time)+'"><time datetime="'+escapeHtml(starts)+'">'+escapeHtml(time)+'</time><span>'+escapeHtml(item.teamTitle)+'</span></button>';}).join('');return '<div class="sanctuary-management-calendar-day'+(outside?' is-outside':'')+'"><strong>'+Number(day.slice(8))+'</strong><div>'+items+'</div></div>';}).join('');
    return '<div class="sanctuary-management-calendar-controls"><button type="button" data-sanctuary-month-shift="-1" aria-label="이전 달">‹</button><strong>'+escapeHtml(calendarMonthData.month)+'</strong><button type="button" data-sanctuary-month-shift="1" aria-label="다음 달">›</button></div><div class="sanctuary-management-calendar-weekdays" aria-hidden="true"><span>수</span><span>목</span><span>금</span><span>토</span><span>일</span><span>월</span><span>화</span></div><div class="sanctuary-management-calendar-grid" aria-label="'+escapeHtml(calendarMonthData.month)+' 수요일 시작 월간 일정">'+cells+'</div>';
  }

  function renderMonthlyScheduleBody(){const body=operationLayer?.querySelector('[data-monthly-calendar-body]');if(body)body.innerHTML=monthlyCalendarMarkup();}
  function openMonthlySchedule(opener){
    calendarMonthData=monthData;calendarMonthError=monthError;
    openOperationLayer(opener,'<section class="sanctuary-management-operation-dialog is-calendar" role="dialog" aria-modal="true" aria-labelledby="sanctuaryMonthlyScheduleTitle" tabindex="-1"><header><span>MONTHLY SCHEDULE</span><h2 id="sanctuaryMonthlyScheduleTitle">'+escapeHtml(sanctuaryFullLabel(sanctuaryForSelection()))+' 월간 일정</h2><p>수요일부터 화요일까지 같은 Server 일정 회차를 월 단위로 확인합니다.</p></header><div class="sanctuary-management-operation-body" data-monthly-calendar-body>'+monthlyCalendarMarkup()+'</div><footer><button type="button" class="kinojo-btn secondary" data-operation-close>닫기</button></footer></section>');
    const dialog=operationLayer.querySelector('.is-calendar');dialog?.addEventListener('click',async event=>{const shift=event.target.closest('[data-sanctuary-month-shift]');if(shift){shift.disabled=true;calendarMonthData=null;calendarMonthError='';renderMonthlyScheduleBody();try{calendarMonthData=await ServerAdapter.month(shiftedMonth(Number(shift.dataset.sanctuaryMonthShift)||0,calendarMonthData?.month||dialog.dataset.month||selectedMonth));dialog.dataset.month=calendarMonthData.month;}catch(error){calendarMonthError=value(error?.message)||'월간 일정을 불러오지 못했습니다.';}renderMonthlyScheduleBody();return;}const item=event.target.closest('[data-sanctuary-calendar-team]');if(!item)return;const team=selectedDraftTeam(item.dataset.sanctuaryCalendarTeam);if(!team)return;closeOperationLayer();if(workspace){pickedTeam=value(team.teamId);pickedDay=item.dataset.sanctuaryCalendarDate;selectedWeekStart=wednesdayStart(pickedDay);await loadMonth(pickedDay.slice(0,7));}const card=byId('sanctuaryManagementTeamList')?.querySelector('[data-sanctuary-team="'+CSS.escape(String(team.teamId))+'"]');card?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});if(bootstrapData?.writeEnabled&&team.canManageSchedule)openScheduleOperation(team,item,value(item.dataset.sanctuaryCalendarDate));});
    if(dialog)dialog.dataset.month=calendarMonthData?.month||selectedMonth;
  }

  function invalidateMonth(){
    monthRequestSequence+=1;
    monthData=null;monthError='';calendarMonthData=null;calendarMonthError='';
  }
  async function loadMonth(month=selectedMonth){
    const sequence=++monthRequestSequence;selectedMonth=month;monthData=null;monthError='';renderWeek();renderMonthlyScheduleBody();
    try{const data=await ServerAdapter.month(month);if(sequence!==monthRequestSequence)return;monthData=data;renderWeek();renderMonthlyScheduleBody();}
    catch(error){if(sequence!==monthRequestSequence)return;monthError=value(error?.message)||'월간 일정을 불러오지 못했습니다.';renderWeek();renderMonthlyScheduleBody();}
  }

  function shiftedMonth(delta,source=selectedMonth){
    const [year,month]=source.split('-').map(Number);const date=new Date(Date.UTC(year,month-1+delta,1));return date.toISOString().slice(0,7);
  }

  function ensureOperationLayer(){
    if(operationLayer&&document.body.contains(operationLayer))return operationLayer;
    operationLayer=document.createElement('section');operationLayer.className='sanctuary-management-operation-layer';operationLayer.hidden=true;operationLayer.setAttribute('aria-hidden','true');
    operationLayer.addEventListener('click',event=>{if(event.target.closest('[data-operation-close]'))closeOperationLayer();});
    operationLayer.addEventListener('keydown',event=>{
      if(event.key==='Escape'){event.preventDefault();closeOperationLayer();return;}
      if(event.key!=='Tab')return;const items=Array.from(operationLayer.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled])'));if(!items.length)return;
      const first=items[0],last=items.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}
    });
    document.body.appendChild(operationLayer);return operationLayer;
  }

  function openOperationLayer(opener,markup){
    const layer=ensureOperationLayer();operationOpener=opener||document.activeElement;layer.innerHTML='<div class="sanctuary-management-operation-backdrop" data-operation-close></div>'+markup;layer.hidden=false;layer.setAttribute('aria-hidden','false');document.body.classList.add('sanctuary-management-operation-open');
    requestAnimationFrame(()=>layer.querySelector('[role="dialog"]')?.focus());
  }

  function closeOperationLayer(){
    if(bossRoleSession?.saving)return;
    const roleSession=bossRoleSession;bossRoleSession=null;
    if(roleSession?.leaseTimer)window.clearInterval(roleSession.leaseTimer);
    if(roleSession?.acquired)lease(roleSession.team.teamId,'RELEASE',roleSession.leaseToken).catch(()=>{});
    if(!operationLayer)return;operationLayer.hidden=true;operationLayer.setAttribute('aria-hidden','true');operationLayer.replaceChildren();document.body.classList.remove('sanctuary-management-operation-open');
    const target=operationOpener;operationOpener=null;try{target?.focus({preventScroll:true});}catch(_err){target?.focus?.();}
  }

  function scheduleOccurrenceForTeam(team){
    const items=(monthData?.occurrences||[]).filter(item=>Number(item.teamId)===Number(team.teamId)).sort((a,b)=>value(a.startAt).localeCompare(value(b.startAt)));
    return items.find(item=>value(item.occurrenceDate)>=new Date(Date.now()+9*60*60*1000).toISOString().slice(0,10))||items[0]||null;
  }

  function weekdayButtons(selected){
    const labels=[[3,'수'],[4,'목'],[5,'금'],[6,'토'],[7,'일'],[1,'월'],[2,'화']];
    return labels.map(([day,label])=>'<label><input type="checkbox" name="weekdays" value="'+day+'"'+(selected.includes(day)?' checked':'')+'><span>'+label+'</span></label>').join('');
  }

  function openScheduleOperation(team,opener,occurrenceDate=''){
    const schedule=team.schedule||{};const occurrence=scheduleOccurrenceForTeam(team);const baseDate=occurrenceDate||value(occurrence?.occurrenceDate)||value(schedule.startsOn);
    const scopes=(team.scheduleEditScopes||[]).filter(scope=>['OCCURRENCE','FUTURE','ALL'].includes(scope));
    const scopeLabels={OCCURRENCE:'이번 일정만',FUTURE:'이후 일정',ALL:'전체 반복'};
    openOperationLayer(opener,'<form class="sanctuary-management-operation-dialog" role="dialog" aria-modal="true" aria-labelledby="sanctuaryScheduleOperationTitle" tabindex="-1" data-schedule-operation>'
      +'<header><span>SCHEDULE OPERATION</span><h2 id="sanctuaryScheduleOperationTitle">'+escapeHtml(team.title)+' 일정 관리</h2><p>팀 아래 모든 포스에 같은 변경 범위가 적용되며 저장 전 일정 충돌을 다시 확인합니다.</p></header>'
      +'<div class="sanctuary-management-operation-body">'
        +'<fieldset><legend>변경 범위</legend><div class="sanctuary-management-operation-options">'+scopes.map((scope,index)=>'<label><input type="radio" name="scope" value="'+scope+'"'+(index===0?' checked':'')+'><span>'+scopeLabels[scope]+'</span></label>').join('')+'</div></fieldset>'
        +'<div class="sanctuary-management-operation-fields"><label><span>기준/이동 날짜</span><input type="date" name="startsOn" required value="'+escapeHtml(baseDate)+'"></label><label><span>시작 시간</span><input type="time" name="startsAt" step="1800" required value="'+escapeHtml(value(schedule.startsAt).slice(0,5)||'21:00')+'"></label><label><span>진행 시간</span><select name="durationMinutes">'+Array.from({length:24},(_,index)=>(index+1)*30).map(minutes=>'<option value="'+minutes+'"'+(minutes===integer(schedule.durationMinutes)?' selected':'')+'>'+minutes+'분</option>').join('')+'</select></label></div>'
        +'<fieldset><legend>반복 요일</legend><div class="sanctuary-management-operation-weekdays">'+weekdayButtons(Array.isArray(schedule.weekdays)?schedule.weekdays.map(Number):[])+'</div></fieldset>'
        +'<p class="sanctuary-management-operation-status" data-operation-status aria-live="polite">이번 일정·이후 일정·전체 반복 중 하나를 선택하세요.</p>'
      +'</div><footer><button type="button" class="kinojo-btn secondary" data-operation-close>닫기</button><button type="button" class="kinojo-btn danger" data-schedule-stop>선택 범위 종료</button><button type="submit" class="kinojo-btn">변경 저장</button></footer></form>');
    const form=operationLayer.querySelector('[data-schedule-operation]');
    async function submit(operation){
      const data=new FormData(form);const scope=value(data.get('scope'));const startsOn=value(data.get('startsOn'));const status=form.querySelector('[data-operation-status]');
      const schedulePayload={kind:value(schedule.kind)==='ONCE'?'ONCE':'WEEKLY',startsOn,startsAt:value(data.get('startsAt')),durationMinutes:Number(data.get('durationMinutes')),weekdays:Array.from(form.querySelectorAll('input[name="weekdays"]:checked')).map(input=>Number(input.value))};
      if(schedulePayload.kind==='ONCE')schedulePayload.weekdays=[];
      form.querySelectorAll('button,input,select').forEach(control=>control.disabled=true);status.textContent=operation==='UPDATE'?'Server에서 일정 충돌을 확인하고 저장 중입니다.':'선택한 범위의 향후 일정을 종료하고 있습니다.';
      try{await ServerAdapter.command('EDIT_SCHEDULE',{teamId:Number(team.teamId),scope,operation,occurrenceDate:baseDate,schedule:schedulePayload},Number(team.revision),'sm-schedule-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10));closeOperationLayer();await load();window.KinojoToast?.success?.(operation==='UPDATE'?'일정 변경을 저장했습니다.':'선택한 범위의 일정을 종료했습니다.');}
      catch(error){form.querySelectorAll('button,input,select').forEach(control=>control.disabled=false);status.textContent=value(error?.message)||'일정을 변경하지 못했습니다.';status.classList.add('is-error');}
    }
    form.addEventListener('submit',event=>{event.preventDefault();submit('UPDATE');});
    form.querySelector('[data-schedule-stop]').addEventListener('click',()=>submit('STOP'));
  }

  async function openArchiveOperation(team,opener){
    openOperationLayer(opener,'<section class="sanctuary-management-operation-dialog is-archive" role="dialog" aria-modal="true" aria-labelledby="sanctuaryArchiveTitle" tabindex="-1"><header><span>ARCHIVE TEAM</span><h2 id="sanctuaryArchiveTitle">팀 해산 영향 확인</h2><p>Server에서 종료될 일정과 지원 요청을 확인하고 있습니다.</p></header><div class="sanctuary-management-operation-loading" aria-live="polite">영향 범위 불러오는 중…</div><footer><button type="button" class="kinojo-btn secondary" data-operation-close>닫기</button></footer></section>');
    try{
      const preview=await ServerAdapter.archivePreview(team.teamId);if(operationLayer.hidden)return;
      const dialog=operationLayer.querySelector('[role="dialog"]');
      dialog.innerHTML='<header><span>ARCHIVE TEAM</span><h2 id="sanctuaryArchiveTitle">'+escapeHtml(preview.teamTitle)+' 팀을 해산할까요?</h2><p>'+escapeHtml(preview.message)+'</p></header>'
        +'<div class="sanctuary-management-archive-impact"><article><strong>'+escapeHtml(preview.futureOccurrenceCount)+'</strong><span>향후 '+escapeHtml(preview.futureWindowDays)+'일 일정</span></article><article><strong>'+escapeHtml(preview.pendingSupportCount)+'</strong><span>승인 대기 지원</span></article><article><strong>보존</strong><span>편성·감사 이력</span></article></div>'
        +'<label class="sanctuary-management-archive-reason"><span>해산 사유</span><input maxlength="240" value="운영 종료" data-archive-reason></label>'
        +'<p class="sanctuary-management-operation-status" data-operation-status aria-live="polite">해산 후에는 모집 알림과 향후 일정이 즉시 종료됩니다.</p>'
        +'<footer><button type="button" class="kinojo-btn secondary" data-operation-close>취소</button><button type="button" class="kinojo-btn danger" data-archive-confirm>팀 해산</button></footer>';
      dialog.querySelector('[data-archive-confirm]').addEventListener('click',async event=>{const button=event.currentTarget;const status=dialog.querySelector('[data-operation-status]');button.disabled=true;status.textContent='팀과 향후 일정·지원 대기를 Server에서 종료하고 있습니다.';try{await ServerAdapter.command('ARCHIVE_TEAM',{teamId:Number(team.teamId),reason:value(dialog.querySelector('[data-archive-reason]').value)||'운영 종료'},Number(team.revision),'sm-archive-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10));closeOperationLayer();await load();window.KinojoToast?.success?.('팀을 해산했습니다. 편성과 감사 이력은 보존됩니다.');}catch(error){button.disabled=false;status.textContent=value(error?.message)||'팀을 해산하지 못했습니다.';status.classList.add('is-error');}});
      dialog.querySelector('[data-archive-reason]')?.focus();
    }catch(error){const loading=operationLayer.querySelector('.sanctuary-management-operation-loading');if(loading)loading.textContent=value(error?.message)||'팀 해산 영향을 불러오지 못했습니다.';}
  }

  function selectedDraftTeam(teamId){
    return bootstrapData?.teams.find(team=>String(team.teamId)===String(teamId))||null;
  }

  async function saveTeamDraft(model){
    if(!bootstrapData?.writeEnabled)throw new Error('Server 쓰기 기능이 아직 활성화되지 않았습니다.');
    const source=model&&typeof model==='object'?model:{};
    const teamId=Number(source.teamId||0);
    const status=value(source.status);
    const mode=value(source.mode).toUpperCase()==='PARTICIPATION'?'PARTICIPATION':'FIXED';
    const joinPolicy=mode==='PARTICIPATION'&&value(source.joinPolicy).toUpperCase()==='APPROVAL'?'APPROVAL':'INSTANT';
    const command=teamId&&mode==='PARTICIPATION'?(['ACTIVE','FULL'].includes(status)?'UPDATE_PARTICIPATION_TEAM':'UPDATE_PARTICIPATION_TEAM_DRAFT'):teamId&&['ACTIVE','FULL'].includes(status)?'UPDATE_FIXED_TEAM':teamId?'UPDATE_TEAM_DRAFT':'CREATE_TEAM';
    const payload={
      sanctuaryCode:value(source.sanctuaryCode),
      title:value(source.title),
      activity:value(source.activity),
      mode,
      joinPolicy,
      schedule:source.schedule&&typeof source.schedule==='object'?source.schedule:{}
    };
    if(teamId){payload.teamId=teamId;payload.leaseToken=value(source.leaseToken);}
    const result=await ServerAdapter.command(command,payload,teamId?Number(source.revision):null,value(source.requestKey));
    await load();
    return result;
  }

  async function saveFixedDraft(model){return saveTeamDraft(Object.assign({},model,{mode:'FIXED',joinPolicy:'INSTANT'}));}

  async function saveComposition(model){
    if(!bootstrapData?.writeEnabled)throw new Error('Server 쓰기 기능이 아직 활성화되지 않았습니다.');
    const source=model&&typeof model==='object'?model:{};const teamId=Number(source.teamId||0);
    const composition=Array.isArray(source.composition)?source.composition.map(force=>({
      sourceForceId:Number(force?.sourceForceId)||null,
      difficulty:normalizeDifficulty(force?.difficulty||source.difficulty||'NORMAL'),
      slots:Array.isArray(force?.slots)?force.slots.map(slot=>({partyNo:Number(slot?.partyNo),slotNo:Number(slot?.slotNo),characterId:Number(slot?.characterId)||null,mainCharacterId:Number(slot?.mainCharacterId)||null,assignmentKind:['RANDOM_ALT','TEAM_GUEST'].includes(value(slot?.assignmentKind).toUpperCase())?value(slot.assignmentKind).toUpperCase():'ACTUAL_CHARACTER',guestId:value(slot?.guestId)||null,familyRoot:value(slot?.familyRoot)||null,familyRole:['MAIN','ALT'].includes(value(slot?.familyRole).toUpperCase())?value(slot.familyRole).toUpperCase():null,requiredClassCode:SLOT_CLASS_CODES.includes(value(slot?.requiredClassCode).toUpperCase())?value(slot?.requiredClassCode).toUpperCase():'ALL',placementLocked:slot?.placementLocked===true,...(Object.prototype.hasOwnProperty.call(slot||{},'bossRoles')?{bossRoles:slot.bossRoles}:{})})):[],
      requirements:Array.isArray(force?.requirements)?force.requirements.map(rule=>({scopeType:value(rule?.scopeType).toUpperCase(),partyNo:rule?.partyNo==null?null:Number(rule.partyNo),ruleType:value(rule?.ruleType).toUpperCase(),minimumCount:Number(rule?.minimumCount),powerThreshold:rule?.powerThreshold==null?null:Number(rule.powerThreshold),itemLevelThreshold:rule?.itemLevelThreshold==null?null:Number(rule.itemLevelThreshold)})):[]
    })):[];
    if(!composition.length||composition.length>9||composition.some(force=>force.slots.length!==10||force.slots.some(slot=>![1,2].includes(slot.partyNo)||slot.slotNo<1||slot.slotNo>5)))throw new Error('포스 편성안을 다시 확인해 주세요.');
    const payload={
      teamId:teamId||null,
      sanctuaryCode:value(source.sanctuaryCode),
      title:value(source.title),
      activity:value(source.activity),
      difficulty:value(source.difficulty||'NORMAL').toUpperCase()==='HARD'?'HARD':'NORMAL',
      mode:value(source.mode).toUpperCase()==='PARTICIPATION'?'PARTICIPATION':'FIXED',
      joinPolicy:value(source.joinPolicy).toUpperCase()==='APPROVAL'?'APPROVAL':'INSTANT',
      schedule:source.schedule&&typeof source.schedule==='object'?source.schedule:{},
      composition,
      compositionRulesVersion:2,
      leaseToken:value(source.leaseToken),
      balanceProposalToken:value(source.balanceProposalToken),
      teamEditorContract:554,placementMode:value(source.placementMode),balanceSeed:value(source.balanceSeed),rebalanceOnce:source.rebalanceOnce===true,unlockedSlotIds:Array.isArray(source.unlockedSlotIds)?source.unlockedSlotIds.filter(Number.isSafeInteger):[]
    };
    if(Array.isArray(source.todayOnly)&&source.todayOnly.length)payload.todayOnly=source.todayOnly.map(({id,rev})=>({id,rev}));
    const result=await ServerAdapter.command('SAVE_COMPOSITION',payload,teamId?Number(source.revision):null,value(source.requestKey));
    await load();return result;
  }

  async function addForce(teamId,expectedRevision,requestKey,leaseToken){
    if(!bootstrapData?.writeEnabled)throw new Error('Server 쓰기 기능이 아직 활성화되지 않았습니다.');
    const normalizedTeamId=Number(teamId||0);
    if(!Number.isSafeInteger(normalizedTeamId)||normalizedTeamId<1)throw new Error('포스를 추가할 팀을 다시 선택해 주세요.');
    const result=await ServerAdapter.command('ADD_FORCE',{teamId:normalizedTeamId,leaseToken:value(leaseToken)},Number(expectedRevision)||null,value(requestKey));
    await load();
    return result;
  }

  async function setSlot(teamId,forceId,partyNo,slotNo,characterId,expectedRevision,requestKey,leaseToken){
    if(!bootstrapData?.writeEnabled)throw new Error('Server 쓰기 기능이 아직 활성화되지 않았습니다.');
    const payload={
      teamId:Number(teamId),
      forceId:Number(forceId),
      partyNo:Number(partyNo),
      slotNo:Number(slotNo),
      characterId:Number(characterId),
      leaseToken:value(leaseToken)
    };
    if(!Number.isSafeInteger(payload.teamId)||payload.teamId<1||!Number.isSafeInteger(payload.forceId)||payload.forceId<1||![1,2].includes(payload.partyNo)||payload.slotNo<1||payload.slotNo>5||!Number.isSafeInteger(payload.characterId)||payload.characterId<1){
      throw new Error('캐릭터를 추가할 슬롯을 다시 선택해 주세요.');
    }
    const result=await ServerAdapter.command('SET_SLOT',payload,Number(expectedRevision)||null,value(requestKey));
    await load();
    return result;
  }

  async function lease(teamId,action,leaseToken){
    const api=window.KinojoSupabase;
    if(!api||typeof api.runSanctuaryManagementLease!=='function')throw new Error('편집 잠금 Server 어댑터를 불러오지 못했습니다.');
    return api.runSanctuaryManagementLease(Number(teamId),value(action),value(leaseToken));
  }

  async function publishTeam(teamId,expectedRevision,requestKey,leaseToken){
    const result=await ServerAdapter.command('PUBLISH_TEAM',{teamId:Number(teamId),leaseToken:value(leaseToken)},Number(expectedRevision)||null,value(requestKey));
    await load();return result;
  }

  async function submitSupport(teamId,assignments,requestKey){
    const normalized=Array.isArray(assignments)?assignments.map(item=>value(item.assignmentKind).toUpperCase()==='RANDOM_ALT'?{forceId:Number(item.forceId),assignmentKind:'RANDOM_ALT',mainCharacterId:Number(item.mainCharacterId)}:{forceId:Number(item.forceId),assignmentKind:'ACTUAL_CHARACTER',characterId:Number(item.characterId)}):[];
    const actualIds=normalized.filter(item=>item.assignmentKind==='ACTUAL_CHARACTER').map(item=>item.characterId);
    if(!normalized.length||normalized.length>9||normalized.some(item=>!Number.isSafeInteger(item.forceId)||item.forceId<1||(item.assignmentKind==='RANDOM_ALT'?(!Number.isSafeInteger(item.mainCharacterId)||item.mainCharacterId<1):(!Number.isSafeInteger(item.characterId)||item.characterId<1)))||new Set(normalized.map(item=>item.forceId)).size!==normalized.length||new Set(actualIds).size!==actualIds.length)throw new Error('포스와 캐릭터를 1:1로 하나 이상 선택해 주세요.');
    const result=await ServerAdapter.command('SUBMIT_SUPPORT',{teamId:Number(teamId),assignments:normalized},null,value(requestKey));await load();return result;
  }

  async function decideSupport(supportBatchId,decision,note,requestKey){
    const normalized=value(decision).toUpperCase();if(!['APPROVE','REJECT'].includes(normalized))throw new Error('승인 또는 거절을 선택해 주세요.');
    const result=await ServerAdapter.command('DECIDE_SUPPORT',{supportBatchId:Number(supportBatchId),decision:normalized,note:value(note).slice(0,240)},null,value(requestKey));await load();return result;
  }

  async function cancelSupport(supportBatchId,requestKey){
    const result=await ServerAdapter.command('CANCEL_SUPPORT',{supportBatchId:Number(supportBatchId)},null,value(requestKey));await load();return result;
  }

  function leaveTeam(team,opener){
    const key='sm-leave-'+crypto.randomUUID();
    openOperationLayer(opener,'<section class="sanctuary-management-operation-dialog" role="dialog" aria-modal="true" aria-label="참가 취소"><header><h2>팀 참가 취소</h2><p>이 팀에 참여·승인 대기 중인 내 캐릭터를 모두 뺍니다. 균형 배치 팀은 남은 인원을 다시 배치합니다.</p></header><p data-leave-status role="status"></p><footer><button type="button" data-leave-confirm>참가 취소하기</button><button type="button" data-operation-close>닫기</button></footer></section>');
    operationLayer.querySelector('[data-leave-confirm]').addEventListener('click',async event=>{
      const button=event.currentTarget;button.disabled=true;const status=operationLayer.querySelector('[data-leave-status]');status.textContent='참가 취소를 처리하고 있습니다.';
      try{await ServerAdapter.command('LEAVE_TEAM',{teamId:team.teamId,teamEditorContract:554},null,key);closeOperationLayer();await load();}
      catch(error){button.disabled=false;status.textContent=value(error?.message)||'참가 취소를 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.';}
    });
  }

  async function moveSlot(teamId,fromSlotId,toSlotId,expectedRevision,requestKey,leaseToken){
    const result=await ServerAdapter.command('MOVE_SLOT',{teamId:Number(teamId),fromSlotId:Number(fromSlotId),toSlotId:Number(toSlotId),leaseToken:value(leaseToken)},Number(expectedRevision)||null,value(requestKey));
    await load();return result;
  }

  async function archiveTeam(teamId,expectedRevision,requestKey,reason='운영 종료'){
    const result=await ServerAdapter.command('ARCHIVE_TEAM',{teamId:Number(teamId),reason:value(reason)||'운영 종료'},Number(expectedRevision)||null,value(requestKey));
    await load();return result;
  }

  async function searchCharacter(teamId,query){return ServerAdapter.searchCharacter(teamId,query);}
  async function registerCharacter(teamId,candidateId,relationType,mainCharacterId,mainCandidateId=null,listSyncEnabled=true,requestKey=''){return ServerAdapter.registerCharacter(teamId,candidateId,relationType,mainCharacterId,mainCandidateId,listSyncEnabled,requestKey);}
  async function retryCharacterList(registrationId){return ServerAdapter.retryCharacterList(registrationId);}
  async function linkedAlts(teamId,mainCharacterId,forceId=null){
    const api=window.KinojoSupabase;
    if(!api||typeof api.getSanctuaryManagementLinkedAlts!=='function')throw new Error('연결된 부캐 Server 어댑터를 불러오지 못했습니다.');
    return validateLinkedAlts(await api.getSanctuaryManagementLinkedAlts(Number(teamId),Number(mainCharacterId),forceId==null?null:Number(forceId)));
  }

  async function balanceProposal(teamId,expectedRevision,leaseToken,stableSeed,lockOverrides){
    const api=window.KinojoSupabase;
    if(!api||typeof api.getSanctuaryManagementBalanceProposal!=='function')throw new Error('균형 배치 Server 어댑터를 불러오지 못했습니다.');
    const result=await api.getSanctuaryManagementBalanceProposal(Number(teamId),Number(expectedRevision),value(leaseToken),value(stableSeed),lockOverrides);
    const assignments=Array.isArray(result?.assignments)?result.assignments:[];
    const excluded=Array.isArray(result?.excluded)?result.excluded:[];
    if(!value(result?.proposalToken)||!value(result?.expiresAt)||assignments.some(item=>integer(item?.supportItemId)<1||integer(item?.slotId)<1||integer(item?.forceId)<1||integer(item?.characterId)<1||!value(item?.characterName))){
      throw new Error('균형 배치 제안 응답이 올바르지 않습니다.');
    }
    return Object.assign({},result,{assignments,excluded,beforeAverages:Array.isArray(result.beforeAverages)?result.beforeAverages:[],afterAverages:Array.isArray(result.afterAverages)?result.afterAverages:[]});
  }

  async function previewComposition(model){
    const api=window.KinojoSupabase;
    if(typeof api?.runSanctuaryManagementTeamEditor!=='function')throw new Error('페이지를 새로고침한 뒤 팀 편집을 다시 열어 주세요.');
    const result=await api.runSanctuaryManagementTeamEditor('composition-preview',{payload:model});
    if(result?.ok!==true||!Array.isArray(result.composition)||result.composition.length!==model.composition.length)throw new Error(value(result?.message)||'배치 계산 결과를 확인하지 못했습니다.');
    return result;
  }
  async function prepareTeamGuest(teamId,candidateId=null,characterId=null){
    const api=window.KinojoSupabase;
    if(typeof api?.runSanctuaryManagementTeamEditor!=='function')throw new Error('팀 편집 기능을 새로고침해 주세요.');
    const result=await api.runSanctuaryManagementTeamEditor('team-guest',{teamId:Number(teamId)||null,candidateId,characterId});
    if(result?.ok!==true)throw new Error(value(result?.message)||'게스트 조회 결과를 준비하지 못했습니다.');
    return validateCharacterCard(result.character);
  }
  async function releaseTeamGuests(guestIds){
    if(!guestIds.length)return;
    const api=window.KinojoSupabase;
    if(typeof api?.runSanctuaryManagementTeamEditor==='function')await api.runSanctuaryManagementTeamEditor('release-guests',{guestIds});
  }

  function transitionCount(value){return new Intl.NumberFormat('ko-KR').format(integer(value));}
  function transitionStatus(status){const normalized=value(status).toUpperCase();return '<span class="sanctuary-management-transition-status is-'+escapeHtml(normalized.toLowerCase())+'">'+escapeHtml(normalized||'PENDING')+'</span>';}
  function transitionTargetIds(item){
    const ids=Array.isArray(item?.ids)?item.ids:Array.isArray(item?.occupiedIds)?item.occupiedIds:[];
    if(!ids.length)return '';
    const text=ids.map(value).filter(Boolean).join(', ');
    if(ids.length<=14)return '<small>ID '+escapeHtml(text)+'</small>';
    return '<details><summary>ID '+transitionCount(ids.length)+'개 보기</summary><small>'+escapeHtml(text)+'</small></details>';
  }
  function transitionTargetGroup(title,items){
    const rows=(Array.isArray(items)?items:[]).map(item=>'<article><div><strong>'+escapeHtml(value(item.object))+'</strong><span>'+escapeHtml(value(item.reason))+'</span>'+transitionTargetIds(item)+'</div><em>'+transitionCount(item.rowCount)+'행'+(item.occupiedRowCount==null?'':' · 점유 '+transitionCount(item.occupiedRowCount))+'</em></article>').join('');
    return '<section class="sanctuary-management-transition-target-group"><h3>'+escapeHtml(title)+'</h3><div>'+(rows||'<p>대상 없음</p>')+'</div></section>';
  }
  function transitionReportMarkup(report){
    const legacy=report.cardComparison?.legacy||{};const server=report.cardComparison?.server||{};
    const legacySchedule=report.scheduleComparison?.legacy||{};const serverSchedule=report.scheduleComparison?.server||{};
    const evidence=Array.isArray(report.evidence)?report.evidence:[];const checks=Array.isArray(report.operations?.checks)?report.operations.checks:[];
    const approved=report.approval?.approved===true;const ready=report.readyForApproval===true;
    const targetLabels={preserve:'유지',migrate:'이관',archive:'보관·해산',initialize:'초기화',stop:'중지'};
    const approvalHtml=approved
      ? '<section class="sanctuary-management-transition-approval is-approved"><strong>전환 범위 승인 완료</strong><span>'+escapeHtml(value(report.approval.approvedAt))+' · 실제 초기화와 전환은 Stage 7에서 재검증 후 실행합니다.</span></section>'
      : ready
        ? '<section class="sanctuary-management-transition-approval" data-transition-approval><strong>최종 전환 범위 승인</strong><p>아래 다섯 범위를 모두 확인하고 확인 문구 <b>전환 범위 승인</b>을 입력해야 합니다. 이 승인은 실행 허가를 기록할 뿐 지금 데이터를 변경하지 않습니다.</p><div class="sanctuary-management-transition-confirm-list">'+Object.entries(targetLabels).map(([key,label])=>'<label><input type="checkbox" value="'+escapeHtml(key)+'"><span>'+escapeHtml(label)+' 범위 확인</span></label>').join('')+'</div><label class="sanctuary-management-transition-confirm-input"><span>확인 문구</span><input type="text" maxlength="20" autocomplete="off" placeholder="전환 범위 승인"></label><p class="sanctuary-management-transition-approval-state" data-transition-approval-state aria-live="polite">0/5 범위를 확인했습니다. 남은 5개 범위를 확인해 주세요.</p></section>'
        : '<section class="sanctuary-management-transition-approval is-blocked"><strong>승인 대기</strong><span>미해결 검증 '+transitionCount(report.unresolvedCount)+'건을 먼저 해결해야 합니다.</span></section>';
    return '<section class="sanctuary-management-operation-dialog is-transition" role="dialog" aria-modal="true" aria-labelledby="sanctuaryTransitionTitle" tabindex="-1">'
      +'<header><span>STAGE 6 · PARALLEL OPERATION</span><h2 id="sanctuaryTransitionTitle">병행 운영·전환 검수</h2><p>기존 시트 기반 영역과 신규 Server 영역의 차이, 운영 시험, 롤백 복구, 초기화 후보를 한 화면에서 확인합니다.</p></header>'
      +'<div class="sanctuary-management-operation-body sanctuary-management-transition-body">'
      +'<section class="sanctuary-management-transition-overview"><article><span>판정</span><strong class="'+(ready?'is-pass':'is-warn')+'">'+(ready?'승인 가능':'검증 필요')+'</strong><small>미해결 '+transitionCount(report.unresolvedCount)+'건</small></article><article><span>비교 월</span><strong>'+escapeHtml(value(report.scheduleComparison?.month))+'</strong><small>수요일~화요일</small></article><article><span>운영 명령</span><strong>'+transitionCount(report.operations?.commandCount)+'</strong><small>감사 '+transitionCount(report.operations?.auditEventCount)+'건</small></article><article><span>범위 해시</span><strong>'+escapeHtml(value(report.scopeHash).slice(0,8))+'</strong><small>대상 변경 감지</small></article></section>'
      +'<section class="sanctuary-management-transition-section"><header><h3>6-2 성역 카드 비교</h3>'+transitionStatus(evidence.find(item=>item.stageItem==='6-2')?.status)+'</header><p>'+escapeHtml(value(report.cardComparison?.explanation))+'</p><div class="sanctuary-management-transition-compare"><article><span>기존 Sheet DB</span><strong>'+transitionCount(legacy.teamCount)+'팀 · '+transitionCount(legacy.partyCount)+'파티</strong><small>'+transitionCount(legacy.occupiedSlotCount)+'/'+transitionCount(legacy.slotCount)+' 슬롯 점유</small></article><article><span>신규 Server DB</span><strong>'+transitionCount(server.teamCount)+'팀 · '+transitionCount(server.forceCount)+'포스</strong><small>'+transitionCount(server.occupiedSlotCount)+'/'+transitionCount(server.slotCount)+' 슬롯 점유</small></article></div></section>'
      +'<section class="sanctuary-management-transition-section"><header><h3>6-3 일정 결과 비교</h3>'+transitionStatus(evidence.find(item=>item.stageItem==='6-3')?.status)+'</header><p>'+escapeHtml(value(report.scheduleComparison?.explanation))+'</p><div class="sanctuary-management-transition-compare"><article><span>기존 일정</span><strong>'+transitionCount(legacySchedule.scheduleCount)+'개</strong><small>표시 범위 '+transitionCount(legacySchedule.monthOccurrenceCount)+'회</small></article><article><span>신규 팀 일정</span><strong>'+transitionCount(serverSchedule.activeRuleCount)+'개 규칙</strong><small>표시 범위 '+transitionCount(serverSchedule.monthOccurrenceCount)+'회</small></article></div></section>'
      +'<section class="sanctuary-management-transition-section"><header><h3>6-4·6-5 운영·장애 검증</h3>'+transitionStatus(checks.every(item=>item.status==='PASS')?'PASS':'FAIL')+'</header><div class="sanctuary-management-transition-checks">'+checks.map(item=>'<article>'+transitionStatus(item.status)+'<span>'+escapeHtml(value(item.label))+'</span><small>실패 '+transitionCount(item.failureCount)+'</small></article>').join('')+'</div><div class="sanctuary-management-transition-evidence">'+evidence.filter(item=>['6-4','6-5'].includes(item.stageItem)).map(item=>'<article>'+transitionStatus(item.status)+'<div><strong>'+escapeHtml(value(item.stageItem))+'</strong><span>'+escapeHtml(value(item.source))+'</span></div></article>').join('')+'</div></section>'
      +'<section class="sanctuary-management-transition-section"><header><h3>6-6 롤백·전환 대상</h3>'+transitionStatus(report.rollback?.restored===true?'PASS':'PENDING')+'</header><p>'+(report.rollback?.restored===true?'PILOT → CLOSED → PILOT 복구가 운영 환경에서 확인되었습니다.':'운영 롤백 복구 연습이 아직 기록되지 않았습니다.')+'</p><div class="sanctuary-management-transition-targets">'+transitionTargetGroup('유지',report.targets?.preserve)+transitionTargetGroup('이관',report.targets?.migrate)+transitionTargetGroup('보관·해산',report.targets?.archive)+transitionTargetGroup('초기화',report.targets?.initialize)+transitionTargetGroup('중지',report.targets?.stop)+'</div><p class="sanctuary-management-transition-policy">'+escapeHtml(value(report.targets?.executionPolicy))+'</p></section>'
      +approvalHtml+'</div><footer><button class="kinojo-btn secondary" type="button" data-operation-close>닫기</button>'+(ready&&!approved?'<button class="kinojo-btn" type="button" data-transition-approve disabled>전환 범위 승인</button>':'')+'</footer></section>';
  }

  function bindTransitionApproval(report){
    const section=operationLayer?.querySelector('[data-transition-approval]');const button=operationLayer?.querySelector('[data-transition-approve]');
    if(!section||!button)return;
    const checks=Array.from(section.querySelectorAll('input[type="checkbox"]'));const confirmation=section.querySelector('input[type="text"]');const state=section.querySelector('[data-transition-approval-state]');
    const update=()=>{const checkedCount=checks.filter(item=>item.checked).length;const confirmationValue=value(confirmation?.value);const phraseReady=confirmationValue==='전환 범위 승인';const ready=checks.length===5&&checkedCount===5&&phraseReady;button.disabled=!ready;if(state){state.classList.remove('is-error');state.classList.toggle('is-ready',ready);state.textContent=ready?'5/5 범위와 확인 문구가 일치합니다. 승인할 수 있으며 Stage 7 실행은 별도 단계입니다.':checkedCount<5?checkedCount+'/5 범위를 확인했습니다. 남은 '+(5-checkedCount)+'개 범위를 확인해 주세요.':confirmationValue?'5/5 범위를 확인했습니다. 확인 문구가 일치하지 않습니다.':'5/5 범위를 확인했습니다. 확인 문구 “전환 범위 승인”을 입력해 주세요.';}};
    checks.forEach(input=>input.addEventListener('change',update));confirmation?.addEventListener('input',update);confirmation?.addEventListener('compositionend',update);update();
    button.addEventListener('click',async()=>{
      if(button.disabled)return;button.disabled=true;button.textContent='승인 기록 중';if(state)state.textContent='Server에서 범위 해시와 검증 결과를 다시 확인하고 있습니다.';
      try{const result=await ServerAdapter.approveTransition(value(report.scheduleComparison?.month)||selectedMonth,report,value(confirmation?.value));window.KinojoToast?.success?.(value(result.message)||'전환 범위가 승인되었습니다.');closeOperationLayer();await load();}
      catch(error){button.textContent='전환 범위 승인';button.disabled=false;if(state){state.textContent=value(error?.message)||'전환 범위를 승인하지 못했습니다.';state.classList.remove('is-ready');state.classList.add('is-error');}}
    });
  }

  async function openTransitionReview(opener){
    openOperationLayer(opener,'<section class="sanctuary-management-operation-dialog is-transition" role="dialog" aria-modal="true" aria-labelledby="sanctuaryTransitionLoading" tabindex="-1"><header><span>STAGE 6 · PARALLEL OPERATION</span><h2 id="sanctuaryTransitionLoading">병행 운영·전환 검수</h2><p>Server에서 비교·운영·복구·초기화 범위를 계산합니다.</p></header><div class="sanctuary-management-operation-loading">전환 검수 자료를 불러오는 중입니다.</div><footer><button class="kinojo-btn secondary" type="button" data-operation-close>닫기</button></footer></section>');
    try{const report=await ServerAdapter.transitionReport(selectedMonth);if(operationLayer?.hidden)return;openOperationLayer(opener,transitionReportMarkup(report));bindTransitionApproval(report);}
    catch(error){if(operationLayer?.hidden)return;openOperationLayer(opener,'<section class="sanctuary-management-operation-dialog is-transition" role="dialog" aria-modal="true" aria-labelledby="sanctuaryTransitionError" tabindex="-1"><header><span>STAGE 6 · PARALLEL OPERATION</span><h2 id="sanctuaryTransitionError">전환 검수 자료를 불러오지 못했습니다.</h2><p>'+escapeHtml(value(error?.message)||'잠시 후 다시 시도해 주세요.')+'</p></header><footer><button class="kinojo-btn secondary" type="button" data-operation-close>닫기</button></footer></section>');}
  }

  function renderTransitionReview(data){
    const button=byId('sanctuaryManagementTransitionReview');const state=byId('sanctuaryManagementAdminState')?.querySelector('span');const review=data.transitionReview||{};
    if(!button)return;
    if(review.completed){button.hidden=true;if(state)state.textContent='Stage 7 전환이 완료되었습니다. 권한이 있는 팀은 편집·카드 이동·팀 해산을 사용할 수 있습니다.';return;}
    button.hidden=!review.canReview;
    if(!review.canReview){if(state)state.textContent='권한이 있는 팀은 편집·카드 이동·팀 해산을 사용할 수 있습니다.';return;}
    button.textContent=review.approved?'전환 승인됨':'전환 검수';button.classList.toggle('is-approved',review.approved);
    if(state)state.textContent=review.approved?'전환 범위가 승인되었습니다. Stage 7 실행 전 다시 검증합니다.':review.unresolvedCount?'병행 운영 검수 '+transitionCount(review.unresolvedCount)+'건이 남아 있습니다.':'비교·복구 결과를 확인하고 전환 범위를 승인할 수 있습니다.';
  }

  window.KinojoSanctuaryManagementDraftBridge=Object.freeze({bossRoleMarkup,roleGrid,toggleRole,
    kind:'SERVER_ONLY_DRAFT',
    schemaVersion:SCHEMA_VERSION,
    snapshot(){return bootstrapData;},
    findTeam:selectedDraftTeam,
    saveTeamDraft,
    saveFixedDraft,
    saveComposition,
    addForce,
    setSlot,
    lease,
    publishTeam,
    moveSlot,
    archiveTeam,
    searchCharacter,
    registerCharacter,
    retryCharacterList,
    linkedAlts,
    balanceProposal,
    previewComposition,
    prepareTeamGuest,
    releaseTeamGuests,
    reload:load
  });

  window.KinojoSanctuaryManagementSupportBridge=Object.freeze({
    kind:'SERVER_ONLY_SUPPORT',schemaVersion:SCHEMA_VERSION,
    snapshot(){return bootstrapData;},findTeam:selectedDraftTeam,submitSupport,decideSupport,cancelSupport,reload:load
  });
  window.KinojoSanctuaryManagementCopyBridge=Object.freeze({
    kind:'BROWSER_IMAGE_COPY',schemaVersion:SCHEMA_VERSION,
    snapshot(){return bootstrapData;},findTeam:selectedDraftTeam,selectedSanctuary:sanctuaryForSelection
  });

  function applyDeepLink(){
    if(deepLinkApplied||!bootstrapData)return;const params=new URLSearchParams(location.search);
    if(params.get('view')==='schedule'){
      const panel=byId('sanctuaryManagementSchedulePanel');if(!panel)return;deepLinkApplied=true;
      showWeek(true);
      panel.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});panel.classList.add('is-deep-linked');setTimeout(()=>panel.classList.remove('is-deep-linked'),2400);return;
    }
    const teamId=Number(params.get('team')||0);if(!teamId)return;
    const team=selectedDraftTeam(teamId);if(!team)return;deepLinkApplied=true;
    const card=byId('sanctuaryManagementTeamList')?.querySelector('[data-sanctuary-team="'+CSS.escape(String(teamId))+'"]');card?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'center'});card?.classList.add('is-deep-linked');setTimeout(()=>card?.classList.remove('is-deep-linked'),2400);
    if(params.get('support')==='1'&&bootstrapData.writeEnabled){const forceId=Number(params.get('force')||team.forces?.find(force=>force.canSupport)?.forceId||0);const trigger=card?.querySelector('[data-sanctuary-support-force="'+CSS.escape(String(forceId))+'"]');if(trigger)setTimeout(()=>window.KinojoSanctuaryManagementSupportUI?.open?.(team,forceId,trigger),180);}
  }

  function renderBootstrap(data,preferredSanctuary=''){
    bootstrapData=data;
    pendingBootstrapData=null;
    currentBootstrapFingerprint=bootstrapFingerprint(data);
    selectedSanctuary=value(preferredSanctuary)||value(data.selectedSanctuaryCode)||resolveInitialSelection(data);
    if(!data.sanctuaries.some(item=>sanctuaryKey(item)===selectedSanctuary))selectedSanctuary=resolveInitialSelection(data);
    currentRevisionKey=value(data.revisionKey)||currentBootstrapFingerprint;
    bootstrapCache.set(bootstrapCacheKey(selectedSanctuary),data);
    byId('sanctuaryManagementContract').textContent=contractLabel(data);
    renderSanctuaryBanner();
    setFlagState('sanctuaryManagementReadState',data.readEnabled);
    renderWriteState(data);
    renderScope();
    renderRefreshIndicator(false);
    renderTeams();
    renderTransitionReview(data);
    if(!monthData)loadMonth(selectedMonth);
    else if(workspace)renderWeek();
    byId('sanctuaryManagementContent').hidden=false;
    if(data.readEnabled){
      if(data.publicRead){
        setAccess('ready','성역 팀과 일정을 공개 보기로 표시합니다.','팀·포스·일정은 로그인 없이 볼 수 있습니다. 팀 생성·지원·편집은 로그인 후 사용할 수 있습니다.');
      }else if(data.rollout.mode==='PILOT'&&data.writeEnabled){
        setAccess('ready','성역 시험 운영이 활성화되었습니다.','승인된 시험 사용자로 팀 생성·참여·편집·해산을 검수할 수 있습니다.');
      }else if(data.rollout.mode==='PILOT'){
        setAccess('ready','성역 관리 시험 운영을 읽기 전용으로 확인할 수 있습니다.','신규 쓰기는 승인된 시험 사용자만 사용할 수 있습니다. 기존 성역·스케줄 이용에는 영향이 없습니다.');
      }else{
        setAccess('ready','성역 팀과 참여 모집이 연결되었습니다.',data.writeEnabled?'로그인 이용자는 팀 생성·참여 지원을 사용할 수 있고, 권한 보유자는 팀 편집·해산·승인을 처리할 수 있습니다.':'현재 읽기 전용 상태입니다.');
      }
    }else{
      setAccess('rollout','Server 연결은 완료됐고 실제 팀 읽기는 준비 중입니다.','신규 read/write 플래그는 그대로 비활성 상태이며 기존 성역·스케줄·시트 데이터는 변경하지 않습니다.');
    }
    if(data.serverTime)window.dispatchEvent(new CustomEvent('kinojo:page-time',{detail:{value:data.serverTime,label:'업데이트'}}));
    requestAnimationFrame(applyDeepLink);
  }

  async function checkForUpdates(){
    if(!bootstrapData||backgroundCheckActive||document.hidden)return;
    backgroundCheckActive=true;
    try{
      const next=await ServerAdapter.revision(selectedSanctuary);
      const changed=next.revisionKey!==currentRevisionKey;
      pendingBootstrapData=null;
      renderRefreshIndicator(changed);
    }catch(_error){
      if(pendingBootstrapData)renderRefreshIndicator(true);
    }finally{backgroundCheckActive=false;}
  }

  async function refreshContent(){
    if(!bootstrapData)return;
    renderRefreshIndicator(false,true);
    try{const data=await ServerAdapter.bootstrap(selectedSanctuary);invalidateMonth();renderBootstrap(data,selectedSanctuary);}
    catch(error){renderRefreshIndicator(Boolean(pendingBootstrapData));window.KinojoToast?.error?.(value(error?.message)||'새 내용을 불러오지 못했습니다.');}
  }

  let pendingBootstrap=null;
  function bootstrapToken(){
    return (window.KinojoAuth?.getSession?.()||window.KinojoAuthSessionCore?.getSession?.())?.token||'';
  }
  function handleAuthChanged(){
    // A token renewal can dispatch the same auth event repeatedly. Only an
    // actual public/member/role projection change may replace visible data;
    // same-viewer renewals stay on the manual refresh path.
    const next=authState().projection;
    if(bootstrapData&&next===currentAuthProjection){checkForUpdates();return;}
    if(pendingBootstrap?.sequence===requestSequence && next===currentAuthProjection &&
       pendingBootstrap.token===bootstrapToken())return;
    currentAuthProjection=next;
    load();
  }

  async function selectSanctuary(sanctuaryCode){
    const target=value(sanctuaryCode);if(!target||target===selectedSanctuary||!bootstrapData?.sanctuaries.some(item=>sanctuaryKey(item)===target))return;
    selectedSanctuary=target;syncLocation();
    byId('sanctuaryManagementScope').querySelectorAll('[data-sanctuary-scope]').forEach(item=>item.setAttribute('aria-pressed',item.dataset.sanctuaryScope===selectedSanctuary?'true':'false'));
    renderSanctuaryBanner();renderWeek();renderRefreshIndicator(false);
    const cached=bootstrapCache.get(bootstrapCacheKey(target));
    if(cached){renderBootstrap(cached,target);return;}
    if(workspace)byId('sanTeamBar').hidden=true;
    const sequence=++requestSequence;const root=byId('sanctuaryManagementTeamList');root.replaceChildren(createEmpty('성역 팀을 불러오는 중입니다.','선택한 성역의 팀·포스만 Server에서 조회하고 있습니다.'));
    if(workspace)showTeam('');
    byId('sanctuaryManagementTeamStatus').textContent='선택한 성역 데이터를 불러오는 중입니다.';
    try{const data=await ServerAdapter.bootstrap(target);if(sequence!==requestSequence||selectedSanctuary!==target)return;renderBootstrap(data,target);}
    catch(error){if(sequence!==requestSequence||selectedSanctuary!==target)return;root.replaceChildren(createEmpty('성역 팀을 불러오지 못했습니다.',value(error?.message)||'잠시 후 다시 선택해 주세요.'));}
  }

  async function load(){
    const sequence=++requestSequence;
    // A successful write or explicit reload must also refresh occurrences.
    // Invalidate pending reads so an older month cannot overwrite the new one.
    invalidateMonth();
    const auth=authState();
    currentAuthProjection=auth.projection;
    bootstrapData=null;
    byId('sanctuaryManagementContent').hidden=true;
    byId('sanctuaryManagementScopeShell').hidden=true;
    byId('sanctuaryManagementStatusShell').hidden=true;
    byId('sanctuaryManagementContract').textContent='API 계약 확인 중';
    setAccess('loading','Server 성역 데이터를 확인하고 있습니다.',auth.loggedIn?'로그인 이용자의 팀·포스·지원 데이터를 불러옵니다.':'공개된 팀·포스·월간 일정을 불러옵니다.');
    try{
      pendingBootstrap={sequence,token:bootstrapToken()};
      const data=await ServerAdapter.bootstrap(requestedSanctuary()||selectedSanctuary);
      if(sequence!==requestSequence)return;
      renderBootstrap(data,value(data.selectedSanctuaryCode)||requestedSanctuary());
    }catch(error){
      if(sequence!==requestSequence)return;
      setAccess('error','Server 데이터를 불러오지 못했습니다.',value(error?.message)||'잠시 후 다시 시도해 주세요.','retry');
    }finally{
      if(pendingBootstrap?.sequence===sequence)pendingBootstrap=null;
    }
  }

  function bind(){
    bindWorkspace();
    document.addEventListener('click',event=>{
      const card=event.target.closest('[data-sanctuary-boss-role]');if(!card)return;
      event.preventDefault();event.stopImmediatePropagation();
      if(card.closest('.sanctuary-management-force-carousel')?.dataset.swipeSuppress!=='true')openBossRoleDialog(card);
    },true);
    document.addEventListener('keydown',event=>{
      const card=event.target.closest('[data-sanctuary-boss-role]');if(!card||!['Enter',' '].includes(event.key))return;
      event.preventDefault();event.stopImmediatePropagation();openBossRoleDialog(card);
    },true);
    byId('sanctuaryManagementScope')?.addEventListener('click',event=>{
      const button=event.target.closest('[data-sanctuary-scope]');
      if(!button||!bootstrapData)return;
      weekScope=value(button.dataset.sanctuaryScope);pickedTeam='';
      if(workspace&&weekScope===selectedSanctuary)renderWeek();
      selectSanctuary(value(button.dataset.sanctuaryScope)||sanctuaryKey(bootstrapData.sanctuaries[0]));
    });
    byId('sanctuaryManagementAccessAction')?.addEventListener('click',event=>{
      const action=value(event.currentTarget.dataset.action);
      if(action==='login'){byId('kinojoLoginBtn')?.click();return;}
      if(action==='back'){location.href=document.body.classList.contains('kinojo-page-mobile')?'../sanctuary/':'../sanctuary/';return;}
      load();
    });
    byId('sanctuaryManagementAddTeam')?.addEventListener('click',event=>{
      if(event.currentTarget.disabled)return;
      window.KinojoSanctuaryManagementDraftUI?.openMode?.(event.currentTarget);
    });
    byId('sanctuaryManagementTransitionReview')?.addEventListener('click',event=>{if(!bootstrapData?.transitionReview?.canReview)return;openTransitionReview(event.currentTarget);});
    byId('sanctuaryManagementTeamList')?.addEventListener('click',event=>{
      const sourceCarousel=event.target.closest('.sanctuary-management-force-carousel');if(sourceCarousel?.dataset.swipeSuppress==='true'){event.preventDefault();return;}
      const altDetail=event.target.closest('[data-sanctuary-alt-detail]');
      if(altDetail){event.preventDefault();event.stopPropagation();activateAltDetail(altDetail);return;}
      closeAltDetails();
      const carouselButton=event.target.closest('[data-sanctuary-force-shift]');
      if(carouselButton){shiftForceCarousel(carouselButton);return;}
      const overview=event.target.closest('[data-sanctuary-force-overview]');
      if(overview){const team=selectedDraftTeam(overview.dataset.sanctuaryForceOverview);const carousel=overview.closest('.sanctuary-management-team-card')?.querySelector('.sanctuary-management-force-carousel');if(team)openForceOverview(team,overview,team.forces?.[forceCarouselCurrentStart(carousel)]?.forceId);return;}
      const support=event.target.closest('[data-sanctuary-support-force]');
      if(support){if(support.dataset.sanctuarySupportAvailable!=='true')return;const team=selectedDraftTeam(support.dataset.sanctuarySupportTeam);if(team)window.KinojoSanctuaryManagementSupportUI?.open?.(team,Number(support.dataset.sanctuarySupportForce),support);return;}
      const edit=event.target.closest('[data-sanctuary-edit-team]');
      if(edit&&!edit.disabled){const team=selectedDraftTeam(edit.dataset.sanctuaryEditTeam);if(team)window.KinojoSanctuaryManagementDraftUI?.openDraft?.(team,edit);return;}
      const schedule=event.target.closest('[data-sanctuary-schedule-team]');
      if(schedule&&!schedule.disabled){const team=selectedDraftTeam(schedule.dataset.sanctuaryScheduleTeam);if(team)openScheduleOperation(team,schedule,value(schedule.dataset.occurrence));return;}
      const leave=event.target.closest('[data-sanctuary-leave-team]');if(leave&&!leave.disabled){const team=selectedDraftTeam(leave.dataset.sanctuaryLeaveTeam);if(team)leaveTeam(team,leave);return;}
      const archive=event.target.closest('[data-sanctuary-archive-team]');
      if(!archive||archive.disabled)return;
      const team=selectedDraftTeam(archive.dataset.sanctuaryArchiveTeam);if(!team)return;
      openArchiveOperation(team,archive);
    });
    byId('sanctuaryManagementTeamList')?.addEventListener('keydown',event=>{
      const altDetail=event.target.closest('[data-sanctuary-alt-detail]');
      if(altDetail&&(event.key==='Enter'||event.key===' ')){event.preventDefault();event.stopPropagation();activateAltDetail(altDetail);return;}
      if(event.key==='Escape'&&document.querySelector('[data-sanctuary-alt-detail].is-alt-detail-open')){event.preventDefault();closeAltDetails();return;}
      if(event.key!=='Enter'&&event.key!==' ')return;
      const card=event.target.closest('[data-sanctuary-support-force]');if(!card||event.target.closest('[data-sanctuary-copy-team]'))return;
      event.preventDefault();if(card.dataset.sanctuarySupportAvailable!=='true')return;
      const team=selectedDraftTeam(card.dataset.sanctuarySupportTeam);if(team)window.KinojoSanctuaryManagementSupportUI?.open?.(team,Number(card.dataset.sanctuarySupportForce),card);
    });
    document.addEventListener('pointerover',event=>{const item=event.target.closest?.('[data-sanctuary-alt-detail]');if(item&&!item.contains(event.relatedTarget))activateAltDetail(item);},{passive:true});
    document.addEventListener('pointermove',event=>noteAltDetailActivity(event.target.closest?.('[data-sanctuary-alt-detail]')),{passive:true});
    document.addEventListener('pointerout',event=>{const item=event.target.closest?.('[data-sanctuary-alt-detail]');if(event.pointerType==='mouse'&&item&&!item.contains(event.relatedTarget)&&!item.matches(':focus-visible'))closeAltDetail(item);},{passive:true});
    document.addEventListener('focusin',event=>activateAltDetail(event.target.closest?.('[data-sanctuary-alt-detail]')));
    document.addEventListener('focusout',event=>{const item=event.target.closest?.('[data-sanctuary-alt-detail]');if(item&&!item.contains(event.relatedTarget))closeAltDetail(item);});
    document.addEventListener('click',event=>{if(!event.target.closest?.('[data-sanctuary-alt-detail]'))closeAltDetails();});
    byId('sanctuaryManagementScheduleState')?.addEventListener('click',event=>{
      const item=event.target.closest('[data-sanctuary-calendar-team]');if(!item)return;const team=selectedDraftTeam(item.dataset.sanctuaryCalendarTeam);if(!team)return;
      const card=byId('sanctuaryManagementTeamList')?.querySelector('[data-sanctuary-team="'+CSS.escape(String(team.teamId))+'"]');card?.scrollIntoView({behavior:'smooth',block:'center'});if(bootstrapData?.writeEnabled&&team.canManageSchedule)openScheduleOperation(team,item,value(item.dataset.sanctuaryCalendarDate));
    });
    byId('sanctuaryManagementMonthlySchedule')?.addEventListener('click',event=>openMonthlySchedule(event.currentTarget));
    byId('sanctuaryManagementRefreshCard')?.addEventListener('click',event=>{if(event.currentTarget.classList.contains('has-update')&&!event.currentTarget.classList.contains('is-checking'))refreshContent();});
    window.addEventListener('kinojo:sanctuary-master-rendered',event=>acceptSanctuaryMaster(event.detail));
    if(typeof window.KinojoSanctuaryMaster?.load==='function')window.KinojoSanctuaryMaster.load().then(acceptSanctuaryMaster).catch(()=>{});
    window.addEventListener('kinojo:auth-changed',handleAuthChanged);
    window.addEventListener('focus',checkForUpdates);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkForUpdates();});
    window.addEventListener('resize',()=>requestAnimationFrame(initializeForceCarousels),{passive:true});
    window.setInterval(checkForUpdates,BACKGROUND_CHECK_INTERVAL);
    load();
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bind,{once:true});
  else bind();
})();
