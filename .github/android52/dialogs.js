// Installed in the Android WebView and the offline home-screen app.
// Only presentation is shared. Each screen owns its request, focus and close handlers.
function installAppDialogs(doc){
 if(doc.querySelector('style[data-app-dialogs]'))return;
 const style=doc.createElement('style');
 style.dataset.appDialogs='';
 const close=':is(#kjChoice .kjX,#helpBox button[aria-label="닫기"],#dvClose,#lookupNotice:has(#status[data-busy]) #noticeClose,#arcanaImportDialog:not(.is-carousel) #arcanaImportClose,#kinojoLoginCloseBtn,#kinojoLoginCompleteCloseBtn,.orbDialog>.orbRow>button[aria-label="닫기"],.orbSettings>.orbClose,#sheet>.bar button[data-a="close"],.patchHead button[aria-label="닫기"]):not([hidden])';
 style.textContent=`
 @layer appDialogs {
  #period details>summary {min-height:44px}
  #kjChoice {
   box-sizing:border-box;width:min(340px,100% - 20px)!important;max-width:340px!important;min-width:0;
   margin:auto;inset:0;padding:18px!important;border:0;border-radius:21px!important;
   background:white;color:#142842;box-shadow:none!important;
   max-height:calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom))!important;
   overflow:auto;overscroll-behavior:contain;scrollbar-width:none;touch-action:pan-y;
  }
  #kjChoice::backdrop {background:#0b1e3d55!important;backdrop-filter:blur(5px)!important}
  #kjChoice h2 {display:flex;align-items:center;justify-content:space-between;
    margin:-5px -5px 11px 0!important;padding:0!important;font:inherit;font-weight:800!important;font-size:17px!important;line-height:1.35}
  #kjChoice .kjFields {display:grid;gap:10px}
  #kjChoice .kjFields>button {gap:6px!important;font-size:16px!important;font-weight:700!important}
  #kjChoice .kjFields>button svg {display:block!important;width:17px!important;height:17px!important;flex:none}
  #kjChoice form input {font-size:16px!important;font-weight:500!important;letter-spacing:-.03em}
  #kjChoice form input::placeholder {color:#687687!important;font-weight:500!important;opacity:1}
  #kjChoice form button {
   width:62px!important;height:100%!important;min-height:44px!important;
   border:0!important;border-radius:0!important;color:#1856ad!important;font-size:14px!important;
   background:linear-gradient(#dae3f1,#dae3f1) left center/1px 24px no-repeat!important;touch-action:manipulation;
  }
  #kjChoice #lookupInfo {margin:10px 0 0;font-size:13px;line-height:1.45;color:#40546c;word-break:keep-all}
  #kjChoice #lookupInfo:empty {display:none}
  ${close} {
   display:grid!important;place-items:center!important;width:44px!important;height:44px!important;
   min-width:44px!important;min-height:44px!important;flex:0 0 44px!important;
   background:transparent!important;color:#162e50!important;box-shadow:none!important;
   padding:0!important;border:0!important;font-size:0!important;touch-action:manipulation;
  }
  ${close}>:is(svg,img) {display:none!important}
  ${close}::before {
   content:""!important;display:block!important;position:static!important;width:22px!important;height:22px!important;
   background:currentColor!important;transform:none!important;
   mask:center / contain no-repeat url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M5 5 L19 19 M19 5 L5 19' fill='none' stroke='black' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E");
  }
  ${close}:active {color:#145bd6!important;background:#e4efff!important;border-radius:50%}
  html:not([data-touch]) ${close}:focus-visible, html:not([data-touch]) #kjChoice form button:focus-visible {outline:2px solid #145bd6!important;outline-offset:-3px}
 }
 `;
 doc.head.prepend(style);
 function sync(){
  const x=doc.querySelector('#kjChoice .kjX');
  if(x)x.setAttribute('aria-label','캐릭터 조회 닫기');
  const lookup=doc.getElementById('lookupNotice');
  if(lookup?.querySelector('#status[data-busy]'))lookup.querySelector('#noticeClose')?.setAttribute('aria-label','조회 안내 닫기');
  const title=doc.querySelector('#kjChoiceTitle');
  if(title?.textContent==='다른 캐릭터 조회')title.textContent='캐릭터 조회';
  const mine=doc.querySelector('#kjChoice .kjFields>button');
  if(mine&&!mine.querySelector('svg'))mine.insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2"/></svg>');
 }
 sync();
 doc.addEventListener('beforetoggle',e=>{if(['kjChoice','lookupNotice'].includes(e.target.id)&&e.newState==='open')sync()},true);
 doc.addEventListener('click',e=>{if(e.target.closest?.('#kjSwitch'))sync()},true);
}
