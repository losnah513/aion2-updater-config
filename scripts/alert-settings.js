// settings:start
function settingLink(title,action,detail=''){
 return B('<strong>'+title+'</strong><span>'+esc(detail)+'</span>',''+action,'settingLink');
}
function settingsPage(title,body){
 modal(title,body+B('‹ 전체 설정','prefs','link wide'));
}
function prefs(){
 let items=settingLink('내 서버','server',state.server)
  +'<div class="listrow">'+txt('전체 알림 잠시 끄기')+sw('pause',state.pause,'전체 정지')+'</div>';
 // android
 items+=settingLink('소리와 음성','audioPrefs',state.vol+'% · '+state.rate+'배')
  +settingLink('야간 알림 차단','nightPrefs',state.night?'저녁 '+state.pm+'시 ~ 오전 '+state.am+'시':'꺼짐')
  +settingLink('알림 우선순위','order')+settingLink('알림 권한','permissions');
 // ios
 items+=settingLink('이 기기 알림','permissions',Kino.allowed()?'연결됨':'설정하기');
 // end
 modal('전체 설정','<div class="settingsGroup">'+items+'</div><div class="settingsGroup">'+
  settingLink('앱 업데이트','update',Kino.ready()?'새 버전 있음':settingsVersion())+
  settingLink('앱 정보','about','제작자 · 출처')+'</div>');
}
function settingsVersion(){
 // android
 return '1.4.2';
 // ios
 return PWA_VERSION;
 // end
}
function aboutApp(){
 let extra='';
 // android
 if(Kino.previousUsage?.()==='yes')extra=B('이전에 공유한 기록 삭제','removePrevious','link wide');
 // ios
 if(getSaved('installId',''))extra=B('이전에 공유한 기록 삭제','removePrevious','link wide');
 // end
 settingsPage('앱 정보','<div class="settingsIntro"><small>KINOJO · '+settingsVersion()+'</small><h2>키노조 알리미</h2><p>이벤트 알림부터 아르카나와 데바니온까지 한곳에서 확인하세요.</p></div>'+
  '<h3>제작자</h3><p><strong>지켈 서버 청소기(고데기)</strong></p><p class="muted">이 앱은 OpenAI의 ChatGPT를 활용해 기획하고 개발했습니다.</p>'+
  settingLink('업데이트 내역','history')+settingLink('게임 이미지 출처','credits')+extra);
}
function notificationPrefs(){
 // android
 sheet.dataset.full='yes';
 settingsPage('알림 권한','<div id="perm120">'+permissionRows(true)+'</div><p class="hint">정해진 시각에 알림을 받으려면 정확한 알람 권한이 필요해요.</p>'+B('알림 권한 확인','permit','btn wide'));
 // ios
 settingsPage('이 기기 알림','<p class="hint">'+esc(Kino.allowed()?'서버 알림 연결됨':lastSync||'이 기기에서 알림을 설정해 주세요.')+'</p>'+
 (Kino.allowed()?'':B('알림 설정','guide','primary wide'))+(subscription?B('이 기기의 알림 해제','disconnect','link wide'):'')+
 '<p class="muted">알림 소리는 iPhone 설정을 따라요. 같은 시각의 이벤트는 한 번에 알려드려요.</p>');
 // end
}
// android
function audioPrefs(){
 settingsPage('소리와 음성',`<div class="listrow">${txt('휴대폰 소리 모드 따르기','진동 모드에서는 진동만, 무음 모드에서는 화면만 표시해요.')}${sw('quiet',state.quiet,'휴대폰 소리 모드 따르기')}</div>
 <h3>알림 소리 크기　<span id="vv">${state.vol}%</span></h3><input type="range" aria-label="알림 소리 크기" value="${state.vol}" oninput="state.vol=+this.value;$('#vv').textContent=this.value+'%';store()">
 <p class="muted">100%는 휴대폰의 알림 음량과 같아요.</p>
 <h3>읽는 속도　<span id="rr">${state.rate}배</span></h3><input type="range" aria-label="속도" min=".6" max="1.5" step=".1" value="${state.rate}" oninput="state.rate=+this.value;$('#rr').textContent=this.value+'배';store()">
 <p class="hint">이벤트별 ‘미리 듣기’에서 소리와 음성을 확인하세요.</p>`);
}
function nightPrefs(){
 settingsPage('야간 알림 차단','<div class="listrow">'+txt('야간 알림 받지 않기')+sw('night',state.night,'야간 알림 받지 않기')+'</div>'+
  (state.night?hourLine()+'<p class="hint">알림이나 이벤트 시작 시각이 이 시간에 해당하면 미리 알림도 보내지 않아요.</p>':''));
 setHours();
}
// end
function choose(){
 const first=needsServer;
 const intro=first?'<div class="settingsIntro"><small>KINOJO · 처음 설정</small><h2>어느 서버에서 플레이하세요?</h2><p>알림 일정과 캐릭터 조회에 사용할 서버예요. 나중에 설정에서 바꿀 수 있어요.</p></div>':'';
 modal(first?'내 서버 설정':'서버 선택',intro+groups.map((g,i)=>bar('ABC'[i]+'그룹',pill(fmt(data.match[i])))+
 '<div class="servergrid">'+g.map(s=>B(esc(s),'choose:'+s,'chip '+(!first&&s===state.server?'on':''))).join('')+'</div>').join(''));
 if(first){
  sheet.querySelector('[data-a=close]').remove();
  sheet.querySelector('button').focus({preventScroll:true});
 }
}
// settings:end
