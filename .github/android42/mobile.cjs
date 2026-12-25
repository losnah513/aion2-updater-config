const fs=require('node:fs')
function touch(w){
 const d=w.document,s=d.createElement('style'),root=d.documentElement
 s.textContent=`
 *{-webkit-tap-highlight-color:transparent}
 body,button,summary{-webkit-user-select:none;user-select:none}
 input,textarea,[contenteditable=true]{user-select:text;-webkit-user-select:text;font-size:max(16px,1em)}
 button,summary,[role=button]{touch-action:manipulation}
 html[data-touch] :is(button,a,summary,[tabindex]):focus:not(input,textarea,[contenteditable=true]){outline:none!important}
 html:not([data-touch]) :is(button,a,summary,[tabindex]):focus-visible{outline:3px solid #478cff!important;outline-offset:-3px}
 dialog,[role=dialog],#sheet{overscroll-behavior:contain}
 @media(prefers-reduced-motion:reduce){*,*::after,*::before{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}
 @media(hover:none){button:enabled:active{filter:brightness(.9)}}
 `
 d.head.append(s)
 function modality(touch){
   root.toggleAttribute('data-touch',touch)
 }
 modality(w.matchMedia('(hover:none)').matches)
 d.addEventListener('pointerdown',e=>modality(e.pointerType!=='mouse'),true)
 d.addEventListener('keydown',e=>{if(/^(Tab|Arrow)/.test(e.key))modality(false)},true)
 // Disable sticky hover without affecting keyboard selectors in the same rule.
 function filter(list){
   for(const r of list){
     if(r.selectorText?.includes(':hover')&&!r.selectorText.includes('data-hoverable'))
       r.selectorText=r.selectorText.replaceAll(':hover',':hover:where([data-hoverable] *)')
     if(r.cssRules)filter(r.cssRules)
   }
 }
 const fine=w.matchMedia('(hover:hover) and (pointer:fine)')
 const mouse=()=>root.toggleAttribute('data-hoverable',fine.matches)
 mouse();fine.addEventListener?.('change',mouse)
 function clean(node){try{if(node.sheet)filter(node.sheet.cssRules)}catch{}}
 for(const el of d.querySelectorAll('style,link[rel=stylesheet]'))clean(el)
 d.addEventListener('load',e=>clean(e.target),true)
 new w.MutationObserver(rows=>{for(const r of rows){if(r.target.tagName==='STYLE')clean(r.target);for(const el of r.addedNodes)if(el.tagName==='STYLE')clean(el)}}).observe(d.head,{childList:true,subtree:true})
 let timer
 function reveal(){
   w.clearTimeout(timer)
   timer=w.setTimeout(()=>{
     const el=d.activeElement,v=w.visualViewport
     if(!el?.matches('input,textarea,[contenteditable=true]'))return
     const r=el.getBoundingClientRect(),top=v?.offsetTop||0
     if(r.top<top+8||r.bottom>top+(v?.height||w.innerHeight)-8)el.scrollIntoView({block:'center',inline:'nearest'})
   },90)
 }
 w.visualViewport?.addEventListener('resize',reveal)
 d.addEventListener('focusin',reveal)
}
function feature(w){
 const d=w.document,css=d.createElement('style')
 css.textContent=`@layer phone {
 #kinojoLoginModal .k-key-heading{margin:0!important;display:flex!important;align-items:center!important;gap:8px!important}
 #kinojoLoginModal #kinojoLoginCloseBtn{position:static!important;margin:0 0 0 auto!important;flex:0 0 44px!important;height:44px!important;width:44px!important;transform:none!important}
 #kinojoLoginModal .kinojo-login-card{overflow-y:auto!important;max-height:100%!important}
 #kinojoLoginModal .kinojo-login-card:not(:has(#kKeyForm:not([hidden]))) #kinojoLoginOtp{display:grid!important;grid-template-columns:repeat(6,minmax(0,1fr))!important;height:44px!important;gap:5px!important;margin:0!important;cursor:text}
 #kinojoLoginModal .kinojo-login-card #kinojoLoginOtp span{display:grid!important;place-items:center!important;font:700 19px/1 system-ui!important;color:#18376d!important;background:#f1f5fc!important;border:1px solid #cad9ee!important;border-radius:9px!important;height:44px!important;box-sizing:border-box!important}
 #kinojoLoginModal .kinojo-login-card #kinojoLoginOtp span.filled{background:#e3edff!important;border-color:#6396f4!important}
 #kinojoLoginModal #kinojoLoginCodeInput:focus+#kinojoLoginOtp span:not(.filled):first-child,#kinojoLoginModal #kinojoLoginCodeInput:focus+#kinojoLoginOtp .filled+span:not(.filled){border:2px solid #2263ed!important}
 #kjAccount button,#kjLogout button{min-height:44px!important;border:0!important;padding:10px 20px!important;border-radius:12px!important}
 #kjLogout[open]{display:block!important;width:min(82%,310px);padding:22px;border:0;border-radius:20px;color:#182d53;text-align:center}
 #kjLogout::backdrop{background:#0b1f4266}#kjLogout button{margin:4px;background:#edf3ff;color:#164690}#kjLogout button:last-child{color:white;background:#225fec}
 body:has(#arcanaCharacterSummary) #arcanaMainLayout #arcanaEquipmentToggleRow{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;align-items:stretch!important}
 body:has(#arcanaCharacterSummary) #arcanaMainLayout #arcanaEquipmentToggleRow .kj-ring{min-width:0!important;display:grid!important;grid-template-rows:1fr auto!important}
 body:has(#arcanaCharacterSummary) #arcanaMainLayout #arcanaEquipmentToggleRow .kj-ring>button:first-child{display:grid!important;grid-template-columns:1fr auto 1fr!important;justify-content:center!important;justify-items:center!important;text-align:center!important;min-width:0!important}
 body:has(#arcanaCharacterSummary) #arcanaMainLayout #arcanaEquipmentToggleRow .kj-ring small{grid-column:1/-1!important;text-align:center!important;overflow-wrap:anywhere!important;white-space:normal!important;min-width:0!important}
 body:has(#arcanaCharacterSummary) #arcanaMainLayout #arcanaEquipmentToggleRow .kj-ring button:last-child{min-height:44px!important}
 #arcanaMainLayout #arcanaEquipmentToggleRow .kj-ring>button:first-child span{grid-column:2!important;grid-row:1!important}
 #arcanaMainLayout #arcanaEquipmentToggleRow .kj-ring img{grid-column:1!important;grid-row:1!important;justify-self:center!important;max-width:100%!important}
 #arcanaMainLayout #arcanaEquipmentToggleRow .kj-ring button:last-child{width:clamp(40px,12vw,48px)!important;right:0!important}
 #arcanaMainLayout #arcanaOwnedCardGrid .arcana-owned-tabs .arcana-segment-label img{object-position:left center!important;padding-left:3px!important;box-sizing:border-box!important}
 #arcanaMainLayout #arcanaOwnedCardGrid .kj-group .kj-art{order:-1!important;flex:none!important}
 .arcana-owned-tabs .arcana-segment-label img,.kj-head .kj-art,.kj-title .kj-art{margin-inline:0 auto!important;object-position:left center!important}
 #arcanaMainLayout #arcanaOwnedCardGrid .kj-head,.kj-title,.kj-group{justify-content:flex-start!important;text-align:left!important}
 }`
 d.head.append(css)
 // Imported equipment uses an open shadow root independent of the manual editor.
 function mountLoadout(){
   const view=d.getElementById('kjLoadout')?.shadowRoot
   if(!view||view.getElementById('kjTouch'))return
   const style=d.createElement('style')
   style.id='kjTouch'
   style.textContent=`
   :host{user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}
   button{touch-action:manipulation}
   :host-context(html[data-touch]) button:focus{outline:none!important}
   button:focus-visible{outline-offset:-3px}
   button:active{filter:brightness(.93)}
   @media(hover:none){button:is(.equip,.type):not(.on):hover{background:white}}
   #card .types .type:has(img){justify-content:flex-start!important;flex-direction:row!important;gap:3px!important;padding-left:clamp(3px,1vw,9px)!important;text-align:left}
   #card .types .type img{flex:0 0 auto;width:clamp(18px,6vw,30px)!important;max-width:38%!important;object-position:left center}
   #card .type span{min-width:0;overflow-wrap:anywhere}
   #ring .pair{grid-template-columns:repeat(2,minmax(0,1fr))}
   #ring .pair .equip,#ring .ringLabel{display:grid;grid-template-columns:minmax(0,1fr);align-items:center;justify-items:center;text-align:center;min-width:0;gap:4px}
   #ring :is(.equip,.ringLabel):has(>img){grid-template-columns:clamp(24px,7vw,36px) minmax(0,1fr)}
   #ring :is(.equip,.ringLabel)>img{width:100%;max-height:36px;object-fit:contain}
   #ring :is(.equip,.ringLabel)>div{min-width:0;width:100%;text-align:center}
   #ring :is(.equip,.ringLabel) small{display:block;margin:1px auto 0;overflow-wrap:anywhere;line-height:1.25}
   #ring .pair .equip,#ring .ringLabel{position:relative;display:flex;flex-direction:column;justify-content:flex-start;align-items:center;gap:2px}
   #ring .pair .equip{padding-top:6px;grid-template-columns:none}
   #ring .pair .equip>img,#ring .ringLabel>img{width:30px;height:30px;flex:none}
   #ring .ringLabel{min-height:64px;padding:6px 50px;justify-content:center}
   #ring .ringLabel>img{position:absolute;left:8px}
   #ring .pair .equip>div,#ring .ringLabel>div{display:flex;align-items:center;justify-content:center;flex-wrap:wrap}
   #ring :is(.equip,.ringLabel)>div>small{flex:0 0 100%}
   #ring .pair .equip small{font-size:11px}
   #ring .pair .equip b{white-space:nowrap}
   #ring .ringLabel .cap{position:absolute;right:6px;font-size:11px}
   #ring .slots .compare:not(.single),#ring .compare.top{grid-template-columns:minmax(0,1fr) 34px minmax(0,1fr)!important;column-gap:4px!important;position:relative;padding-inline:4px!important}
   #ring .slots .compare:not(.single)>.option:first-child,#ring .compare.top>span:first-child{padding-inline:15px 0!important;justify-content:flex-end!important;min-width:0}
   #ring .slots .compare:not(.single)>.to,#ring .compare.top>span:last-child{padding-inline:0 15px!important;justify-content:flex-start!important;min-width:0}
   #ring .slots .compare:not(.single)>.option>strong{position:absolute;left:2px;width:14px}
   #ring .slots .compare:not(.single) :is(.option,.to)>.option{min-width:0;width:min(100%,116px)!important;justify-content:flex-start!important;overflow-wrap:anywhere}
   @media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}
   `
   view.append(style)
 }
 mountLoadout()
 if(!d.getElementById('kjLoadout')){
   const ready=new w.MutationObserver(()=>{if(d.getElementById('kjLoadout')?.shadowRoot){ready.disconnect();mountLoadout()}})
   ready.observe(d.body,{childList:true,subtree:true})
   w.setTimeout(()=>ready.disconnect(),15000)
 }
 const fix=()=>{
   const modal=d.getElementById('kinojoLoginModal'),head=modal?.querySelector('.k-key-heading'),x=modal?.querySelector('#kinojoLoginCloseBtn')
   if(head&&x&&x.parentNode!==head)head.append(x)
   const otp=modal?.querySelector('#kinojoLoginOtp'),input=modal?.querySelector('#kinojoLoginCodeInput')
   if(otp&&input&&!otp.dataset.focusBound){
     otp.dataset.focusBound='1';otp.onclick=()=>input.focus()
     input.setAttribute('aria-label','패스키 입력')
   }
 }
 fix();new w.MutationObserver(fix).observe(d.body,{childList:true})
 w.kjAskLogout=()=>{
   const dlg=d.createElement('dialog')
   dlg.id='kjLogout';dlg.setAttribute('aria-labelledby','kjLogoutTitle')
   dlg.innerHTML='<h3 id="kjLogoutTitle">로그아웃할까요?</h3><button type="button">취소</button><button type="button">로그아웃</button>'
   d.body.append(dlg);dlg.onclose=()=>dlg.remove()
   dlg.firstElementChild.nextElementSibling.onclick=()=>dlg.close()
   dlg.lastElementChild.onclick=()=>{dlg.close();d.getElementById('kinojoLogoutBtn')?.click()}
   dlg.showModal()
 }
 w.kjBack=()=>{
   const active=d.activeElement
   if(active?.matches('input,textarea,[contenteditable=true]')){active.blur();return true}
   const x=d.getElementById('kinojoLoginCloseBtn')
   if(x?.getClientRects().length){x.click();return true}
   const dlg=Array.from(d.querySelectorAll('dialog[open]')).at(-1)
   if(!dlg)return false
   if(dlg.id==='arcanaImportDialog'){dlg.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));if(dlg.open)dlg.close();return true}
   if(dlg.dispatchEvent(new w.Event('cancel',{cancelable:true}))&&dlg.open)dlg.close()
   return true
 }
 d.addEventListener('keydown',e=>{if(e.isTrusted&&e.key==='Escape'&&w.kjBack()){e.preventDefault();e.stopImmediatePropagation()}},true)
}
function shell(){
 const style=document.createElement('style')
 style.textContent=`@layer phone{
 #app button.toggle[role=switch]:enabled{background:none!important;border:0!important;box-shadow:none!important;height:44px!important;border-radius:22px!important}
 #app .toggle:before{inset:9px 0!important}#app .toggle:after{top:12px!important}
 #app #kjLogin,#app button.ico,#app .bell{position:relative}
 #app #kjLogin:before,#app button.ico:before,#app .bell:before{content:'';position:absolute;inset:-5px 0}
 #app #sheet{scroll-padding-block:12px max(12px,env(safe-area-inset-bottom))}
 }`
 document.head.append(style)
 const msg=document.getElementById('toast')
 msg?.setAttribute('role','status');msg?.setAttribute('aria-live','polite')
 document.addEventListener('click',e=>{
   if(e.isTrusted&&e.target.closest('button[role=switch]:enabled')&&Kino.platform==='android'&&!matchMedia('(prefers-reduced-motion:reduce)').matches)Kino.tapFeedback?.()
 },true)
 main.addEventListener('touchcancel',()=>{pt=null},{passive:true})
 main.addEventListener('touchstart',e=>{if(e.target.closest('input,textarea,button,select,[role=slider]')||e.touches.length!==1)pt=null},{passive:true})
 const exit=window.exitSheet
 window.exitSheet=()=>{
   if(document.activeElement?.matches('input,textarea'))return document.activeElement.blur()
   if(document.querySelector('#patch,#kjTour')||needsServer)return exit()
   if(!shade.hidden){
     if(backPrefs){const y=backPrefs.y;backPrefs=null;prefs();sheet.scrollTop=y;return}
     return close()
   }
   if(Kino.platform==='ios'&&document.querySelector('iframe.feature:not([hidden])')?.contentWindow?.kjBack?.())return
   if(accountOpen){accountOpen=false;updateLogin();panelLayout();return}
   if(page)return act('page:0')
   return exit()
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(!shade.hidden||accountOpen||page||document.querySelector('#patch,#kjTour'))){e.preventDefault();e.stopImmediatePropagation();window.exitSheet()}},true)
}
function patch(src,part){
 const once=(a,b)=>{if(src.split(a).length!==2)throw Error('unexpected '+a);src=src.replace(a,()=>b)}
 if(part!=='android'){
   once('w.kjMounted=true;',`w.kjMounted=true;(${touch})(w);(${feature})(w);`)
   once('#kjAccount,#kinojoLoginModal','#kjAccount,#kjLogout,#kinojoLoginModal')
   once("logged?d.getElementById('kinojoLogoutBtn')?.click()","logged?w.kjAskLogout()")
   if(part==='feature')return src
 }
 const ios=part==='ios'
 src=src.replaceAll(ios?'1.0.51':'1.4.3',ios?'1.0.52':'1.5.0')
 const notes=ios?'const changes=ios?[':" ]:[\n ['첫 실행 안내'"
 once(notes,(ios?notes:' ]:[')+`
 ['터치와 로그인','스위치 터치 영역을 넓히고 패스키 여섯 칸과 닫기 버튼을 정리했어요. 로그아웃 전에 한 번 더 확인해요.'],
 ['아르카나','카드 이미지는 왼쪽에, 두 반지는 이름 길이에 관계없이 중앙에 맞췄어요.'],`+(ios?'':"\n ['첫 실행 안내'"))
 once('function act(a){',`let backPrefs=null,homePos=[]
 function act(a){
 if(a==='close'&&backPrefs)return window.exitSheet()
 if(['about','permissions','audioPrefs','nightPrefs','order','server'].includes(a)&&!shade.hidden)backPrefs={y:sheet.scrollTop}
 if(a==='prefs'&&backPrefs)return window.exitSheet();`)
 once('function close('+ (ios?'':'dragged=false') +'){if(needsServer)return;', 'function close('+(ios?'':'dragged=false')+'){if(needsServer)return;backPrefs=null;')
 once("if(k==='page'){",`if(k==='page'){if(!page)homePos=[main,...main.children].map(el=>el.scrollTop);`)
 once('page=i;if(!page)applyContent();return show(true)','page=i;if(!page)applyContent();show(true);if(!page)[main,...main.children].forEach((el,j)=>el.scrollTop=homePos[j]||0);return')
 once('function toast(s,f){',"function toast(s,f){if(/Failed to fetch|NetworkError|Load failed/i.test(s))s='연결을 확인한 뒤 다시 시도해 주세요.';")
 once(ios?',3100)}':',2200)}', ',3400)}')
 const at=src.lastIndexOf('</script>')
 if(at<0)throw Error('script')
 return src.slice(0,at)+'\n;('+touch+')(window);('+shell+')();\n'+src.slice(at)
}
process.stdout.write(patch(fs.readFileSync(0,'utf8'),process.argv[2]))
