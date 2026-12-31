/* KINOJO Admin server status, environment, and visitors v2026081003 */
(function(A){
  'use strict';
  if(!A) throw new Error('KINOJO Admin shared module is required.');
  const $=A.$;
  const $$=A.$$;
  const state=A.state;
  const action=(...args)=>A.action(...args);
  const addLog=(...args)=>A.addLog(...args);
  const adminVisitor=(...args)=>A.adminVisitor(...args);
  const esc=(...args)=>A.esc(...args);
  const setStatus=(...args)=>A.setStatus(...args);
  const toast=(...args)=>A.toast(...args);
  let routineRequest=null;
  let scheduleSaving=false;

  function renderServerRoutines(data){
    const root=$('#serverRoutineList');
    if(!root)return;
    const rows=Array.isArray(data?.routines)?data.routines:[];
    const statusLabel={succeeded:'성공',failed:'실패',running:'실행 중',starting:'시작 중',connecting:'연결 중',sending:'실행 요청 중'};
    const time=value=>{
      if(!value)return '기록 없음';
      const date=new Date(value);
      return Number.isNaN(date.getTime())?'시간 확인 필요':date.toLocaleString('ko-KR',{timeZone:'Asia/Seoul'});
    };
    const summary=$('#serverRoutineCharacterPolicy');
    if(summary)summary.textContent=data.characterScheduleSummary||'자동 조회 규칙을 확인하지 못했습니다.';
    renderCharacterSchedule(data.characterSchedule);
    const scheduled=[],repeated=[];
    rows.forEach(row=>{
      const entries=Array.isArray(row.scheduleEntries)?row.scheduleEntries:[];
      if(['DAILY','WEEKLY'].includes(row.frequency)&&entries.length){
        entries.forEach(entry=>scheduled.push({...row,...entry}));
      }else repeated.push(row);
    });
    scheduled.sort((a,b)=>a.minuteOfDay-b.minuteOfDay||(a.weekdayKst??-1)-(b.weekdayKst??-1)||a.id-b.id);
    const table=(items,fixed)=>'<div class="admin-routine-table-wrap"><table class="admin-routine-table"><thead><tr>'
      +'<th scope="col">'+(fixed?'시각 · 한국 시간':'실행 간격')+'</th><th scope="col">주기</th><th scope="col">작업</th><th scope="col">상태</th><th scope="col">다음 예약</th><th scope="col">작업의 최근 실행</th></tr></thead><tbody>'
      +items.map(row=>'<tr class="admin-routine-row">'
        +'<td data-label="'+(fixed?'시각 · 한국 시간':'실행 간격')+'"><strong class="admin-routine-time">'+esc(fixed?row.timeKst:row.scheduleKst)+'</strong></td>'
        +'<td data-label="주기"><span class="admin-routine-badge '+(row.frequency==='DAILY'?'is-daily':row.frequency==='WEEKLY'?'is-weekly':'is-repeat')+'">'+(row.frequency==='DAILY'?'매일':row.frequency==='WEEKLY'?'매주':row.frequency==='REPEAT'?'반복':'확인 필요')+'</span>'+(row.weekdayLabel?'<span class="admin-routine-weekday">'+esc(row.weekdayLabel)+'</span>':'')+'</td>'
        +'<th scope="row" data-label="작업"><strong>'+esc(row.name)+'</strong>'+(row.description?'<p>'+esc(row.description)+'</p>':'')+'</th>'
        +'<td data-label="상태"><strong class="'+(row.active?'admin-routine-on':'')+'">'+(row.active?'ON':'OFF')+'</strong></td>'
        +'<td data-label="다음 예약">'+esc(row.active?time(row.nextRunAt):'중지됨')+'</td>'
        +'<td data-label="작업의 최근 실행">'+esc(statusLabel[row.lastStatus]||(row.lastStatus?'확인 필요':'기록 없음'))+(row.lastStartedAt?'<p>'+esc(time(row.lastStartedAt))+'</p>':'')+'</td></tr>').join('')+'</tbody></table></div>';
    const budget=data.storageBudget||{};
    const used=Number(budget.databaseBytes),target=Number(budget.targetBytes);
    const labels={NORMAL:'안정권',CAUTION:'용량 주의',WARNING:'용량 경고',TARGET_EXCEEDED:'운영 상한 초과',DISABLED:'자동 정리 대기'};
    const hue=used<=300000000?145:used<=400000000?145-(used-300000000)/100000000*105:Math.max(0,40-(used-400000000)/100000000*40);
    const auto=budget.autoReclaim;
    const reclaimLabels={IDLE:'대기',QUEUED:'실행 준비 중',RECLAIMING:'정리·공간 회수 중',RETRY:'잠시 후 재시도',DEFERRED:'다른 작업이 끝나면 재시도',ACTIVE_WORK:'캐릭터 조회가 끝나면 실행',NO_RECLAIMABLE_SPACE:'추가 확인 필요 · 보존 자료를 지우지 않고 회수할 공간이 없습니다',PROTECTED_STATE_CHANGED:'자료 보호 검사로 중단 · 확인 필요',CANARY_OK:'동작 확인 완료'};
    const reclaim=auto&&typeof auto==='object'?'<p>자동 공간 회수 '+(auto.enabled===true?(auto.watchActive===true?'켜짐 · 매분 확인 · '+Number(auto.triggerBytes||budget.reclaimTriggerBytes||450000000)/1000000+'MB 이상에서 실행 · 목표 '+Number(auto.targetBytes||budget.steadyBytes||400000000)/1000000+'MB':'예약 작업 확인 필요'):'준비 중')+' · '+esc(Object.prototype.hasOwnProperty.call(reclaimLabels,auto.status)?reclaimLabels[auto.status]:'상태 확인 필요')+(auto.lastAt?' · 최근 실행 '+esc(time(auto.lastAt)):'')+'</p>':'';
    const storage=Number.isFinite(used)&&used>=0&&Number.isFinite(target)&&target>0?
      '<section class="admin-storage-budget '+(['CAUTION','WARNING','TARGET_EXCEEDED'].includes(budget.status)?'is-warning':'')+'" role="status" aria-label="DB 용량" style="--storage-hue:'+hue+'">'
      +'<h3>DB 용량 <strong>'+esc((used/1000000).toFixed(1))+' / '+esc((target/1000000).toFixed(0))+'MB</strong></h3>'
      +'<progress aria-label="DB 사용량" max="'+target+'" value="'+Math.min(used,target)+'"></progress>'
      +'<p>'+esc(labels[budget.status]||'상태 확인 필요')+' · '+esc((Number(budget.stableBytes||300000000)/1000000).toFixed(0))+'MB 이하 안정권 · 400MB 초과 로그인 알림 · 최근 용량 확인 '+esc(time(budget.lastCleanupAt))+'</p>'+reclaim+'</section>':'';
    const health=data.automationHealth, match=health?.matching||{};
    const calendar=health?.calendar;
    const calendarView=!calendar?'':'<section class="admin-routine-section" style="overflow-wrap:anywhere"><h3>키노조 알리미 · 공식 업데이트</h3>'
      +'<p>공식 게시판 확인 '+esc(time(calendar.checked))+' · 매칭표 '+esc(calendar.day)+' · 지켈 '+esc(calendar.jikel)+'</p>'
      +'<p>'+esc(calendar.error||'공식 매칭표 적용')+' · 만렙노트 '+esc(calendar.secondary||'비교 대기')+'</p>'
      +(calendar.notices||[]).map(item=>'<p>'+esc(time(item.at))+' · '+esc(item.msg)+'</p>').join('')+'</section>';
    const reports=Array.isArray(health?.runs)?health.runs:[];
    const monitoring=!health?'':'<section class="admin-routine-section" style="overflow-wrap:anywhere"><h3>지켈 매칭 · 매주 수요일 09:05</h3>'
      +'<p>'+esc(match.state||'대기')+' · 확인 '+esc(time(match.checked))+' · 마지막 기준 '+esc(match.confirmed_time||'미확인')+'</p>'
      +'<details><summary>최근 7일 자동 조회 · '+reports.length+'건'+(health.lastStatus==='failed'?' · 최근 실행 실패':'')+'</summary>'
      +reports.map((run,i)=>{
        const total=Number(run.total||0),done=Number(run.done||0),failed=Number(run.failed||0),left=Math.max(0,total-done-failed);
        const terminal=['completed','expired','failed'].includes(run.status);
        const label=!run.status?(i===0&&health.running?'시작 중':'세션 미생성'):run.status==='completed'?(failed||left?'부분 완료':'완료'):run.status==='expired'?'만료':run.status==='failed'?'실패':run.status==='cancelled'?'중단':'진행 중';
        return '<div style="border-top:1px solid #d9e3f0;padding:10px 0"><strong>'+esc(time(run.dt))+' · '+(run.manual?'재조회 · ':'')+label+'</strong>'
         +'<p>대상 '+total+' · 성공 '+done+' · 실패 '+failed+' · 미완료 '+left+' · 시작 재시도 '+Number(run.retries||0)+' · 재개 '+Number(run.rescues||0)+'</p>'
         +(run.errors?'<p>'+esc(String(run.errors).replaceAll('OFFICIAL_PRECHECK_PARSE_FAILED','공식 수치 판독 실패').replaceAll('IDENTITY_RECOVERY_EVIDENCE_INCOMPLETE','캐릭터 식별 보류'))+'</p>':'')
         +(run.id&&terminal&&failed+left>0&&data.characterSchedule?.canEdit&&!health.running?'<button type="button" class="admin-btn" data-kj-retry="'+i+'">미완료만 재조회</button>':'')+'</div>';
      }).join('')+'</details></section>';
    root.innerHTML=storage+calendarView+monitoring+(rows.length?
      (scheduled.length?'<section class="admin-routine-section"><h3>예약 시간표</h3><p>00:00부터 시각 순서입니다. 매주 작업은 해당 요일에 실행합니다.</p>'+table(scheduled,true)+'</section>':'')
      +(repeated.length?'<section class="admin-routine-section"><h3>반복 작업</h3><p>하루 동안 일정한 간격으로 실행하는 작업입니다.</p>'+table(repeated,false)+'</section>':'')
      :'<div class="admin-empty">등록된 서버 루틴이 없습니다.</div>');
    root.querySelectorAll?.('[data-kj-retry]').forEach(button=>button.addEventListener('click',async()=>{
      const run=reports[Number(button.dataset.kjRetry)];
      if(!run?.id||button.disabled)return;
      button.disabled=true;
      try{
        const result=await A.adminAutomation('retryAutomation',{prior:run.id});
        if(!result?.ok)throw new Error(result?.message||'재조회 요청 실패');
        toast(result.message||'재조회 요청 완료');
        await refreshServerRoutines();
      }catch(e){button.disabled=false;setStatus('#serverRoutineStatus',e.message,'error');}
    }));
    const note=$('#serverRoutineHistoryNote');
    if(note)note.textContent=data.historyNote||'최근 서버 예약 실행 기록 기준입니다.';
    setStatus('#serverRoutineStatus','한국 시간 기준 · 확인 '+time(data.generatedAt),'ok');
  }

  function renderCharacterSchedule(config){
    const root=$('#serverRoutineSchedule');if(!root)return;
    if(!config||config.canEdit!==true){root.replaceChildren();return;}
    const times=Array.isArray(config.mainTimes)?config.mainTimes:[];
    const valid=t=>/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(String(t||''))?t:'';
    root.innerHTML='<form id="characterScheduleForm" class="admin-character-schedule"><h3>캐릭터 공식 조회 시간</h3><div class="admin-character-schedule-times">'
      +['본캐 1회차','본캐 2회차','부캐'].map((label,i)=>'<label>'+label+'<input type="time" required step="60" name="slot'+i+'" value="'+valid(i<2?times[i]:config.altTime)+'"></label>').join('')
      +'</div><p>매일 · 한국 시간 · 본캐 2회, 부캐 1회. 각 조회 전후 15분에는 수동 조회가 제한됩니다. 서로 가까운 시간은 작업 부하가 겹칠 수 있습니다.</p>'
      +'<button type="submit" class="admin-btn" '+(config.running?'disabled':'')+'>조회 시간 저장</button><span id="characterScheduleStatus" role="status"></span></form>';
    const form=$('#characterScheduleForm');
    form.addEventListener('submit',async event=>{
      event.preventDefault();if(scheduleSaving)return;
      const slots=[0,1,2].map(i=>form.elements['slot'+i].value);
      const status=$('#characterScheduleStatus');
      if(new Set(slots).size!==3){status.textContent='각 조회 시간은 서로 다르게 설정해 주세요.';return;}
      scheduleSaving=true;const button=form.querySelector('button');button.disabled=true;status.textContent='조회 시간을 저장하는 중입니다.';
      try{
        const result=await A.adminAutomation('saveSchedule',{mainTimes:slots.slice(0,2),altTime:slots[2],revision:config.revision});
        if(result?.ok!==true)throw new Error(result?.message||'저장하지 못했습니다.');
        await refreshServerRoutines();toast(result.message||'조회 시간을 저장했습니다.');
      }catch(error){status.textContent=error.message||String(error);}
      finally{scheduleSaving=false;button.disabled=false;}
    });
  }

  function refreshServerRoutines(){
    if(routineRequest)return routineRequest;
    const button=$('#serverRoutineReloadBtn');
    if(button)button.disabled=true;
    setStatus('#serverRoutineStatus','서버 루틴을 불러오는 중입니다.');
    routineRequest=(async()=>{
      try{
        const data=await A.adminAutomation('routines');
        if(!data||data.ok!==true)throw new Error(data?.message||'서버 루틴을 확인하지 못했습니다.');
        renderServerRoutines(data);
      }catch(error){
        const root=$('#serverRoutineList');
        if(root)root.innerHTML='<div class="admin-empty">서버 루틴을 불러오지 못했습니다. 새로고침으로 다시 확인해 주세요.</div>';
        const summary=$('#serverRoutineCharacterPolicy');
        if(summary)summary.textContent='자동 조회 규칙 확인 필요';
        setStatus('#serverRoutineStatus',error.message||String(error),'error');
      }finally{routineRequest=null;if(button)button.disabled=false;}
    })();
    return routineRequest;
  }

  let pendingCheck;
  const kst=value=>value?new Date(value).toLocaleTimeString('ko-KR',{timeZone:'Asia/Seoul',hour12:false}):'미확인';
  async function checkServices(){
    const token=window.KinojoAuthSessionCore?.getToken();
    if(!token)throw Error('로그인이 필요합니다.');
    const client=window.KinojoSupabaseClientCore;
    const config=await client.ensureConfig();
    const headers=new Headers(client.headers(config));
    headers.set('x-kinojo-session',token);
    const response=await fetch(config.url+'/functions/v1/kinojo-home-bgm?action=diagnostics',{
      method:'POST',headers,body:'{}',signal:AbortSignal.timeout(12000),cache:'no-store'
    });
    if(!response.ok)throw Error('진단 응답 없음');
    const result=await response.json();
    if(!result.ok||token!==window.KinojoAuthSessionCore?.getToken())throw Error('세션 확인 필요');
    return result;
  }
  function refreshServerStatus(){
    if(pendingCheck)return pendingCheck;
    const btn=$('#serverRefreshBtn');
    if(btn){btn.disabled=true;btn.textContent='확인 중…';}
    const started=Date.now();
    const session=window.KinojoAuthSessionCore?.getToken();
    setStatus('#serverStatus','상태를 확인하고 있습니다.','');
    const page=fetch('/index.html',{method:'HEAD',cache:'no-store',signal:AbortSignal.timeout(5000)})
      .then(r=>({ok:r.ok,ms:Date.now()-started}));
    pendingCheck=Promise.allSettled([action('runtimeStatus',{}),checkServices(),page]).then(([runtime,services,web])=>{
      if(session!==window.KinojoAuthSessionCore?.getToken()){renderServerBox(null);return;}
      renderServerBox(runtime.value,services.value,web.value);
      addLog('SERVER','서버 상태 확인 완료');
    }).finally(()=>{
      pendingCheck=null;
      if(btn){btn.disabled=false;btn.textContent='상태 확인';}
    });
    return pendingCheck;
  }

  function renderServerBox(data,h={},web){
    const roots=$$('[data-server-status-box]').filter(root=>root.id!=='serverStatusOverview'); if(!roots.length)return;
    const row=(label,value,ok)=>'<div class="admin-system-item is-'+(ok==null?'unknown':ok?'ok':'error')+'"><span><i class="admin-dot"></i>'+esc(label)+'</span><strong>'+esc(String(value))+'</strong></div>';
    const mb=n=>(n/1048576).toLocaleString('ko-KR',{maximumFractionDigits:1})+' MiB';
    const probe=(label,x,value='정상',good=true)=>row(label,!x?'미확인':!x.ok?'응답 확인 필요':value+' · '+x.ms+'ms',x?x.ok&&good:null);
    const files=(name,x)=>!x?.ok?probe(name,x):probe(name,x,
      x.count+'개 · '+mb(x.bytes)+(x.missing?' · 누락 '+x.missing:'')+(x.unassigned?' · 미연결 '+x.unassigned:''),
      !x.missing&&!x.unassigned);
    const j=h.jobs, jobsOk=j?.ok&&j.samples>0;
    const html='<div class="admin-system-list">'
      +probe('웹 홈',web)
      +row('운영 상태 RPC',data?.ok===true?'응답 정상':'확인 필요',data?.ok===true)
      +row('관리자 인증 · Edge',h.ok?'진단 응답 정상':'진단 응답 없음',!!h.ok)
      +probe('Supabase DB',j,j?.ok?mb(j.dbBytes):'')
      +files('Supabase 음악 저장소',h.storage)
      +files('Cloudflare R2 음악',h.r2)
      +probe('알리미 Worker',h.worker,h.worker?.blocked?'공지 확인 · 알림 제한 중':'공지 최신')
      +row('음원 삭제 대기',h.ok?h.pending+'곡':'미확인',h.ok?h.pending===0:null)
      +row('예약 작업',jobsOk?'최근 '+j.samples+'건 중 실패 '+j.failures+'건':'미확인',jobsOk?!j.failures:null)
      +row('최근 성공 / 실패 (KST)',jobsOk?kst(j.lastSuccess)+' / '+(j.lastFailure?kst(j.lastFailure):'표본 내 없음'):'미확인',null)
      +row('캐릭터 자동 갱신',!j?.ok?'미확인':!j.characterEnabled?'예약 비활성':j.characterFailures?'실패 '+j.characterFailures+'건':j.lastCharacter?'최근 성공 '+kst(j.lastCharacter):'예약 활성 · 표본 내 성공 기록 없음',!j?.ok?null:!j.characterEnabled||j.characterFailures?false:j.lastCharacter?true:null)
      +'</div>';
    roots.forEach(root=>{root.innerHTML=html;});
    setStatus('#serverStatus',h.ok?'진단 시각 '+kst(h.checkedAt)+' KST · 최대 30초간 결과 재사용':'상세 진단을 받지 못했습니다. 로그인 권한과 연결을 확인하세요.',h.ok?'':'error');
  }

  function visitorDate(value){
    if(!value)return '-';
    try{return new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));}catch(_err){return String(value);}
  }

  function visitorNumber(value){return Number(value||0).toLocaleString('ko-KR');}

  function renderVisitorTrend(rows){
    const root=$('#visitorTrend'); if(!root)return;
    root.innerHTML=(rows||[]).length?(rows||[]).map(row=>'<article><span>'+esc(row.visit_date||row.visitDate||'-')+'</span><strong>'+visitorNumber(row.unique_visitors||row.uniqueVisitors)+'</strong><em>익명 '+visitorNumber(row.anonymous_visitors||row.anonymousVisitors)+' · 로그인 '+visitorNumber(row.logged_in_visitors||row.loggedInVisitors)+' · 조회 '+visitorNumber(row.page_views||row.pageViews)+'</em></article>').join(''):'<div class="admin-empty">집계된 방문 데이터가 없습니다.</div>';
  }

  function renderVisitorPages(rows){
    const root=$('#visitorPages'); if(!root)return;
    root.innerHTML=(rows||[]).length?(rows||[]).map(row=>'<article><span>'+esc(row.page_key||row.pageKey||'-')+'</span><strong>'+visitorNumber(row.unique_visitors||row.uniqueVisitors)+'명</strong><em>'+visitorNumber(row.page_views||row.pageViews)+'회 조회</em></article>').join(''):'<div class="admin-empty">오늘 페이지별 데이터가 없습니다.</div>';
  }

  async function loadVisitorDashboard(force){
    try{
      if(force)state.loaded['logs/visitors']=false;
      setStatus('#visitorAggregateStatus','방문 통계를 불러오는 중입니다.');
      const data=await adminVisitor('dashboard',{days:state.visitorDays});
      const summary=data.summary||{};
      $('#visitorTodayTotal').textContent=visitorNumber(summary.unique_visitors||summary.uniqueVisitors);
      $('#visitorTodayBreakdown').textContent='비로그인 '+visitorNumber(summary.anonymous_visitors||summary.anonymousVisitors)+' · 로그인 '+visitorNumber(summary.logged_in_visitors||summary.loggedInVisitors);
      $('#visitorTodayViews').textContent=visitorNumber(summary.page_views||summary.pageViews);
      $('#visitorServerDate').textContent=String(data.serverDate||summary.visit_date||summary.visitDate||'-');
      renderVisitorTrend(data.trend||[]); renderVisitorPages(data.pages||[]);
      state.visitorCanViewMemberHistory=Boolean(data.canViewMemberHistory);
      const history=$('#visitorHistoryCard'); if(history)history.hidden=!state.visitorCanViewMemberHistory;
      setStatus('#visitorAggregateStatus','한국 시간 기준입니다. 검수·자동화 기록은 통계에서 제외합니다.','success');
      if(state.visitorCanViewMemberHistory)await loadVisitorHistory(1);
    }catch(err){setStatus('#visitorAggregateStatus',err.message||String(err),'error');}
  }

  async function loadVisitorHistory(page){
    if(!state.visitorCanViewMemberHistory)return;
    state.visitorPage=Math.max(1,Number(page||1));
    try{
      setStatus('#visitorHistoryStatus','방문 이력을 불러오는 중입니다.');
      const data=await adminVisitor('history',{dateFrom:$('#visitorDateFrom')?.value||null,dateTo:$('#visitorDateTo')?.value||null,memberSearch:$('#visitorMemberSearch')?.value.trim()||null,loginFilter:$('#visitorLoginFilter')?.value||'ALL',pageKey:$('#visitorPageFilter')?.value||null,page:state.visitorPage,pageSize:20});
      state.visitorTotalPages=Math.max(1,Number(data.totalPages||1));
      const root=$('#visitorHistoryList'); const rows=data.rows||[];
      if(root)root.innerHTML=rows.length?rows.map(row=>'<article class="admin-visitor-history-row"><div><strong>'+esc(row.memberName||(row.trafficClasses?.some(value=>value!=='PUBLIC')?'검수·자동화':'익명 방문자'))+'</strong><span>'+(row.isLoggedIn?esc(row.memberRole||'회원'):'비로그인')+'</span></div><div><span>로그인 '+visitorDate(row.loginAt)+'</span><span>최초 '+visitorDate(row.firstVisitAt)+'</span><span>마지막 '+visitorDate(row.lastVisitAt)+'</span></div><div><strong>'+visitorNumber(row.pageViews)+'회</strong><span>'+esc((row.pages||[]).join(', ')||'-')+'</span></div></article>').join(''):'<div class="admin-empty">조건에 맞는 방문 이력이 없습니다.</div>';
      $('#visitorPageInfo').textContent=state.visitorPage+' / '+state.visitorTotalPages;
      $('#visitorPrevBtn').disabled=state.visitorPage<=1; $('#visitorNextBtn').disabled=state.visitorPage>=state.visitorTotalPages;
      setStatus('#visitorHistoryStatus','총 '+visitorNumber(data.total)+'건','success');
    }catch(err){setStatus('#visitorHistoryStatus',err.message||String(err),'error');}
  }

  Object.assign(A,{refreshServerRoutines,renderServerRoutines,refreshServerStatus,renderServerBox,visitorDate,visitorNumber,renderVisitorTrend,renderVisitorPages,loadVisitorDashboard,loadVisitorHistory});
})(window.KinojoAdmin);
