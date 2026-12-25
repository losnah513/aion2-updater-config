/* KINOJO administrator request notification bridge v20261225.03 */
(function(){
  'use strict';
  if(window.__KINOJO_ADMIN_NOTIFICATION_BRIDGE__) return;
  window.__KINOJO_ADMIN_NOTIFICATION_BRIDGE__=true;

  const SEEN_KEY='kinojo_admin_notification_seen_v444';
  const queue=[];
  const queuedKeys=new Set();
  let active=null;
  let lastSummaryAt=0;

  function esc(value){
    return String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
  }

  function normalizedPath(){ return String(location.pathname||'/').replace(/\\/g,'/').replace(/\/{2,}/g,'/'); }
  function isMobile(){ return /(^|\/)m(\/|$)/.test(normalizedPath()); }
  function isAdminPage(){
    const path=normalizedPath().replace(/\/+$/,'')||'/';
    return path==='/admin'||path.startsWith('/admin/')||path==='/m/admin'||path.startsWith('/m/admin/');
  }
  function adminHref(hash){ return (isMobile()?'/m/admin/':'/admin/')+String(hash||''); }

  let owner='';
  let confirmed=new Set();
  let summaryVersion=0;
  function accountKey(){
    const auth=window.KinojoAuthSessionCore;
    const session=auth?.getSession?.();
    if(!session)return '';
    const id=auth.getAccount?.()?.id;
    return id!=null ? SEEN_KEY+':id:'+id : session.mainCharacter ? SEEN_KEY+':name:'+session.mainCharacter : '';
  }

  async function acknowledge(keys){
    const token=window.KinojoAuthSessionCore?.getSession?.()?.token;
    if(!token || owner!==accountKey())return false;
    try{
      const result=await window.KinojoSupabaseRpcCore.rpc('kinojo_ack_admin_notices',{
        p_session_token:token,p_keys:keys
      },{timeoutMs:10000});
      return result?.ok===true && token===window.KinojoAuthSessionCore?.getSession?.()?.token;
    }catch(_err){return false;}
  }

  // Import only matching legacy receipts, never write new ones to browser storage.
  async function importLegacy(rows){
    const key=owner;
    try{
      const raw=localStorage.getItem(key);
      if(!raw)return;
      const old=JSON.parse(raw);
      if(!Array.isArray(old))return;
      const keys=[...new Set(rows.map(row=>row.eventKey).filter(k=>old.includes(k)&&!confirmed.has(k)))];
      if(keys.length && !await acknowledge(keys))return;
      if(owner!==key || key!==accountKey())return;
      for(const k of keys)confirmed.add(k);
      if(localStorage.getItem(key)===raw)localStorage.removeItem(key);
    }catch(_err){}
  }

  function ensureStyles(){
    if(document.getElementById('kinojoAdminNotificationStyles'))return;
    const style=document.createElement('style');
    style.id='kinojoAdminNotificationStyles';
    style.textContent=`
      @layer kinojo-surfaces {
        #kinojoAdminNotificationHost .kinojo-admin-notification-card{border-radius:17px!important;box-shadow:0 10px 34px #142f5726!important}
        #kinojoAdminNotificationHost button{border-radius:10px!important}
      }
      #kinojoAdminNotificationHost{position:fixed;z-index:2147483001;right:16px;bottom:calc(var(--kinojo-safe-bottom,0px) + 76px);pointer-events:none}
      #kinojoAdminNotificationHost .kinojo-admin-notification-card{
        box-sizing:border-box;position:relative;width:min(368px,calc(100vw - 32px));overflow:auto;max-height:calc(100dvh - 96px);
        border:1px solid #d5e1f1;background:#fff;color:#172b49;text-align:left;
        font:500 14px/1.55 Pretendard,system-ui,sans-serif;letter-spacing:-.025em;
        pointer-events:auto;cursor:pointer;opacity:0;transform:translateY(10px);transition:opacity .2s,transform .2s
      }
      #kinojoAdminNotificationHost .show{opacity:1;transform:none}
      #kinojoAdminNotificationHost .is-leaving{opacity:0;transform:translateY(8px);pointer-events:none}
      #kinojoAdminNotificationHost .kinojo-admin-notification-head{
        display:flex;align-items:center;gap:9px;padding:13px 54px 13px 17px;min-height:48px;box-sizing:border-box;
        color:white;background:radial-gradient(circle at 72% 28%,#ffffffaa 1px,transparent 1.6px),
          radial-gradient(circle at 64% 76%,#91d9ff 1px,transparent 2px),linear-gradient(115deg,#172f54,#235bb2)
      }
      .kinojo-admin-notification-head svg{width:19px;height:19px;flex:none;color:#b3e3ff}
      .tone-support .kinojo-admin-notification-head svg{color:#ffdc96}
      .tone-request .kinojo-admin-notification-head svg{color:#dfceff}
      #kinojoAdminNotificationHost h2{margin:0;font:800 16px/1.4 Pretendard,system-ui,sans-serif;color:inherit}
      #kinojoAdminNotificationHost p{margin:15px 17px 12px;color:#344c69;overflow-wrap:anywhere;word-break:keep-all;font:inherit}
      .kinojo-admin-notification-accent{color:#2058ac}
      #kinojoAdminNotificationHost .notice-actions{display:flex;align-items:center;justify-content:space-between;padding:0 14px 13px 17px;gap:8px}
      #kinojoAdminNotificationHost a{color:#41628e;font-size:13px;text-decoration:none;font-weight:650}
      #kinojoAdminNotificationHost a:hover{text-decoration:underline}
      #kinojoAdminNotificationHost button{cursor:pointer;border:0;background:#215bb7;color:#fff;font:700 14px/1.2 Pretendard,system-ui,sans-serif;padding:9px 20px}
      #kinojoAdminNotificationHost .kinojo-admin-notification-close{position:absolute;top:8px;right:9px;background:#ffffff16;width:34px;height:34px;padding:0;font:20px/1 system-ui}
      #kinojoAdminNotificationHost button:hover{filter:brightness(1.15)}
      #kinojoAdminNotificationHost :focus-visible{outline:2px solid #71baff;outline-offset:2px}
      @media(prefers-reduced-motion:reduce){#kinojoAdminNotificationHost .kinojo-admin-notification-card{transition:none}}
    `;
    document.head.appendChild(style);
  }

  function normalize(summary){
    const rows=[];
    const alerts=Array.isArray(summary?.calendarAlerts)?summary.calendarAlerts:[];
    for(const item of alerts){
      if(!item?.at||!item.msg)continue;
      rows.push({eventKey:'CALENDAR:'+JSON.stringify([item.kind,String(item.msg).trim().replace(/\s+/g,' ')]),tone:item.kind==='change'?'code':'support',
        title:item.kind==='change'?'게임 일정 변경':'게임 일정 확인 필요',
        characterName:'키노조 알리미',message:String(item.msg),moreCount:0,
        href:adminHref('#system/routines'),createdAt:item.at});
    }
    const code=summary?.latestCodeRequest;
    if(code&&(code.requestId||code.id)){
      const name=String(code.characterName||'캐릭터').trim()||'캐릭터';
      rows.push({
        eventKey:'CODE_REQUEST:'+String(code.requestId||code.id),tone:'code',title:'코드 요청',characterName:name,
        message:'['+name+']님이 코드 발급을 요청하였습니다.',moreCount:Math.max(0,Number(summary?.codeRequestCount||0)-1),
        href:adminHref('#requests'),createdAt:String(code.createdAt||'')
      });
    }
    const support=summary?.latestSupportRequest;
    if(support?.id){
      const name=String(support.characterName||'캐릭터').trim()||'캐릭터';
      const target=[support.teamNo?String(support.teamNo)+'팀':'',support.partyNo?String(support.partyNo)+'파티':'',support.slotNo?String(support.slotNo)+'번 슬롯':''].filter(Boolean).join(' · ');
      rows.push({
        eventKey:'FORCE_REQUEST:'+String(support.id),tone:'support',title:'포스 지원',characterName:name,
        message:'['+name+']님이 '+(target?target+'에 ':'')+'포스 지원 요청하였습니다.',moreCount:Math.max(0,Number(summary?.supportRequestCount||0)-1),
        href:adminHref('#sanctuary/requests'),createdAt:String(support.createdAt||'')
      });
    }
    const imageRequest=summary?.latestImageRequest;
    if(imageRequest?.requestId&&imageRequest?.createdAt){
      const name=String(imageRequest.characterName||imageRequest.memberMainCharacterName||'캐릭터').trim()||'캐릭터';
      rows.push({
        eventKey:'IMAGE_REQUEST:'+String(imageRequest.requestId),tone:'request',title:'참고 이미지 제작 요청',characterName:name,
        message:'['+name+']님이 참고 이미지 제작을 요청하였습니다.',moreCount:Math.max(0,Number(summary?.memberImageRequestPendingCount||0)-1),
        href:adminHref('#members/character-images'),createdAt:String(imageRequest.createdAt||'')
      });
    }
    return rows.sort((a,b)=>(Date.parse(b.createdAt)||0)-(Date.parse(a.createdAt)||0));
  }

  function clearRenderer(){
    queue.length=0;queuedKeys.clear();active=null;confirmed.clear();summaryVersion++;
    document.getElementById('kinojoAdminNotificationHost')?.remove();
  }

  async function finish(item,save){
    if(active!==item)return;
    const card=document.querySelector('#kinojoAdminNotificationHost .kinojo-admin-notification-card');
    if(save){
      if(item.saving)return;
      item.saving=true;
      card.setAttribute('aria-busy','true');
      const saved=await acknowledge([item.eventKey]);
      if(active!==item)return;
      item.saving=false;
      card.removeAttribute('aria-busy');
      if(!saved){
        const status=card.querySelector('[role="status"]');
        status.hidden=false;
        status.textContent='확인 기록을 저장하지 못했습니다. 다시 시도해 주세요.';
        return;
      }
      confirmed.add(item.eventKey);
    }
    card?.classList.add('is-leaving');
    active=null;
    setTimeout(()=>{card?.remove();showNext();},210);
  }

  function showNext(){
    if(isAdminPage()){clearRenderer();return;}
    if(active||!queue.length)return;
    if(owner!==accountKey()){clearRenderer();return;}
    let item;
    do {
      item=queue.shift();
      if(!item)return;
      queuedKeys.delete(item.eventKey);
    }while(confirmed.has(item.eventKey));
    active=item;
    let host=document.getElementById('kinojoAdminNotificationHost');
    if(!host){
      host=document.createElement('div');host.id='kinojoAdminNotificationHost';
      host.setAttribute('aria-live','polite');document.body.appendChild(host);
    }
    const card=document.createElement('article');
    card.className='kinojo-admin-notification-card tone-'+item.tone;
    const nameToken='['+item.characterName+']';
    const message=item.message.startsWith(nameToken)
      ? '<strong class="kinojo-admin-notification-accent">'+esc(nameToken)+'</strong>'+esc(item.message.slice(nameToken.length))
      : esc(item.message);
    card.innerHTML=`
      <div class="kinojo-admin-notification-head">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
          <path d="M5 10a7 7 0 0 1 14 0v3l2 4H3l2-4zM10 20a2.5 2.5 0 0 0 4 0"/>
        </svg><h2>${esc(item.title)}</h2>
      </div>
      <button class="kinojo-admin-notification-close" type="button" aria-label="알림 닫기">×</button>
      <p>${message}${item.moreCount>0?' 외 '+esc(item.moreCount)+'건':''}</p>
      <p role="status" hidden></p>
      <div class="notice-actions">
        <a href="${esc(item.href)}" target="_blank" rel="noopener noreferrer" aria-label="관리자 페이지 새 창 열기">관리자 페이지 ↗</a>
        <button type="button">확인</button>
      </div>`;
    const link=card.querySelector('a');
    card.addEventListener('click',event=>{
      if(!event.target.closest('button,a')){link.click();return;}
      finish(item,true);
    });
    link.addEventListener('keydown',event=>{
      if(event.key===' '){event.preventDefault();link.click();}
    });
    host.replaceChildren(card);
    requestAnimationFrame(()=>card.classList.add('show'));
  }

  async function enqueue(summary){
    if(!summary||summary.ok!==true||isAdminPage())return;
    const current=accountKey();
    if(owner!==current){clearRenderer();owner=current;}
    if(!owner||!Array.isArray(summary.confirmedNoticeKeys))return;
    const version=++summaryVersion;
    const rows=normalize(summary);
    for(const key of summary.confirmedNoticeKeys)confirmed.add(key);
    await importLegacy(rows);
    if(version!==summaryVersion||owner!==accountKey())return;
    queue.length=0;queuedKeys.clear();
    for(const item of rows){
      if(active?.eventKey===item.eventKey||confirmed.has(item.eventKey)||queuedKeys.has(item.eventKey))continue;
      queuedKeys.add(item.eventKey);queue.push(item);
    }
    if(active && (confirmed.has(active.eventKey)||!rows.some(row=>row.eventKey===active.eventKey))){
      finish(active,false);
    }else showNext();
  }

  function syncBadge(summary){
    const badge=document.getElementById('kinojoAdminPendingBadge');if(!badge)return;
    const total=Math.max(0,Number(summary?.totalCount||0));
    badge.textContent=total>99?'99+':String(total);badge.hidden=total<1;
  }


  function showCapacityAlert(summary){
    const info=summary?.storageAlert;
    if(summary?.ok!==true||!window.KinojoAuthSessionCore?.getSession?.()||!info)return;
    const bytes=Number(info.databaseBytes),threshold=Number(info.alertBytes),target=Number(info.targetBytes);
    const key=String(info.loginKey||'');
    if(!/^[a-f0-9]{32}$/.test(key)||!Number.isFinite(bytes)||bytes<=400000000||threshold!==400000000||target!==500000000)return;
    if(document.getElementById('kinojoStorageCapacityDialog'))return;
    const seenKey='kinojo_storage_login_notice_v555';
    try{if(localStorage.getItem(seenKey)===key)return;localStorage.setItem(seenKey,key);}catch(_err){
      if(window.__kinojoStorageNoticeKey===key)return;window.__kinojoStorageNoticeKey=key;
    }
    const modal=document.createElement('dialog');modal.id='kinojoStorageCapacityDialog';
    modal.setAttribute('aria-labelledby','kinojoStorageCapacityTitle');
    modal.style.cssText='width:min(420px,calc(100vw - 40px));box-sizing:border-box;padding:24px;border:2px solid #d97706;border-radius:16px;background:#fffbeb;color:#78350f;box-shadow:0 20px 70px #0005';
    modal.innerHTML='<h2 id="kinojoStorageCapacityTitle" style="margin:0 0 12px;font-size:20px">DB 용량 주의</h2>'
      +'<p style="line-height:1.7">현재 DB 사용량은 <strong>'+esc((bytes/1000000).toFixed(1))+'MB</strong>입니다. 400MB를 초과했습니다. 운영 상한은 500MB입니다.</p>'
      +'<p style="line-height:1.7">시스템 설정의 서버 루틴에서 자동 정리·공간 회수 상태를 확인해 주세요.</p>'
      +'<div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center"><a target="_blank" rel="noopener noreferrer" href="'+adminHref('#system/routines')+'">용량 확인 · 새 창</a><button type="button" autofocus style="margin-left:auto;padding:10px 18px">확인</button></div>';
    const remove=()=>modal.remove();
    modal.addEventListener('close',remove,{once:true});
    modal.querySelector('button').addEventListener('click',()=>modal.close());
    document.body.appendChild(modal);modal.showModal();
  }

  function handleSummary(summary){
    showCapacityAlert(summary);
    lastSummaryAt=Date.now();
    document.querySelectorAll('.kinojo-request-toast').forEach(node=>node.remove());
    syncBadge(summary);
    if(isAdminPage()){clearRenderer();return;}
    return enqueue(summary);
  }

  function installApiHook(){
    const api=window.KinojoApi;
    if(!api||typeof api.getAction!=='function')return false;
    if(api.getAction.__kinojoAdminNotificationWrapped)return true;
    const original=api.getAction.bind(api);
    const wrapped=async function(name,extra){
      const requestToken=window.KinojoAuthSessionCore?.getSession?.()?.token;
      const result=await original(name,extra);
      if(name==='notificationSummary'&&requestToken===window.KinojoAuthSessionCore?.getSession?.()?.token)await handleSummary(result);
      return result;
    };
    wrapped.__kinojoAdminNotificationWrapped=true;
    wrapped.__kinojoAdminNotificationOriginal=original;
    api.getAction=wrapped;
    return true;
  }

  async function fallbackSummary(){
    if(document.visibilityState==='hidden'||Date.now()-lastSummaryAt<35000)return;
    const api=window.KinojoApi;if(!api||typeof api.getAction!=='function')return;
    try{await api.getAction('notificationSummary',{});}catch(_err){}
  }

  function boot(){
    ensureStyles();
    if(isAdminPage())clearRenderer();
    const wait=setInterval(()=>{if(installApiHook()){clearInterval(wait);setTimeout(fallbackSummary,650);}},40);
    setTimeout(()=>clearInterval(wait),5000);
    setInterval(fallbackSummary,30000);
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(fallbackSummary,80);});
    window.addEventListener('storage',()=>{
      if(owner!==accountKey())clearRenderer();
    });
    window.addEventListener('kinojo:auth-changed',event=>{
      if(owner!==accountKey())clearRenderer();
      lastSummaryAt=0;
      if(event.detail?.loggedIn===false){document.getElementById('kinojoStorageCapacityDialog')?.close();clearRenderer();}
      setTimeout(fallbackSummary,100);
    });
  }

  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
