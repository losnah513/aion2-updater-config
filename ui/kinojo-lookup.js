// Shared web search. Keep page-owned forms and their data handlers intact.
(()=>{
function styleLookup(document){
 if(document.querySelector('style[data-kj-lookup]'))return
 const style=document.createElement('style')
 style.dataset.kjLookup=''
 style.textContent=`
 html body #kjChoice, html body #dvPicker, html body #lookupNotice, html body #arcanaImportDialog:not(.is-carousel){
  box-sizing:border-box!important;width:min(340px,calc(100vw - 20px))!important;max-width:340px!important;min-width:0!important;
  height:fit-content!important;max-height:calc(100dvh - 28px)!important;overflow:auto!important;scrollbar-width:none!important;
  margin:auto!important;inset:0!important;position:fixed!important;transform:none!important;padding:18px!important;
  background:#fff!important;color:#142842!important;border:0!important;border-radius:21px!important;box-shadow:none!important
 }
 html body :is(#kjChoice,#dvPicker,#lookupNotice,#arcanaImportDialog)::backdrop{background:#0b1e3d55!important;backdrop-filter:blur(5px)}
 html body :is(#kjChoice,#dvPicker,#lookupNotice,#arcanaImportDialog)::-webkit-scrollbar{display:none}
 html body :is(#kjChoice,#dvPicker,#lookupNotice,#arcanaImportDialog):not([open]){display:none!important}
 html body #kjChoice h2, html body #dvPicker h2, html body #lookupNotice h2,html body #arcanaImportDialog:not(.is-carousel) section>header{
 display:flex!important;flex-flow:row!important;justify-content:space-between!important;align-items:center!important;height:auto!important;min-height:34px!important;margin:0 0 16px!important;padding:0!important;font:bold 18px/1.35 inherit;color:#142842!important;font-size:18px!important;border:0!important;background:none!important}
 html body #arcanaImportDialog:not(.is-carousel) #arcanaImportTitle{font-size:17px!important;margin:0!important}
 html body #kjChoice .kjX,html body #dvClose,html body #arcanaImportDialog:not(.is-carousel) #arcanaImportClose,html body #lookupNotice #noticeClose{
 position:static!important;flex:none!important;display:grid!important;place-items:center!important;box-sizing:border-box!important;
 width:34px!important;height:34px!important;min-width:34px!important;min-height:34px!important;border-radius:50%!important;background:#eff4fb!important;color:#122642!important;font-size:22px!important;padding:0!important;border:none!important;line-height:1!important}
 html body #kjChoice .kjFields{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:10px!important;padding:0!important;width:100%!important;height:auto!important;margin:0!important;background:none!important;border:0!important}
 html body #kjChoice :is(#arcanaImportOpen,#dvMine),html body #kjChoice form{
 box-sizing:border-box!important;display:flex!important;align-items:center!important;justify-content:center!important;
 border:0!important;width:100%!important;min-width:0!important;max-width:100%!important;height:46px!important;min-height:46px!important;margin:0!important;padding:0!important;border-radius:12px!important;gap:6px!important;position:relative!important;
 background:radial-gradient(ellipse at 95% 115%,#46bdfd,transparent 44%),linear-gradient(105deg,#1742b8,#0776f3)!important;color:white!important;font-size:15px!important;font-weight:700!important}
 html body #kjChoice form{background:#fff!important;border:1px solid #cfdaea!important;overflow:hidden!important}
 html body #kjChoice form:focus-within{border-color:#2779f6!important}
 html body #kjChoice form input{box-sizing:border-box!important;padding:0 0 0 11px!important;min-width:0!important;width:0!important;flex:1!important;height:100%!important;border:none!important;background:none!important;color:#142842!important;font-size:16px!important;box-shadow:none!important;outline:none!important}
 html body #kjChoice form button{position:static!important;width:62px!important;min-width:0!important;padding:0!important;height:24px!important;min-height:0!important;background:none!important;border:none!important;border-left:1px solid #dae3f1!important;border-radius:0!important;font-size:14px!important;font-weight:700!important;color:#155bbe!important}
 #kjChoice button:after,#kjChoice button:before{content:none!important}
 html body button#kjSwitch{flex:none!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:5px!important;white-space:nowrap!important;font-weight:700!important;color:#1856ad!important;background:white!important;border:1px solid #cedcf1!important;border-radius:11px!important;box-sizing:border-box!important;font-size:13px!important;height:38px!important;min-height:0!important;width:auto!important;padding:0 13px!important;letter-spacing:-.045em!important}
 html body #kjSwitch svg,#kjChoice svg{width:17px;height:17px;flex:none}
 html body #kjSwitch:hover{background:#eaf3ff!important}
 html body #dvMembers button{display:flex;gap:9px;align-items:center;width:100%;padding:12px 8px;background:#f4f7fc;border:0;border-radius:10px;color:#123865;font-size:14px;margin:5px 0}
 html body #arcanaImportDialog:not(.is-carousel)>section{padding:0!important;margin:0!important;width:100%!important;border:none!important;height:auto!important;min-height:0!important;box-shadow:none!important}
 html body #arcanaImportDialog:not(.is-carousel) #arcanaImportStatus:not(:empty):not(:has(.kj-refresh-card)),html body #lookupNotice #status{display:block!important;background:linear-gradient(110deg,#173761,#2169c8)!important;color:white!important;border-radius:14px!important;padding:16px!important;margin:0!important;line-height:1.55!important;font-size:14px!important}
 html body #lookupNotice #status[data-busy=true]:after,html body #arcanaImportDialog #arcanaImportStatus[data-working=true]:not(:has(.kj-refresh-card)):after{content:'';display:block;border-radius:9px;height:5px;margin-top:14px;background:linear-gradient(90deg,#ffffff40 25%,#75dfff 50%,#ffffff40 75%) 0/200%;animation:kjBar 1.6s infinite linear}
 @keyframes kjBar{to{background-position:-200%}}
 html body #arcanaImportDialog #arcanaImportStatus:has(.kj-refresh-card){padding:0!important;margin:0!important}
 html body #arcanaImportDialog .kj-refresh-card{display:grid!important;grid-template-columns:1fr 1fr;gap:6px;width:100%}
 html body #arcanaImportDialog .kj-refresh-card>*{grid-column:1/-1}
 html body #arcanaImportDialog .kj-refresh-hero{display:grid!important;gap:10px;background:linear-gradient(110deg,#173761,#2169c8)!important;color:#fff!important;border-radius:14px!important;padding:14px!important}
 html body #arcanaImportDialog .kj-refresh-line{display:flex;justify-content:space-between;gap:5px;font-size:12px}
 html body #arcanaImportDialog .kj-refresh-line:first-child{font-size:16px}
 html body #arcanaImportDialog .kj-refresh-group{grid-column:auto;border-radius:9px;background:#eff5fc;color:#173c71;padding:10px;margin:0}
 html body #arcanaImportDialog .kj-refresh-track{display:block;height:5px;background:#fff4;border-radius:7px;overflow:hidden}
 html body #arcanaImportDialog .kj-refresh-track span{display:block;background:#76dfff;height:100%}
 html body #arcanaImportDialog .kj-refresh-track:not([aria-valuenow]){background:linear-gradient(90deg,#ffffff40 25%,#75dfff 50%,#ffffff40 75%) 0/200%;animation:kjBar 1.6s infinite linear}
 @media(max-width:1000px){html body button#kjSwitch{font-size:12px!important;height:34px!important;padding:0 9px!important}}
 @media(max-width:365px){html body button#kjSwitch{font-size:11px!important;padding:0 6px!important}#kjSwitch svg{display:none}}
 `
 style.textContent='@layer kinojo-unified {'+style.textContent+'}'
 style.textContent+=`
 @layer kinojo-unified {
 html body #kjChoice{font-family:system-ui,sans-serif!important;letter-spacing:-.03em!important;max-height:calc(100dvh - var(--lookup-top) - var(--lookup-bottom) - 16px)!important;inset:var(--lookup-top) 0 var(--lookup-bottom)!important}
 #kjChoice::backdrop{clip-path:inset(var(--lookup-top) 0 var(--lookup-bottom));background:#0b1e3d55!important;backdrop-filter:blur(5px)!important}
 html body #kjChoice h2,html body #kjChoiceTitle{font:700 18px/1.35 system-ui!important;color:#142842!important}
 html body #kjChoice .kjX{background:transparent!important;color:#162e50!important;border:none!important;padding:0!important;display:grid!important;place-items:center!important;width:44px!important;height:44px!important;margin:-5px!important;transition:background-color .15s,scale .12s!important;border-radius:50%!important}
 html body #kjChoice .kjX svg{width:22px!important;height:22px!important}
 @media(hover:hover){html body #kjChoice .kjX:hover{background:#e4efff!important;color:#145bd6!important}}
 html body #kjChoice .kjX:active{scale:.9}
 html body #kjChoice form input,html body #kjChoice form input::placeholder{font:600 14px/1.3 system-ui!important;letter-spacing:-.03em!important}
 html body #kjChoice form button{background:transparent!important;color:#155bbe!important;border-radius:0!important;border:0!important;border-left:1px solid #dae3f1!important;font:700 14px/24px system-ui!important}
 #kjChoice #lookupInfo{font:13px/1.5 system-ui;word-break:keep-all;margin-bottom:0}
 }`
 document.head.append(style)
}
function bind(dialog,switcher){
 const doc=dialog.ownerDocument,win=doc.defaultView
 styleLookup(doc)
 if(doc!==document)styleLookup(document)
 doc.getElementById('kjChoiceTitle').textContent='캐릭터 조회'
 const close=dialog.querySelector('.kjX')
 close.setAttribute('aria-label','캐릭터 조회 닫기')
 close.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5 L19 19 M19 5 L5 19"/></svg>'
 close.onclick=()=>dialog.close()
 const fit=()=>{
  const header=doc.querySelector('.kinojo-topbar'),player=doc.querySelector('[data-home-bgm]')
  const top=header?.getBoundingClientRect().bottom||0
  const bottom=player?.offsetHeight?win.innerHeight-player.getBoundingClientRect().top:0
  dialog.style.setProperty('--lookup-top',Math.max(0,top)+'px')
  dialog.style.setProperty('--lookup-bottom',Math.max(0,bottom)+'px')
 }
 fit()
 win.addEventListener('resize',fit)
 switcher.addEventListener('click',fit,true)
 dialog.addEventListener('close',()=>{if(!doc.querySelector('dialog[open]'))switcher.focus({preventScroll:true})})
}
function install(container,controls,mine,form,board=false){
 const dialog=document.createElement('dialog'),switcher=document.createElement('button')
 dialog.id='kjChoice';dialog.setAttribute('aria-labelledby','kjChoiceTitle')
 dialog.innerHTML='<h2><span id="kjChoiceTitle">캐릭터 조회</span><button type="button" class="kjX" aria-label="닫기">×</button></h2>'
 const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="'+d+'"/></svg>'
 switcher.id='kjSwitch';switcher.type='button';switcher.setAttribute('aria-haspopup','dialog')
 switcher.innerHTML=icon('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6')+'<span>캐릭터 조회</span>'
 container.append(switcher)
 controls.classList.add('kjFields');dialog.append(controls);document.body.append(dialog)
 mine.insertAdjacentHTML('afterbegin',icon('M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2'))
 switcher.onclick=()=>{dialog.showModal();mine.focus({preventScroll:true})}
 const close=()=>dialog.close()
 bind(dialog,switcher)
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}})
 mine.addEventListener('click',close,true)
 form.addEventListener('submit',()=>{const input=form.querySelector("input");if(!board&&!/^[가-힣a-zA-Z0-9]{1,20}\s*\[\s*[가-힣]{1,12}\s*\]$/.test(input.value.normalize("NFKC").trim()))return;input.blur();close()},true)
 for(const [el,radius] of [[dialog,21],[switcher,11],[mine,12],[form,12]])el.style.setProperty('border-radius',radius+'px','important')
 return switcher
}
window.KinojoLookup=Object.freeze({install,bind})
})()
