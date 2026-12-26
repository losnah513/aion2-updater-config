/* KINOJO Admin Sanctuary schedules and support requests */
(function(A){
  'use strict';
  if(!A) throw new Error('KINOJO Admin shared module is required.');
  const $=A.$;
  const $$=A.$$;
  const state=A.state;
  const action=(...args)=>A.action(...args);
  const addLog=(...args)=>A.addLog(...args);
  const esc=(...args)=>A.esc(...args);
  const setStatus=(...args)=>A.setStatus(...args);
  const toast=(...args)=>A.toast(...args);
  const todayDateInputValue=(...args)=>A.todayDateInputValue(...args);

  function dateTimeLocalValue(value){
    if(!value) return '';
    const date=new Date(value);
    if(Number.isNaN(date.getTime())) return '';
    const local=new Date(date.getTime()-date.getTimezoneOffset()*60000);
    return local.toISOString().slice(0,16);
  }

  function selectedSanctuaryMaster(){
    const code=String($('#sanctuaryScheduleCode')?.value||'').toLowerCase();
    return (state.sanctuaryMasters||[]).find(item=>String(item.code||'').toLowerCase()===code)||null;
  }

  function selectedScheduleMode(){
    return String($('input[name="sanctuaryScheduleMode"]:checked')?.value||'fixed');
  }

  function fillSanctuaryScheduleSelects(){
    const editor=$('#sanctuaryScheduleCode');
    if(!editor)return;
    const previous=editor.value||'';
    const rows=state.sanctuaryMasters||[];
    editor.innerHTML='<option value="">성역 선택</option>'+rows.map(item=>'<option value="'+esc(item.code)+'">'+esc(item.name||item.shortName||item.code)+'</option>').join('');
    editor.value=rows.some(item=>String(item.code)===previous)?previous:'';
  }

  function renderSanctuaryTeamSelect(selectedTeamNo){
    const select=$('#sanctuaryScheduleTeam');
    if(!select)return;
    const teams=Array.isArray(selectedSanctuaryMaster()?.teams)?selectedSanctuaryMaster().teams:[];
    select.innerHTML='<option value="">팀 선택</option>'+teams.map(team=>'<option value="'+esc(team.teamNo)+'">'+esc(team.teamName||team.teamNo+'팀')+'</option>').join('');
    const selected=Number(selectedTeamNo||0);
    select.value=teams.some(team=>Number(team.teamNo)===selected)?String(selected):'';
  }

  function applySanctuaryScheduleMode(mode){
    const value=mode==='vote'?'vote':'fixed';
    const radio=$('input[name="sanctuaryScheduleMode"][value="'+value+'"]');
    if(radio)radio.checked=true;
    const field=$('#sanctuaryScheduleDeadlineField');
    const input=$('#sanctuaryScheduleDeadline');
    const vote=value==='vote';
    field?.classList.toggle('is-hidden',!vote);
    if(input){input.disabled=!vote;if(!vote)input.value='';}
    updateSanctuaryScheduleSaveState();
  }

  function updateSanctuaryScheduleSaveState(){
    const button=$('#sanctuaryScheduleSaveBtn');
    if(!button)return;
    const ready=!!String($('#sanctuaryScheduleCode')?.value||'').trim()
      && !!Number($('#sanctuaryScheduleTeam')?.value||0)
      && !!String($('#sanctuaryScheduleStartsAt')?.value||'').trim();
    button.disabled=!ready||state.sanctuaryScheduleSaving===true;
  }

  function resetSanctuaryScheduleEditor(schedule){
    const item=schedule||null;
    const editing=!!item;
    $('#sanctuaryScheduleId') && ($('#sanctuaryScheduleId').value=item?.id||'');
    $('#sanctuaryScheduleEditorTitle') && ($('#sanctuaryScheduleEditorTitle').textContent=editing?'일정 변경':'새 일정 등록');
    const code=String(item?.sanctuaryCode||'');
    if($('#sanctuaryScheduleCode')){
      $('#sanctuaryScheduleCode').disabled=editing;
      $('#sanctuaryScheduleCode').value=code;
    }
    renderSanctuaryTeamSelect(item?.teams?.[0]?.teamNo||item?.teams?.[0]?.operatingTeamNo||'');
    $('#sanctuaryScheduleStartsAt') && ($('#sanctuaryScheduleStartsAt').value=dateTimeLocalValue(item?.startsAt));
    $('#sanctuaryScheduleLocation') && ($('#sanctuaryScheduleLocation').value=String(item?.location||''));
    $('#sanctuaryScheduleDeadline') && ($('#sanctuaryScheduleDeadline').value=dateTimeLocalValue(item?.responseDeadline));
    $('#sanctuaryScheduleDescription') && ($('#sanctuaryScheduleDescription').value=String(item?.description||''));
    applySanctuaryScheduleMode(item?.scheduleMode||((item?.requiresResponse||['survey','coordinating'].includes(String(item?.status||'')))?'vote':'fixed'));
    updateSanctuaryScheduleSaveState();
  }

  function sanctuaryScheduleRowHtml(item){
    const status=esc(item.effectiveStatus||item.status||'survey');
    const team=item?.teams?.[0]||{};
    const teamText=String(team.teamName||team.teamNo&&team.teamNo+'팀'||'팀 미확인');
    const modeLabel=item.requiresResponse?'투표 필요':'일정 확정';
    const time=item.startTime||'시간 미정';
    const canConfirm=item.requiresResponse&&!['canceled','completed','confirmed'].includes(String(item.effectiveStatus||item.status||''));
    return '<article class="admin-schedule-row" data-sanctuary-schedule-id="'+esc(item.id)+'">'
      +'<div class="admin-schedule-row-main"><div><span class="admin-pill schedule-'+status+'">'+esc(modeLabel)+'</span><strong>'+esc(item.sanctuaryName||item.sanctuaryShortName||'성역')+' · '+esc(teamText)+'</strong></div><p>'+esc(item.dateLabel||item.targetDate)+' · '+esc(time)+(item.location?' · '+esc(item.location):'')+'</p></div>'
      +'<div class="admin-schedule-row-actions"><button class="admin-btn" type="button" data-schedule-edit>변경</button>'+(canConfirm?'<button class="admin-btn primary" type="button" data-schedule-status="confirmed">확정</button>':'')+'<button class="admin-btn danger" type="button" data-schedule-status="canceled">취소</button><button class="admin-btn" type="button" data-schedule-status="completed">완료</button></div></article>';
  }

  function renderSanctuaryScheduleList(){
    const root=$('#sanctuaryScheduleList');
    if(!root)return;
    const rows=state.sanctuarySchedules||[];
    root.innerHTML=rows.length?rows.map(sanctuaryScheduleRowHtml).join(''):'<div class="admin-empty">현재 아이온 주간에 등록된 성역 일정이 없습니다.</div>';
  }

  async function loadSanctuaryScheduleConsole(force){
    if(state.tab!=='sanctuary'&&!force)return;
    setStatus('#sanctuaryScheduleAdminStatus','성역 일정과 팀 구성을 불러오는 중...','');
    try{
      const data=await action('adminSanctuaryScheduleConsole',{});
      if(!data||data.ok===false)throw new Error(data?.message||'성역 일정 조회 실패');
      state.sanctuaryMasters=Array.isArray(data.sanctuaries)?data.sanctuaries:[];
      state.sanctuarySchedules=Array.isArray(data.schedules)?data.schedules:[];
      state.sanctuaryScheduleAccess=data.access&&typeof data.access==='object'?data.access:null;
      state.sanctuaryConsoleToday=String(data.today||todayDateInputValue());
      state.sanctuaryScheduleLoaded=true;
      fillSanctuaryScheduleSelects();
      renderSanctuaryScheduleList();
      if(!$('#sanctuaryScheduleId')?.value)resetSanctuaryScheduleEditor(null);
      setStatus('#sanctuaryScheduleAdminStatus',(state.sanctuaryScheduleAccess?.canManageAll?'전체 팀 관리':'담당 팀 관리')+' · 성역 일정 '+state.sanctuarySchedules.length+'건 · 아이온 주간 '+esc(data.aionWeekStart)+' ~ '+esc(data.aionWeekEnd),'ok');
    }catch(err){setStatus('#sanctuaryScheduleAdminStatus',err.message||String(err),'error');}
  }

  function sanctuaryScheduleById(id){return (state.sanctuarySchedules||[]).find(item=>Number(item.id)===Number(id))||null;}

  function collectSanctuarySchedulePayload(){
    const startsAt=$('#sanctuaryScheduleStartsAt')?.value||'';
    const deadline=$('#sanctuaryScheduleDeadline')?.value||'';
    const teamNo=Number($('#sanctuaryScheduleTeam')?.value||0)||null;
    const mode=selectedScheduleMode();
    return {
      sanctuaryCode:String($('#sanctuaryScheduleCode')?.value||''),
      scheduleMode:mode,
      startsAt:startsAt?new Date(startsAt).toISOString():null,
      responseDeadline:mode==='vote'&&deadline?new Date(deadline).toISOString():null,
      description:String($('#sanctuaryScheduleDescription')?.value||''),
      location:String($('#sanctuaryScheduleLocation')?.value||''),
      teams:teamNo?[{teamNo}]:[]
    };
  }

  async function saveSanctuarySchedule(){
    const button=$('#sanctuaryScheduleSaveBtn');
    const payload=collectSanctuarySchedulePayload();
    if(!payload.sanctuaryCode||payload.teams.length!==1||!payload.startsAt){setStatus('#sanctuaryScheduleAdminStatus','성역, 팀, 날짜 및 시작 시간을 모두 선택하세요.','error');return;}
    state.sanctuaryScheduleSaving=true;
    updateSanctuaryScheduleSaveState();
    try{
      const scheduleId=Number($('#sanctuaryScheduleId')?.value||0)||null;
      const data=await action('adminSanctuaryScheduleSave',{scheduleId,payload});
      if(!data||data.ok===false)throw new Error(data?.message||'일정 저장 실패');
      toast(scheduleId?'성역 일정이 변경되었습니다.':'성역 일정이 등록되었습니다.');
      addLog('SANCTUARY_SCHEDULE',scheduleId?'일정 변경':'일정 등록');
      resetSanctuaryScheduleEditor(null);
      await loadSanctuaryScheduleConsole(true);
      window.KinojoCommonUI?.reloadSanctuaryAlert?.();
    }catch(err){setStatus('#sanctuaryScheduleAdminStatus',err.message||String(err),'error');}
    finally{state.sanctuaryScheduleSaving=false;updateSanctuaryScheduleSaveState();}
  }

  async function changeSanctuaryScheduleStatus(scheduleId,status){
    let reason='';
    if(status==='canceled'){reason=prompt('취소 사유를 입력하세요.','')||'';if(!reason.trim())return;}
    try{
      const data=await action('adminSanctuaryScheduleStatus',{scheduleId,status,reason});
      if(!data||data.ok===false)throw new Error(data?.message||'일정 상태 변경 실패');
      toast('성역 일정 상태가 변경되었습니다.');
      addLog('SANCTUARY_SCHEDULE_STATUS',scheduleId+' → '+status);
      resetSanctuaryScheduleEditor(null);
      await loadSanctuaryScheduleConsole(true);
      window.KinojoCommonUI?.reloadSanctuaryAlert?.();
    }catch(err){setStatus('#sanctuaryScheduleAdminStatus',err.message||String(err),'error');}
  }

  function sanctuaryRequestStatusLabel(value){return {PENDING:'처리 대기',PROCESSING:'처리 중',APPROVED:'승인 완료',REJECTED:'거절',STALE:'자리 변경',CANCELLED:'취소'}[String(value||'').toUpperCase()]||String(value||'미확인')}
  function sanctuaryRequestRowHtml(item){
    const pending=item.status==='PENDING'||item.status==='STALE';
    return '<article class="admin-sanctuary-request-row" data-sanctuary-request-id="'+esc(item.id)+'"><header><div><span class="admin-pill">'+esc(sanctuaryRequestStatusLabel(item.status))+'</span><strong>'+esc(item.characterName||'캐릭터')+'</strong><small>'+esc(item.className||'직업 미확인')+' · 아이템레벨 '+Number(item.itemLevel||0).toLocaleString('ko-KR')+' · 전투력 '+Number(item.combatPower||0).toLocaleString('ko-KR')+'</small></div><time>'+esc(A.formatDateTime?.(item.createdAt)||String(item.createdAt||''))+'</time></header><div class="admin-sanctuary-request-target"><strong>'+esc(item.sanctuaryName||item.sanctuaryCode)+'</strong><span>'+esc(item.teamGroupName||item.teamGroupNo+'팀')+' · '+esc(item.forceName||item.forceNo+'포스')+' · '+esc(item.partyNo)+'파티 '+esc(item.slotNo)+'번</span><small>신청자 '+esc(item.requesterName||'-')+'</small></div>'+(item.lastErrorMessage?'<p class="admin-sanctuary-request-error">'+esc(item.lastErrorMessage)+'</p>':'')+(pending?'<footer><button class="admin-btn primary" type="button" data-sanctuary-request-approve>승인·편성</button><button class="admin-btn danger" type="button" data-sanctuary-request-reject>거절</button></footer>':'')+'</article>';
  }
  function setSanctuaryRequestBadges(count){
    $$('#adminSanctuaryRequestBadge,#adminSanctuarySubBadge,#adminTopSubnav [data-admin-subtab="requests"] .badge').forEach(target=>{target.textContent=String(Number(count||0));});
  }
  async function loadSanctuarySupportRequests(force=false){
    const root=$('#sanctuaryRequestList');if(!root)return;
    const filter=$('#sanctuaryRequestStatusFilter')?.value||'PENDING';
    setStatus('#sanctuaryRequestStatus','포스 지원 요청을 불러오는 중...','');
    try{
      const [data,summary]=await Promise.all([action('sanctuaryRequestConsole',{status:filter,limit:100}),action('notificationSummary',{})]);
      if(!data||data.ok===false)throw new Error(data?.message||'지원 요청을 불러오지 못했습니다.');
      state.sanctuarySupportRequests=Array.isArray(data.requests)?data.requests:[];
      root.innerHTML=state.sanctuarySupportRequests.length?state.sanctuarySupportRequests.map(sanctuaryRequestRowHtml).join(''):'<div class="admin-empty">해당 상태의 포스 지원 요청이 없습니다.</div>';
      setSanctuaryRequestBadges(summary?.supportRequestCount||0);
      setStatus('#sanctuaryRequestStatus','지원 요청 '+state.sanctuarySupportRequests.length+'건 · 담당 권한 범위','ok');
    }catch(error){setStatus('#sanctuaryRequestStatus',error.message||String(error),'error');root.innerHTML='<div class="admin-empty">지원 요청을 불러오지 못했습니다.</div>';}
  }
  async function handleSanctuarySupportRequest(button){
    const row=button.closest('[data-sanctuary-request-id]');const requestId=Number(row?.dataset.sanctuaryRequestId||0);const item=state.sanctuarySupportRequests.find(value=>Number(value.id)===requestId);if(!item)return;
    const approve=button.hasAttribute('data-sanctuary-request-approve');
    const question=approve?'['+item.characterName+'] 캐릭터를 '+item.teamGroupName+' '+item.forceName+' '+item.partyNo+'파티 '+item.slotNo+'번에 편성하시겠습니까?':'['+item.characterName+'] 캐릭터의 포스 지원을 거절하시겠습니까?';
    if(!window.confirm(question))return;
    row.querySelectorAll('button').forEach(control=>control.disabled=true);
    try{
      const result=approve?await window.KinojoApi.postAction('sanctuaryRoster',{command:'SUPPORT_APPROVE',requestId}):await action('sanctuaryRequestReject',{requestId,reason:'관리자 거절'});
      if(!result||result.ok===false)throw new Error(result?.message||'요청 처리에 실패했습니다.');
      A.toast(result.message||'포스 지원 요청을 처리했습니다.');await loadSanctuarySupportRequests(true);
    }catch(error){setStatus('#sanctuaryRequestStatus',error.message||String(error),'error');row.querySelectorAll('button').forEach(control=>control.disabled=false);}
  }

  Object.assign(A,{dateTimeLocalValue,selectedSanctuaryMaster,selectedScheduleMode,fillSanctuaryScheduleSelects,renderSanctuaryTeamSelect,applySanctuaryScheduleMode,updateSanctuaryScheduleSaveState,resetSanctuaryScheduleEditor,sanctuaryScheduleRowHtml,renderSanctuaryScheduleList,loadSanctuaryScheduleConsole,sanctuaryScheduleById,collectSanctuarySchedulePayload,saveSanctuarySchedule,changeSanctuaryScheduleStatus,sanctuaryRequestStatusLabel,sanctuaryRequestRowHtml,loadSanctuarySupportRequests,handleSanctuarySupportRequest});
})(window.KinojoAdmin);
