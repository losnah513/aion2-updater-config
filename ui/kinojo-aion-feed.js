// Shared home and server-routines panel. All external text uses textContent.
(()=>{
 'use strict';
 const root=document.getElementById('kjAionFeed');
 const rpc=window.KinojoSupabaseRpcCore?.rpc;
 if(!root||!rpc||root.dataset.ready)return;
 root.dataset.ready='1';
 const admin=root.hasAttribute('data-admin');
 const css=document.createElement('style');
 css.textContent=`
 #kjAionFeed{font:inherit;min-width:0;width:100%;box-sizing:border-box;color:#183555;margin:8px 0 14px;line-height:1.5}
 #kjAionFeed [hidden]{display:none!important}
 #kjAionFeed details{background:#fff;border:1px solid #d9e5f4;border-radius:12px;overflow:hidden}
 #kjAionFeed summary{display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;list-style:none;background:#f5f9ff;font-size:13px}
 #kjAionFeed summary::-webkit-details-marker{display:none}
 #kjAionFeed summary:after{content:"＋";margin-left:auto;color:#2064c3}
 #kjAionFeed details[open]>summary:after{content:"−"}
 #kjAionFeed summary strong{flex:none;color:#155ebc}
 #kjAionFeed summary span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}
 #kjAionFeed article,#kjAionFeed .kj-inner{padding:10px 14px;font-size:13px;border-top:1px solid #e4ecf6;overflow-wrap:anywhere}
 #kjAionFeed a{font-weight:700;color:#145aa8;text-decoration:underline;text-underline-offset:3px}
 #kjAionFeed small{display:block;color:#566d85;font-size:12px}
 #kjAionFeed .kj-list{max-height:min(55vh,490px);overflow:auto}
 #kjAionFeed .kj-live{background:#e8f3ff;color:#124d93;padding:10px 14px;border-left:3px solid #2276d5;margin-bottom:6px;font-size:14px;font-weight:700;overflow-wrap:anywhere}
 #kjAionFeed .kj-hold{background:#fff3df;color:#844309;border-color:#e59a23}
 #kjAionFeed .kj-time{font-weight:700;color:#0b5bb8}
 #kjAionFeed label{display:flex;align-items:center;gap:8px;padding:7px 0;cursor:pointer}
 #kjAionFeed input[type=checkbox]{width:18px;height:18px;accent-color:#1d6cce}
 @media(max-width:540px){#kjAionFeed summary{padding:9px 10px;gap:7px;font-size:12px}#kjAionFeed article{padding:10px}}
 `;
 document.head.append(css);
 function el(parent,tag,text,cls){
  const node=document.createElement(tag);if(cls)node.className=cls;
  if(text)node.textContent=text;parent.append(node);return node;
 }
 const live=el(root,'div','','kj-live');live.hidden=true;live.setAttribute('role','status');
 const box=el(root,'details'),summary=el(box,'summary');
 el(summary,'strong',admin?'지켈 알림 설정':'아이온2 공식');
 const headline=el(summary,'span','공지 확인 중');
 const meta=el(box,'div','','kj-inner'),options=el(box,'div','','kj-inner');
 options.hidden=!admin;
 const list=el(box,'div','','kj-list');
 const fmt=value=>value?new Date(Date.parse(value)+32400000).toISOString().slice(5,16).replace('T',' ').replace('-','/'):'미정';
 const names={planned:'점검 예정',checking:'점검 시작 확인 중',active:'점검 중',extended:'점검 연장',waiting:'공식 종료 확인 중',done:'점검 완료',cancelled:'점검 취소',review:'상세 확인 필요'};
 const note=x=>(names[x.status]||'')+(x.start?' · '+fmt(x.start)+' ~ '+fmt(x.end)+(x.previousEnd?' (변경 전 '+fmt(x.previousEnd)+')':''):'');
 const switches=[['shugo','슈고 페스타 · 매시 55분'],['agro','정령왕 아그로 · 08:55 / 20:55'],['kaira','감시자 카이라 · 00:55 / 08:55 / 12:55 / 20:55'],['pause','게임 일정 알림 전체 일시 중지']];
 let fingerprint='',busy=false,saving=false;
 const token=()=>window.KinojoAuthSessionCore?.getSession?.()?.token||JSON.parse(localStorage.getItem('kinojo_login_session_v1')||'null')?.token;
 const checks=[];
 if(admin){
  el(options,'small','MASTER 전용 · 보스는 지켈 게임 내 시간표 확인 후 켜세요. 공지 수집은 계속됩니다.');
  for(const [key,text] of switches){
   const lab=el(options,'label'),input=el(lab,'input');input.type='checkbox';input.disabled=true;
   lab.append(document.createTextNode(text));checks.push([key,input]);
   input.onchange=async()=>{
    saving=true;checks.forEach(([,i])=>i.disabled=true);
    try{
     const ok=await rpc('kj_aion_pref',{p_session_token:token(),p_key:key,p_value:input.checked});
     if(!ok)throw Error();msg.textContent='저장했어요.';
    }catch{input.checked=!input.checked;msg.textContent='저장 실패 · MASTER 로그인 상태를 확인해 주세요.';}
    finally{saving=false;await refresh();}
   };
  }
  const msg=el(options,'small');msg.setAttribute('role','status');
 }
 function render(d){
  const now=Date.parse(d.now),rows=d.items||[],alert=d.alert,latest=d.events?.[0];
  const changed=latest&&rows.find(x=>x.id===latest.id);
  const main=rows.find(x=>['active','extended','checking','waiting','planned'].includes(x.status));
  const fresh=changed&&now-Date.parse(latest.at)<300000;
  const line=d.blocked?'지켈 게임 알림 보류 · '+(main?note(main):'점검 확인 중'):
    alert?.games?.length?'[지켈] '+fmt(alert.at).slice(-5)+' 시작 예정 · '+alert.games.join(' / '):
    fresh?(names[latest.status]||(latest.changed?'공지 수정':'새 공지'))+' · '+changed.title:'';
  live.hidden=!line;live.classList.toggle('kj-hold',d.blocked);
  if(live.textContent!==line)live.textContent=line;
  headline.textContent=d.stale?'공식 공지 갱신 지연':admin?(d.prefs.pause?'일시 중지':'서버 시간 기준 · 시작 5분 전'):(main?note(main):changed?.title||rows[0]?.title||'공지 대기 중');
  meta.textContent='최근 확인 '+fmt(d.checked)+' KST · '+(d.stale?'갱신 지연 · 게임 알림 보류':d.blocked?'점검으로 일정 알림 보류':d.prefs.pause?'일정 알림 일시 중지':'5분 전 알림 · '+(switches.slice(0,3).filter(([k])=>d.prefs[k]).map(([,v])=>v.split(' ·')[0]).join(', ')||'꺼짐'));
  if(admin&&d.held)el(meta,'small','최근 점검으로 건너뛴 자동 조회 '+fmt(d.held));
  if(!saving)for(const [key,input] of checks){input.disabled=false;input.checked=!!d.prefs[key];}
  const visible=rows.filter(x=>!x.closedBy),sig=JSON.stringify(visible);
  if(sig===fingerprint)return;
  fingerprint=sig;const top=list.scrollTop;list.replaceChildren();
  for(const x of visible){
   if(!/^[0-9a-f]{24}$/.test(x.id))continue;
   const item=el(list,'article'),a=el(item,'a',x.title);
   a.href='https://aion2.plaync.com/ko-kr/board/notice/view?articleId='+x.id;
   a.target='_blank';a.rel='noopener noreferrer';
   if(x.phase)el(item,'div',(x.scope?x.scope+' · ':'')+note(x),'kj-time');
   el(item,'div',x.summary);
   el(item,'small',fmt(x.posted)+' 게시'+(x.updated!==x.posted?' · '+fmt(x.updated)+' 수정':''));
  }
  list.scrollTop=top;
 }
 async function refresh(){
  if(busy||saving||document.hidden||!root.isConnected)return;
  busy=true;
  try{render(await rpc('kj_aion_feed',{},{timeoutMs:7500}));}
  catch{headline.textContent='공지 확인 지연';live.hidden=true;}
  finally{busy=false;}
 }
 refresh();
 const timer=setInterval(()=>{if(!root.isConnected)clearInterval(timer);else refresh();},30000);
 document.addEventListener('visibilitychange',refresh);
 box.addEventListener('toggle',()=>{if(box.open)refresh()});
})();
