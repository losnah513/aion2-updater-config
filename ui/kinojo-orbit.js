// KINOJO Orbit. Presentation only. Mounted once in each document.
function installOrbit(w){
 const d=w.document, $=sel=>d.querySelector(sel)
 if(w.kjOrbit)return
 w.kjOrbit=true; if(!w.kjMounted)(function loginPreview(w){
 const d=w.document,css=d.createElement('style')
 css.textContent=`@layer kj-orbit {
 #kinojoLoginModal .kinojo-login-card #kinojoLoginCodeInput{
   text-align:center!important;text-indent:0!important;padding-inline:10px!important;
   box-sizing:border-box!important;direction:ltr!important
 }
 #kinojoLoginModal .kinojo-login-card #kinojoLoginOtp .kinojo-code-otp-cell{
   text-align:center!important;text-indent:0!important;letter-spacing:normal!important;
   display:grid!important;place-items:center!important;line-height:1!important
 }
 #kinojoLoginModal .kinojo-login-card #kinojoLoginOtp .kinojo-code-otp-cell.filled{
   background:#dbeaff!important;color:#154da9!important;border-color:#548bfa!important
 }
 }`
 d.head.append(css)
 // Only paint the preview. Changing value or selection here would break the IME.
 function paint(input){
   if(!input.isConnected)return
   const otp=d.getElementById('kinojoLoginOtp')
   if(!otp)return
   const cells=otp.querySelectorAll('.kinojo-code-otp-cell')
   const chars=Array.from(input.value.normalize('NFC').replace(/\s+/g,'').replace(/[a-z]/g,c=>c.toUpperCase()))
   cells.forEach((cell,i)=>{
     const ch=chars[i]||''
     if(cell.textContent!==ch)cell.textContent=ch
     cell.classList.toggle('filled',!!ch)
   })
   otp.classList.toggle('is-filled',chars.length>=cells.length)
 }
 function update(e){
   const input=e.target
   if(input.id!=='kinojoLoginCodeInput')return
   if(e.type!=='compositionupdate')paint(input)
   // Some Android keyboards update the DOM after compositionupdate.
   if(e.type.startsWith('composition'))w.requestAnimationFrame(()=>paint(input))
 }
 for(const type of ['input','compositionupdate','compositionend','change','focusin'])d.addEventListener(type,update)
})(w);
 const priority=d.createElement('style')
 priority.textContent='@layer dv-board-web,kj-orbit;'
 d.head.prepend(priority)
 const make=(tag,cls,text)=>{const x=d.createElement(tag);if(cls)x.className=cls;if(text!=null)x.textContent=text;return x}
 const button=(label,fn)=>{const x=make('button','',label);x.type='button';x.onclick=fn;return x}
 const style=(root,css)=>{let s=make('style');s.textContent=css;root.append(s)}
 // One deterministic star field in viewport coordinates. No DOM children inside managed buttons.
 let seed=83
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const speeds=[36,26,18,10,4]
 const legacySurface=!w.document.querySelector('link[href*="kinojo-unified.css"]')
 const layers=(legacySurface?speeds:[]).map((k,i)=>{
  const c=make('canvas');c.width=1280;c.height=1400
  const g=c.getContext('2d')
  for(let n=0;n<[790,520,390,190,94][i];n++){
   const x=rand()*1280,y=rand()*1400,r=.95+i*.39
   g.fillStyle='rgba(220,250,255,'+(.35+.5*rand())+')'
   g.beginPath()
   if(i<4)g.arc(x,y,r,0,Math.PI*2)
   else for(const [a,b] of [[-8,0],[-2,-2],[0,-8],[2,-2],[8,0],[2,2],[0,8],[-2,2]])g.lineTo(x+a,y+b)
   g.fill()
  }
  return 'url('+c.toDataURL()+')'
 })
 const selectedBoard='body[data-board-web] :is(#workspace,#viewer) .board:not(.orbExtra) #tabs>button[aria-pressed=true],body[data-board-web] :is(#workspace,#viewer) .board.orbExtra #tabs>button.orbSpecial[aria-pressed=true]'
 const selectors='#kinojoCodeRequestLookupBtn,#numbers:checked,.orbShortcut,.orbActive,#kjLogin,.bell.on,.hero .tag,#app .chip.on,#app .tones button.on,#app [data-a="install"],nav button.on .tabIcon,.kinojo-login-submit,.kj-welcome:not([data-flow]),#dvHero:not([data-flow]),#dvMine,#kjChoice .kjFields>button:first-child,#arcanaImportOpen,#arcanaCharacterSummary[data-sync],.arcana-character-entry:not([data-flow]),.kjFlow>i,.kj-refresh-hero,.kj-refresh-track span,.kj-refresh-line>i,.orbActive,.orbDialog button[aria-pressed=true],#app button.primary,#app button.blue,#app .toggle.on'
 const shadowSelectors='#actions .primary,#mobileNav button[aria-pressed=true],.meter>*,.compare.diff>.tag,.types button[aria-pressed=true]'
 const paintCSS=legacySurface?`background-color:#074cb3!important;background-image:${layers.join(',')},radial-gradient(ellipse at 85% 17%,#009de9,transparent 55%),linear-gradient(133deg,#082b83,#075dd3 55%,#063b94)!important;background-size:${'640px 700px,'.repeat(5)}var(--ow,100vw) var(--oh,100vh),var(--ow,100vw) var(--oh,100vh)!important;background-position:${speeds.map((k,i)=>'calc(var(--ox,0px) + var(--x'+i+',0px) + var(--kj-star-x,0px) * '+(k/36)+') calc(var(--oy,0px) + var(--y'+i+',0px) + var(--kj-star-y,0px) * '+(k/36)+')').join(',')},var(--ox,0px) var(--oy,0px),var(--ox,0px) var(--oy,0px)!important;color:white!important;text-shadow:0 1px 3px #052b7566`:`--star-target:1;color:white!important`
 if(d.body?.hasAttribute('data-board-web')){
  style(d.head,`@layer kj-orbit {
   html body .dv :is(#workspace,#viewer) .board .viewport #grid#grid{
    width:100%!important;height:100%!important;aspect-ratio:auto!important;
    max-width:none!important;max-height:none!important;overflow:hidden!important
   }
   html body .dv :is(#workspace,#viewer) .board #tabs#tabs#tabs>button{
    border-radius:10px!important;min-width:0!important
   }
   html body .dv :is(#workspace,#viewer) .board #tabs#tabs#tabs{
    position:relative!important;isolation:isolate
   }
   #tabs[data-slider]::before{
    content:'';position:absolute;left:0;top:0;pointer-events:none;z-index:-1;border-radius:10px!important;clip-path:inset(0 round 10px);
    width:var(--tab-w);height:var(--tab-h);transform:var(--tab-motion);
    ${paintCSS}
   }
   html body .dv :is(#workspace,#viewer) .board #tabs#tabs#tabs>button{
    background:transparent!important;color:#183a64!important;text-decoration:none!important;box-shadow:none!important
   }
   html body .dv :is(#workspace,#viewer) .board #tabs#tabs#tabs>button[data-lit]{
    color:white!important;text-shadow:0 1px 3px #052b7566
   }
   @media(min-width:960px) and (max-width:1150px){
    html body .dv #workspace.orbWeb .board #tabs#tabs>button{gap:0!important}
    html body .dv #workspace.orbWeb .board #tabs#tabs>button .orbGem{width:18px!important;height:18px!important}
   }
   #tabs [data-lit] .orbGem:after{background:conic-gradient(#fff var(--progress,0deg),#ffffff47 0)!important}
   @media(min-width:960px){
    html body .dv #workspace.orbWeb .board #tabs#tabs{padding-inline:10px 247px!important;gap:4px!important;align-items:center!important}
    html body .dv #workspace.orbWeb .board #tabs#tabs>button{height:44px!important;white-space:nowrap;flex-wrap:nowrap!important;padding:0 2px!important;font-weight:700!important}
   }
  }`)
 }
 const rule=sel=>'@layer kj-orbit { :is(#orbA#orbB#orbC,'+sel+'){'+paintCSS+'}}'
 style(d.head,rule(selectors.replace(',#app .toggle.on',''))+`
 @layer kj-orbit{
 html body #app#app button.toggle.on:before{${paintCSS}}
 html body .kinojo-common-toast{position:fixed!important;inset:50% auto auto 50%!important;transform:translate(-50%,-50%)!important;width:max-content!important;max-width:88vw!important;height:fit-content!important;margin:0!important;padding:13px 18px!important;text-align:center!important;border-radius:15px!important;pointer-events:none!important;z-index:2147483646!important}
 html body .kjFlow>i:before,html body #dvHero:before,html body #dvHero:after,html body #kjLogin:after,html body #app .hero .tag:before{background-image:none!important}
 }`)
 style(d.head,`@layer kj-orbit {
 #kjChoice .kjFields>button,#kjChoice form{border-radius:13px!important}
 #kjChoice{border-radius:22px!important}
 }`)
 const decorateLogin=()=>{const heading=$('#kinojoLoginTitle');if(heading?.textContent==='PASS KEY')heading.textContent='패스키 로그인'}
 let sr,targets=[],dirty=true,position=true,base=null,x=0,y=0,dx=0,dy=0,last=0
 const root=d.documentElement,reduce=w.matchMedia('(prefers-reduced-motion:reduce)')
 function sensor(e){
  if(e.gamma==null||e.beta==null||reduce.matches)return
  base??=[e.gamma,e.beta]
  const a=(w.screen.orientation?.angle||0)*Math.PI/180,u=e.gamma-base[0],v=e.beta-base[1],clamp=z=>Math.max(-1.6,Math.min(1.6,z/10))
  x=clamp(u*Math.cos(a)+v*Math.sin(a));y=clamp(v*Math.cos(a)-u*Math.sin(a))
 }
 w.addEventListener('deviceorientation',sensor)
 if(w.DeviceOrientationEvent?.requestPermission){
  const ctl=button('별빛 기울기 켜기',async()=>{try{if(await w.DeviceOrientationEvent.requestPermission()==='granted')ctl.remove();else ctl.textContent='기울기 권한 꺼짐'}catch{ctl.textContent='기울기 사용 불가'}})
  d.addEventListener('click',()=>{const panel=$('#kjAccount,.settingsGroup');if(panel&&!ctl.isConnected)panel.append(ctl)},true)
 }
 w.addEventListener('resize',()=>{position=true;base=null;x=y=0})
 w.addEventListener('scroll',()=>position=true,true)
 const observer=new w.MutationObserver(records=>{
  if(!dirty&&records.some(r=>!r.target.closest?.('#grid, .bgm-meter, .kinojo-bgm-lyrics')))dirty=true
 })
 function observe(r){observer.observe(r,{childList:true,subtree:true,attributes:true,attributeFilter:['class','hidden','open','aria-pressed','data-flow','data-sync','data-result']})}
 observe(d.body)
 function refresh(){
  decorateLogin()
  const shadow=$('#kjLoadout')?.shadowRoot
  if(shadow&&shadow!==sr){
   sr=shadow;observe(sr)
   style(sr,rule(shadowSelectors)+`
   #actions#actions{border:1px solid #d9e6fb!important;border-radius:17px!important;background:white!important;box-shadow:0 3px 12px #18366a0a}
   #actions#actions button{border-radius:12px!important}
   #skills .skill.analyzed>span:nth-child(3){color:#135bd0;font-weight:800;background:#e9f2ff;border-radius:7px;padding:4px 0}
   #skills .skill.analyzed>span.dec:nth-child(3){color:#b14535;background:#fff0ea}
   #workspace :is(#ring,#card) .compare:not(.single)>.option>.option{justify-content:flex-end!important}
   #workspace .compare .option>.icon{flex:none}
   @media(max-width:520px){
    #workspace #card .compare:not(.single)>.option>strong{display:none}
    #workspace #card .compare:not(.single) .optionName{white-space:normal!important;overflow-wrap:anywhere;line-height:1.25}
   }
   @media(max-height:480px) and (min-width:640px) and (max-width:1049px){
    #actions#actions{padding:1px 4px!important;align-self:center}
   }
   #actions#actions{display:grid!important;grid-template-columns:1fr 1.36fr 1fr!important;gap:6px!important;width:min(100%,540px)!important;justify-self:center!important;margin-inline:auto!important;padding:4px 6px!important;box-sizing:border-box}
   #actions#actions button{min-width:0!important;height:42px!important;min-height:40px!important;padding:3px!important}
   @media(min-width:640px) and (max-width:1049px) and (max-height:480px){
    :host(#kjLoadout){grid-template-columns:1fr minmax(0,48%) 1fr!important}
    #mobileNav#mobileNav{display:grid!important;grid-template-columns: .68fr 1fr 1.15fr;gap:1px;min-width:0}
    #mobileNav#mobileNav button{padding:0 1px!important;min-width:0;font-size:clamp(11px,1.45vw,13px)!important;white-space:normal;word-break:keep-all}
    #actions#actions button{font-size:12px!important}
   }
   #workspace :is(#ring,#card) .compare:not(.single){grid-template-columns:minmax(0,1fr) 36px minmax(0,1fr)!important;column-gap:clamp(8px,1.6vw,16px)!important}
   #workspace .compare:not(.single)>.option{justify-content:flex-end!important;text-align:right;padding:0!important}
   #workspace .compare:not(.single)>.option>strong{margin-right:auto}
   #workspace .compare:not(.single)>.option>.option{display:flex!important;flex-direction:row!important;justify-content:flex-end!important;text-align:right!important;margin:0!important;gap:3px!important}
   #workspace .compare:not(.single)>.option>.option>.optionName{order:-1}
   #workspace .compare:not(.single)>.to{padding:0!important}
   #workspace .compare:not(.single)>.to>.option{display:flex!important;justify-content:flex-start!important;gap:3px!important}
   #workspace .compare:not(.single)>.to .rank{order:-2}
   #workspace .compare .rank{font-size:14px!important;font-weight:850;min-width:18px!important;text-align:center;flex:none}
   #workspace .compare .option span{min-width:0;overflow:hidden;text-overflow:ellipsis}
   `)
  }
  targets=[...d.querySelectorAll(selectors),...sr?.querySelectorAll(shadowSelectors)||[]]
  for(const e of targets)if(e.style.backgroundImage.startsWith('linear-gradient(108deg'))e.style.removeProperty('background')
  dirty=false;position=true
 }
 let moveBoardTab
 function step(t){
  w.requestAnimationFrame(step)
  if(d.hidden)return
  if(dirty)refresh()
  moveBoardTab?.(t,position)
  if(!legacySurface){position=false;return}
  if(!position&&(t-last<40||reduce.matches))return
  last=t
  let offsetX=0,offsetY=0,W=w.innerWidth,H=w.innerHeight
  try{const frame=w.frameElement;if(frame){const r=frame.getBoundingClientRect();offsetX=r.left;offsetY=r.top;W=w.parent.innerWidth;H=w.parent.innerHeight}}catch{}
  if(position){
   const boxes=targets.map(e=>e.getBoundingClientRect())
   root.style.setProperty('--ow',W+'px');root.style.setProperty('--oh',H+'px')
   targets.forEach((e,i)=>{e.style.setProperty('--ox',-boxes[i].left-offsetX+'px');e.style.setProperty('--oy',-boxes[i].top-offsetY+'px')})
   position=false
  }
  if(reduce.matches)return
  dx+=.18*(x-dx);dy+=.18*(y-dy)
  const time=(w.performance.timeOrigin+t)/1000
  speeds.forEach((k,i)=>{
   root.style.setProperty('--x'+i,((time*(3+k*.45))%640+dx*k).toFixed(2)+'px')
   root.style.setProperty('--y'+i,((time*(1+i*.3))%700+dy*k).toFixed(2)+'px')
  })
 }
 if($('#grid'))style(d.head,`@layer kj-orbit{
html body .dv #workspace.orbWeb{display:block!important;max-height:none!important;overflow:visible!important}
html body .dv #workspace.orbWeb .orbSettings[open]{display:block!important;position:fixed!important;inset:0!important;margin:auto!important;width:min(410px,94vw)!important;padding:14px!important;border:0!important;max-height:88dvh!important;overflow:auto!important;border-radius:22px!important;background:#fff!important}
.orbSettings::backdrop{background:#142b4770;backdrop-filter:blur(7px)}
html body .dv #workspace.orbWeb .orbSettings .settings{display:block!important;position:static!important;max-height:none!important;overflow:visible!important}
.orbSettings .orbClose{display:block;margin-left:auto;margin-bottom:10px;border-radius:10px!important;background:#edf4ff!important;color:#1455b3!important;padding:8px 15px;border:0}
html body .dv #workspace .orbShortcut{display:block!important;font-size:13px!important;border-radius:10px!important;padding:6px 14px!important}
html body .dv #workspace .board{background:transparent!important;border:0!important;box-shadow:none!important}
html body .dv #workspace .board>.line{justify-content:flex-end!important}
html body .dv #workspace #tabs{background:white!important;border-radius:16px!important;border:1px solid #dae5f5!important;gap:5px!important;padding:5px!important}
html body .dv #workspace #tabs#tabs button{border:0!important;border-radius:11px!important;display:flex!important;align-items:center!important;background:white!important;color:#294562!important}
html body .dv #workspace .board:not(.orbExtra) #tabs#tabs button[aria-pressed=true],html body .dv #workspace .orbExtra #tabs#tabs .orbSpecial[aria-pressed=true]{background:transparent!important;color:#075fc4!important;box-shadow:none!important}
html body .dv #workspace .orbGem{border-radius:50%!important;outline:2px solid #83c2fc!important;outline-offset:2px}
html body .dv #workspace .stage,html body .dv #workspace .orbPort{border-radius:18px!important}
html body .dv #dvHero #compare,html body .dv #workspace .orbSwitch,.orbDialog .orbSwitch{border-radius:13px!important;padding:3px!important}
html body .dv #dvHero #compare button,html body .dv .orbSwitch button,.orbDialog button,.orbBar button{border-radius:10px!important}
html body .dv #workspace .stage>.line{font-size:12px!important;gap:8px;color:white!important;display:flex!important;align-items:center!important;justify-content:space-between!important;flex-wrap:wrap}
.orbCaption{font-size:13px;font-weight:750;color:#d1f6ff}
html body .dv #workspace .stage #numbers{appearance:none!important;display:inline-block!important;background-color:#586c83;border:0!important;width:42px!important;height:24px!important;vertical-align:middle;border-radius:14px!important;position:relative!important;cursor:pointer}
#workspace .stage #numbers:after{content:'';position:absolute;left:3px;top:3px;background:white;height:18px;width:18px;border-radius:50%;transition:transform .16s}
#workspace .stage #numbers:checked:after{transform:translateX(18px)}
.orbPeek{width:100%;display:flex;align-items:center;gap:4px;overflow:hidden;font-size:12px;color:#152e50}
.orbPeek b{white-space:nowrap}
.orbPeek b:nth-of-type(2){margin-left:auto}
html body .dv .orbPeek button{min-height:26px!important;padding:0!important;background:transparent!important}
.orbPeek img{width:25px;height:25px;display:block;border-radius:7px!important}
.orbPeek span{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
#workspace .orbBar{border:1px solid #dae5f5!important;border-radius:15px!important;padding:8px 12px!important}
@media(min-width:960px){
html body .dv #workspace.orbWeb>.board:has(#tabs){display:grid!important;grid-template-columns:clamp(308px,28%,372px) minmax(0,1fr)!important;grid-template-rows:auto minmax(0,1fr) auto!important;gap:10px!important;height:var(--orb-height,calc(100dvh - 266px))!important}
html.kinojo-content-only body .dv #workspace.orbWeb>.board:has(#tabs){height:max(480px,calc(100dvh - 150px))!important}
html body .dv #workspace.orbWeb #tabs{grid-area:1/1/2/-1!important;padding-right:205px!important;min-height:62px!important;box-sizing:border-box!important}
html body .dv #workspace.orbWeb #tabs#tabs>button{flex-direction:row!important;justify-content:center!important;gap:5px!important;font-size:13px!important;flex-wrap:wrap}
html body .dv #workspace.orbWeb #tabs#tabs small{display:none}
html body .dv #workspace.orbWeb .board>.line{grid-area:1/1/2/-1!important;justify-self:end;align-self:center;z-index:4;margin-right:10px!important;background:none!important}
html body .dv #workspace.orbWeb .board .stage,html body .dv #workspace.orbWeb .orbPort{grid-area:2/2!important}
html body .dv #workspace.orbWeb .board:not(:has(.orbSide:not([hidden]))) .stage,html body .dv #workspace.orbWeb .board:not(:has(.orbSide:not([hidden]))) .orbPort{grid-column:1/-1!important}
html body .dv #workspace.orbWeb .orbSide:not([hidden]){grid-area:2/1!important;display:flex!important;flex-direction:column!important;gap:10px!important;padding:15px!important;min-height:0!important;overflow:hidden!important;border-radius:18px!important;border:1px solid #dbe5f2!important;background:#fff!important}
html body .dv #workspace.orbWeb .orbSide>strong{font-size:17px!important;margin:0!important;color:#102947!important}
html body .dv #workspace.orbWeb .orbSide .orbEffects{max-height:none!important;min-height:0!important;flex:1!important;overflow-y:auto!important;padding:0!important;border:0!important}
html body .dv #workspace.orbWeb .orbSide .orbSwitch{display:flex!important;position:sticky;top:0;background:#eaf0fa!important}
html body .dv #workspace.orbWeb .orbSide button{border-radius:10px!important;min-height:36px!important;border:0!important}
html body .dv #workspace.orbWeb .orbSide .orbCards{display:grid!important;grid-template-columns:1fr!important;gap:5px!important}
html body .dv #workspace.orbWeb .orbSide .orbCards:has(img){grid-template-columns:repeat(2,minmax(0,1fr))!important}
html body .dv .orbSide .orbCards button{display:flex!important;align-items:center!important;background:#f2f6fc!important;padding:8px!important;gap:5px!important;font-size:13px!important;color:#1b3658!important}
html body .dv .orbSide .orbCards button:focus-visible,html body .dv .orbSide .orbCards button:hover{background:#e1efff!important}
html body .dv .orbSide .orbCards img{border-radius:6px!important;width:23px!important;height:23px!important}
html body .dv #workspace.orbWeb .orbBar{grid-area:3/1/4/-1!important}
html body .dv #workspace.orbWeb .orbBar:has(.orbSwitch){display:none!important}
}
@media(max-width:1150px) and (min-width:960px){html body .dv #workspace.orbWeb #tabs#tabs>button{flex-direction:column!important;font-size:12px!important}}
@media(max-width:619px){.orbPeek button:nth-of-type(n+4){display:none!important}.orbCaption{display:none}.orbPeek{font-size:11px}}
}
@media(min-width:960px){
html body .dv #workspace.orbWeb .board>.line{z-index:5!important;width:max-content!important;max-width:208px!important}
html body .dv #workspace.orbWeb .boardTools{width:auto!important;flex:none!important;white-space:nowrap!important}
html body .dv #workspace.orbWeb .boardTools #expand{width:42px!important;height:36px!important;border-radius:10px!important}
html body .dv #workspace.orbWeb .boardTools #expand:after{display:none!important}
html body .dv #workspace.orbWeb .board #tabs#tabs>button small{display:none!important}
html body .dv #workspace.orbWeb #tabs{padding-right:187px!important}
}
#workspace .orbSettings .panels{display:flex!important;gap:9px!important}
#workspace .orbSettings .panels section{border-radius:14px!important;background:#f5f8ff!important;padding:6px!important}
#workspace .orbSettings .panels .panelToggle{border-radius:10px!important}
#workspace .orbSettings .panels :is(input,select,button){border-radius:9px!important}
#workspace .orbSettings .panelBody{max-height:54dvh!important;overflow:auto!important}
#workspace .orbSettings .lookup:empty{display:none!important}
`)
 if($('#grid')&&$('#dvHero')){style(d.head,`@layer kj-orbit{
html body .dv #workspace.orbWorkspace #tabs#tabs .orbGem,.dv #viewer #tabs .orbGem{position:relative;outline:none!important;margin:5px!important}
.orbGem:after{content:'';position:absolute;inset:-4px;pointer-events:none;border-radius:50%;background:conic-gradient(#1372ea var(--progress,0deg),#d8e5f3 0);mask:radial-gradient(farthest-side,transparent calc(100% - 2.5px),black calc(100% - 2px))}
.orbGem.unknown:after{background:none;border:1px dashed #9bb2c9}
html body .dv #workspace #tabs#tabs button{min-width:0!important}
html body .dv #workspace #tabs#tabs small{display:none!important}
html body .dv #workspace.orbWorkspace .orbPeek{flex-basis:100%}
html body .dv #workspace .orbBar>.orbSwitch{min-width:0}
html body .dv #workspace .orbBar>.orbSwitch button{white-space:nowrap}
html body .dv #workspace .orbSide .orbSwitch{z-index:3}
@media(min-width:620px) and (max-width:959px) and (min-height:470px){
html body .dv #workspace.orbWorkspace #tabs#tabs button{min-height:40px!important;padding:1px!important;flex-wrap:nowrap!important;font-size:11px!important}
html body .dv #workspace.orbWorkspace #tabs#tabs .orbGem{width:19px;height:19px}
}
@media(min-width:550px) and (max-height:465px){
html body .dv #workspace.orbWorkspace:not(.empty)>.board:has(#tabs){display:grid!important;grid-template-columns:clamp(180px,28%,236px) minmax(0,1fr) clamp(145px,23%,220px)!important;grid-template-rows:auto minmax(0,1fr)!important;min-height:146px!important;height:100%!important;gap:4px!important;overflow:hidden!important}
html body .dv #workspace.orbWeb.orbWorkspace:not(.empty)>.board:has(#tabs){height:var(--compact-height,200px)!important}
html body .dv #workspace.orbWorkspace .board #tabs#tabs{grid-area:1/1/3/2!important;grid-template:repeat(3,minmax(0,1fr))/repeat(3,minmax(0,1fr))!important;gap:2px!important;padding:3px!important;min-height:0!important}
html body .dv #workspace.orbWorkspace .board #tabs#tabs>button{display:flex!important;flex-direction:column!important;flex-wrap:nowrap!important;justify-content:center!important;gap:1px!important;padding:0!important;font-size:10px!important;min-height:0!important;height:auto!important}
html body .dv #workspace.orbWorkspace #tabs#tabs .orbGem{width:17px!important;height:17px!important}
html body .dv #workspace.orbWorkspace .board>.line{grid-area:1/3!important;justify-content:center!important;margin:0!important;justify-self:stretch!important;flex-wrap:nowrap!important}
html body .dv #workspace.orbWorkspace .board .boardTools{width:100%!important;justify-content:center!important;gap:3px!important}
html body .dv #workspace.orbWorkspace .board .boardTools button{padding:3px 6px!important;min-height:31px!important;font-size:11px!important;height:32px!important}
html body .dv #workspace.orbWorkspace .board .stage,html body .dv #workspace.orbWorkspace .board .orbPort{grid-area:1/2/3/3!important;margin:0!important;min-height:0!important}
html body .dv #workspace.orbWorkspace .board .stage .line{padding:0 2px!important;font-size:10px!important;gap:1px!important;min-height:22px!important}
html body .dv #workspace .orbCaption{font-size:10px}
html body .dv #workspace.orbWorkspace .board .stage #summary{display:none!important}
html body .dv #workspace.orbWorkspace .board .orbBar{grid-area:2/3!important;display:flex!important;flex-flow:column nowrap!important;justify-content:center!important;align-items:stretch!important;gap:4px!important;min-height:0!important;padding:4px!important;overflow:auto}
html body .dv #workspace.orbWorkspace .orbBar button{font-size:11px!important;padding:3px!important;min-height:32px!important}
html body .dv #workspace.orbWorkspace .orbBar>.orbSwitch{display:flex!important;gap:1px!important}
html body .dv #workspace.orbWorkspace .orbBar .orbPeek{flex:0 0 auto!important;justify-content:space-around}
html body .dv #workspace.orbWorkspace .orbBar .orbPeek :is(button,span){display:none!important}
html body .dv #workspace.orbWorkspace .orbSide{display:none!important}
html body .dv #workspace.orbWorkspace .orbPort>div:first-child{font-size:10px}
}
}
@layer kj-orbit{
@media(min-width:550px) and (max-height:465px){
html body #kjTop #dvHero #compare{width:106px!important;min-width:0!important;flex:0 0 106px!important;position:static!important;inset:auto!important;transform:none!important;display:flex!important;margin-left:auto!important}
html body #kjTop #dvHero #compare[hidden]{display:none!important}
html body #kjTop #dvHero #compare button{font-size:11px!important;height:28px!important;min-width:0!important;padding:2px 4px!important;flex:1!important}
html body .dv #workspace.orbWorkspace .board .boardTools #expand{width:36px!important;min-width:32px!important;flex:0 0 36px!important}
html body .dv #workspace.orbWorkspace .board .boardTools button:first-child{white-space:nowrap!important;flex:1!important;min-width:0!important}
html body .dv #workspace.orbWorkspace #tabs#tabs button{line-height:1.15!important}
}
@media(max-width:619px) and (orientation:portrait){
html body .dv #workspace.orbWorkspace .stage .orbCaption{display:block!important;font-size:10px}
html body .dv #workspace.orbWorkspace .stage .line{gap:2px!important;font-size:10px!important;flex-wrap:wrap}
}
html body .dv #workspace .orbSwitch button,body .orbDialog .orbSwitch button{transition:none!important;animation:none!important}
}
@layer kj-orbit{
html body .dv #workspace.orbWorkspace #tabs#tabs i.orbGem{border-radius:50%!important;overflow:visible!important}
@media(max-width:959px) and (min-height:466px), (max-width:549px){
html body .dv #workspace.orbWeb.orbWorkspace:not(.empty)>.board:has(#tabs){height:max(416px,var(--orb-height,calc(100dvh - 265px)))!important}
}
@media(min-width:550px) and (max-height:465px){
html body .dv #workspace.orbWeb.orbWorkspace:not(.empty)>.board:has(#tabs){min-height:128px!important}
html body .dv #workspace.orbWeb.orbWorkspace .board .orbBar{padding:2px!important;gap:1px!important}
html body .dv #workspace.orbWeb.orbWorkspace .board .orbBar>.orbSwitch{padding:1px!important}
html body .dv #workspace.orbWeb.orbWorkspace .board .orbBar .orbPeek{font-size:10px!important;line-height:13px!important}
html body .dv #workspace.orbWeb.orbWorkspace .board .orbBar button{min-height:30px!important;height:30px!important}
html body .dv #workspace.orbWeb.orbWorkspace #tabs#tabs button .orbGem{width:15px!important;height:15px!important}
html body .dv #workspace.orbWeb.orbWorkspace .board .stage>.line{padding:0!important;min-height:0!important}
}
}
`);boardUI()}
 style(d.head,`@layer kj-simulator {
 html body .dv #viewer[open] .board{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto minmax(0,1fr) auto!important;height:96dvh!important;gap:4px;background:white}
 html body .dv #viewer[open] .board>.line{grid-area:1/1!important;padding:4px!important;justify-content:flex-end}
 html body .dv #viewer[open] .board #tabs{grid-area:2/1!important;margin:0!important}
 html body .dv #viewer[open] .board #tabs button{display:flex;align-items:center;justify-content:center;gap:3px;font-size:12px;min-height:36px;padding:2px;border-radius:10px!important}
 html body .dv #viewer[open] .board #tabs small,html body .dv #viewer[open] .orbShortcut{display:none!important}
 @media(max-height:480px) and (min-width:560px){
  html body .dv #viewer[open] .board{height:100dvh!important;grid-template-columns:128px minmax(0,1fr)!important;grid-template-rows:40px minmax(0,1fr)!important}
  html body .dv #viewer[open] .board #tabs{grid-area:2/1!important;grid-template-columns:1fr 1fr!important;grid-template-rows:repeat(5,minmax(0,1fr))!important;min-height:0!important}
  html body .dv #viewer[open] .board #tabs button{flex-direction:column!important;min-height:0!important;height:auto!important;font-size:10px!important}
  html body .dv #viewer[open] .board.board .stage,html body .dv #viewer[open] .board.board .orbPort{grid-area:1/2/3/3!important}
  html body .dv #viewer[open] .orbBar{display:none!important}
 }
 html body .dv #viewer[open] .board .stage,html body .dv #viewer[open] .board .orbPort{grid-area:3/1!important;min-height:0!important;border-radius:16px!important}
 html body .dv #viewer[open] .orbBar{grid-area:4/1!important}
 html body .dv #viewer[open] #numbers{appearance:none;width:42px;height:24px;position:relative;border:none;border-radius:14px!important;background-color:#586c83}
 html body .dv #viewer[open] #numbers::after{content:"";position:absolute;inset:3px auto auto 3px;background:white;width:18px;height:18px;border-radius:50%!important}
 html body .dv #viewer[open] #numbers:checked::after{transform:translateX(18px)}
 @media(max-width:768px){html body .dv #viewer[open] .board{height:100dvh!important}html body .dv #viewer[open] .board #tabs button{flex-direction:column;font-size:11px}}
 html body .dv #workspace .orbGem::after,html body .dv #viewer .orbGem::after,html body .dv #workspace .stage #numbers::after{border-radius:50%!important}
 html body .dv #workspace .stage #numbers:checked{background-color:#075dcc!important}
 html body .dv #workspace.empty :is(.board,.boardDock,.panels){opacity:1!important;filter:none!important}
 @media(max-width:374px){
  html body .dv #workspace.orbWorkspace .board .stage>.line{display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;grid-template-rows:auto auto!important;gap:0!important;min-height:36px!important;height:auto!important;line-height:16px!important;padding:2px 6px!important}
  html body .dv #workspace.orbWorkspace .stage>.line label{grid-area:1/2/3/3!important;white-space:nowrap}
  html body .dv #workspace.orbWorkspace .stage>.line #summary{grid-area:2/1!important;text-align:left}
 }
 html body .dv #workspace.empty .stage .prompt b{color:white!important}
 html body .dv #workspace.empty .stage .prompt{opacity:1!important;color:#e2edfc!important}
 html body .dv #workspace.empty #tabs>span{display:grid!important;place-items:center;background:transparent!important;color:#59708e!important;border:0!important}
 html body .dv #workspace.empty .boardTools{display:none!important}
 html body .dv #workspace.empty :is(.orbShortcut,#expand,.boardTools,.orbBar){visibility:hidden!important}
 html body .dv #workspace #tabs#tabs button[aria-pressed=true]{background:transparent!important;border:none!important;box-shadow:none!important;color:#095bd3!important;font-weight:850!important;text-decoration:underline;text-underline-offset:4px}
 html body .dv #workspace #tabs#tabs button .orbGem{background-color:transparent!important;border:0!important;box-shadow:none!important}
 html body #kjTop #dvHero #compare{background:none!important;box-shadow:none!important;border:0!important;gap:6px!important;padding:0!important}
 html body #kjTop #dvHero #compare button{background:transparent!important;border:none!important;box-shadow:none!important;border-radius:99px!important;color:white!important;font-weight:700!important;padding:0 10px;height:32px}
 html body #kjTop #dvHero #compare button[aria-pressed=true]{background:white!important;color:#105fc3!important;text-shadow:none!important}
 html body #kjTop #dvHero #compare[hidden],html body #kjTop #dvHero #dvSync[hidden]{display:none!important}
 html body #kjTop #dvHero[data-flow] #dvSync{border:none!important;background:none!important;box-shadow:none!important;color:#174987!important;opacity:1!important;text-shadow:0 0 5px white,0 0 3px white!important}
 html body #kjTop #dvHero[data-flow]:has(.kjFlow[style*="100%"]) #dvSync{color:white!important;text-shadow:0 1px 3px #12396f!important}
 html body #dvHero[data-flow]{background:transparent!important;box-shadow:none!important}
 html body [data-flow] .kjFlow{background:transparent!important}
 html body [data-flow] .kjFlow>i{mask-image:linear-gradient(to right,black max(0px,100% - clamp(36px,7vw,96px)),transparent)}
 html body .kjTopLayout :is(.arcana-character-entry,.kj-welcome)[data-flow] .kjFlow>i{background:linear-gradient(110deg,#117ad969,#22c8ff70)!important}
 html body .kjTopLayout .arcana-character-entry[data-flow] #arcanaRefresh{display:none!important}
 html body .kjTopLayout .arcana-character-entry[data-flow] .kjFlow>b{right:8px!important}
 html body .kjTopLayout .arcana-character-entry[data-flow] #arcanaCharacterSummary[data-sync]{background:transparent!important}
 html body [data-flow] .kjFlow>i:after{content:none!important}
 html body [data-flow] :is(#dvIdentity,#arcanaCharacterSummary,.kjWho,.kjFlow>b){text-shadow:0 1px 3px #12396f,0 0 4px #12396f!important}
 }`)
 refresh()
 w.requestAnimationFrame(()=>root.classList.add('kjReady'))
 w.requestAnimationFrame(step)
 function boardUI(){
  const shelf=$('#tabs'),grid=$('#grid'),stage=grid.closest('.stage'),panel=stage.closest('.board'),ws=$('#workspace'),hero=$('#dvHero')
  if(d.body.hasAttribute('data-board-web')){
   // Keep the indicator outside the button list. Rendering a board replaces all five common tabs.
   let hover=null,frame=0,box=null,goal=null,lit=null,press=0,measure=true
   let cells=[],left=0,top=0
   const buttonAt=e=>e.target.closest('button')
   shelf.addEventListener('pointerover',e=>{
    if(e.pointerType!=='mouse')return
    const b=buttonAt(e)
    if(b && b!==hover){hover=b;measure=true}
   })
   function restore(){hover=null;measure=true}
   shelf.addEventListener('pointerleave',restore)
   shelf.addEventListener('keydown',restore)
   shelf.addEventListener('click',()=>{restore();press=w.performance.now()},{capture:true})
   new w.ResizeObserver(()=>measure=true).observe(shelf)
   // Keep the spring on the pseudo-element. Inherited variables on the
   // shelf can otherwise invalidate the board on every animation frame.
   let slider, direct=!legacySurface && w.KeyframeEffect && 'pseudoElement' in w.KeyframeEffect.prototype
   function slide(transform){
    if(direct){
     try {
      const frames=[{transform},{transform}]
      if(!slider||slider.playState==='idle'){
       slider=shelf.animate(frames,{pseudoElement:'::before',duration:1,fill:'both'})
       slider.pause()
      }else slider.effect.setKeyframes(frames)
      return
     }catch{
      slider?.cancel()
      direct=false
     }
    }
    shelf.style.setProperty('--tab-motion',transform)
   }
   moveBoardTab=(t,layout)=>{
    if(measure||layout){
     measure=false
     const b=hover?.isConnected?hover:$(selectedBoard)
     if(!b||!b.offsetWidth){
      shelf.removeAttribute('data-slider');box=goal=lit=null;return
     }
     const r=b.getBoundingClientRect(),s=shelf.getBoundingClientRect()
     left=s.left+shelf.clientLeft
     top=s.top+shelf.clientTop
     cells=[...shelf.querySelectorAll(':scope>button,:scope>span')].map(el=>({el,x:el.offsetLeft,y:el.offsetTop}))
     goal={x:r.left-left,y:r.top-top,w:r.width,h:r.height}
     if(!box||Math.abs(box.w-goal.w)>1||Math.abs(box.h-goal.h)>1||reduce.matches){
      box={...goal,vx:0,vy:0}
      shelf.style.setProperty('--tab-w',goal.w+'px')
      shelf.style.setProperty('--tab-h',goal.h+'px')
     }
     shelf.setAttribute('data-slider','')
     frame=t-16
    }
    if(!goal||!frame)return
    // A damped spring keeps its velocity when the pointer reverses direction.
    let dt=Math.min(48,t-frame)/1000
    while(dt>0){
     const h=Math.min(.006,dt)
     for(const axis of ['x','y']){
      const v='v'+axis
      box[v]+=((goal[axis]-box[axis])*650-box[v]*36)*h
      box[axis]+=box[v]*h
     }
     dt-=h
    }
    const settled=reduce.matches||Math.hypot(goal.x-box.x,goal.y-box.y,box.vx/20,box.vy/20)<.18
    if(settled)Object.assign(box,goal,{vx:0,vy:0})
    const pulse=!reduce.matches&&press&&t>=press&&t-press<220?Math.sin(Math.PI*(t-press)/220):0
    const stretch=Math.min(.12,Math.hypot(box.vx,box.vy)/24000)
    const motion=`translate3d(${box.x}px,${box.y}px,0) scale(${1+stretch-pulse*.045},${1-stretch*.45-pulse*.07})`
    if(legacySurface)slide(motion)
    else{
     shelf.style.setProperty('--kj-slide',motion)
     w.dispatchEvent(new w.Event('kj-slide'))
    }
    if(legacySurface){
     shelf.style.setProperty('--ox',-(left+box.x)+'px')
     shelf.style.setProperty('--oy',-(top+box.y)+'px')
    }
    const next=cells.find(c=>Math.abs(c.x-box.x)<box.w/2 && Math.abs(c.y-box.y)<box.h/2)?.el
    if(next!==lit){lit?.removeAttribute('data-lit');next?.setAttribute('data-lit','');lit=next}
    frame=settled&&!pulse&&(!press||t-press>=220||reduce.matches)?0:t
   }
  }
  const titles=legacySurface?['아리엘','아스펠','마르쿠탄','유스티엘']:[]
  const [blue,gold,red]=["data:image/webp;base64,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", "data:image/webp;base64,UklGRqokAABXRUJQVlA4WAoAAAAgAAAArwEAFAEASUNDUMgBAAAAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADZWUDggvCIAABCMAJ0BKrABFQE+bTaXSKQjIiEkNjmQgA2JTd+JYt3lzSZ/7RH2AO18f+L/8n98K0v4v8Oc++Vztw/cfcv84P+T/ufZX/Xf8N/0/cK/WH/h/3T1wP8l7OP3D/ID4Efyn+6f97+8e71/pv+d/qvdZ/VP8l/of2A+QP+X/2n7//ms9UT9ufYX/n/+N9NH9jvhV/rH+z/Zb4Df53/eP/d7AHrm9K/1H/lH4+eDv+C/I3zv8bftn3M9iH/A8PfTPmX/Nft/+k/wP7hf3L5p/1X+z8P/kRqEflP81/vniw7hoAX45/Vv9V/hPyZ+E35D/mehP2J9gH9Xf+H66f7bw2PQfYF/kv9z/8/999iT/2/0voD+pf/h/rvgV/nH9w6zf7t+zD+1Q8tVxPyR8HJSWJrDifkE9KGuT7ArxToons5zg1N+cNXE/JHwcTsBp04Qgg4V/DNlI0XI9Lm+908WUOED1W4TEG5yo5KSxNYcT8kQI9ILsAxmom79VUOAHGwYiXwpQF0x9x0LP6vCkDSYC/oQlfNCHRPjGslWMmGJ/TGjKdkYXALW77E4EKOT3D7vA9z6FvyxijHkXwWcvG5bQxGFz3yHrKvdoI5OzcfMvZl4QxJWfgZ/T+MchAfWXPkuf6VilIGbO4WXUlAObIQM/v6q8RrkP+0Oz9njQ1G27L6CxXUBsLn6oqAoPbS9NG07VdeD5r7ENWTyZLw/6c2waz6RTxbfsvngneNOaJMmUqZ3j2DJtN3Z26L9VQH3TPQJKhAzGDae6KdVBXempRNPMf0OSzhe0rnopXOJz0wlJQHJrWYbx95Qe7tbKcWI2ELliMNCtZlaxUP/5P7idtlrGZv5TvSQjZkwneGO9VVbKaJFlEyQFB6gIRFdVY/JHwhKxI+DkpL7LjhscNXFWVsqOSksTUSMEw1D/eKw3hmDJMzf1V6h/vEFOn5I+DkpLE12BRyUliZQhjQvJA/msG0vAlpTsr0jVoCGc/W4s5GbJHwclJYmsOJ+Qesp+mTLUxC/CIMWMHLkumDWrkcPFnO8z2Mt9Z2MHQLCqPDVxPyR8HJSWIG1OK4tvilwn4ovsFk+BECLLcAI8jawtsrqojPgxo6h38JuxBgcJWaOKcyfQw+HiUBzncwusR0Ua/D5d9jUog086kMJsZOwhmomcnlLdgNRm7GQN1+3k4DItUniJuLoS9z1lBKe+BNSiitx3VyNslIaFl2rtdUcZphygK6ihPOgtLzp7QNp3f9/YaSRsDqWRhfLqe8irC1UD7NfN1SdAsolKgOY4agr9muxNFckdCh2O2pW31cPbQE3bG8GOi1mPS9mph3z3phxnGiXOYyraDe5eKFaK/0h4LXFjJQZRUW7UhZVGmQCKOf9toITXrXami2BH66NSFcrEAkuGXXysNP1+h2IQrmYYJk2GU+l10Fd9urLAjqexzMPTzh+zGSiYcT8kvSuJ+SPXIu2eLNUg9ye8Vk9aFryes39Vcp1LgUKmHE/Jh4OS1Zg0AAA/v34RVC0dmtEH8z7szrIGPSPGqCwP0dGLPv+38r78PcRYMVYFTPtNM/cELMBbj/OI+tjSrRuXeYq8NBjQKQQIGFXgPU/4PGdhAMBlEVBIVHwKaFO4HjQDCKy7AkKi7uY8LgGxZomwK+yhi8ze6dlI+pntGx39cg7bypgUofxYO7dcQH0hF3a5ExeLLvU0LILhyABUw0RELP2ZFWgsxlrKFDIzEFrJrhth9t8fZGz1lJKJZv8EeNpIlVqb841EatHas+n0fE8eYZTK/xucqFxzlfalfPqU4BxC+OCPiBTMxv7qSyV13wSIivpungiVaM3/sR73OEPOWr7tUXDzQEGiIZBGCFknfBPwsuQZWAN/FwF2R+pXMuIr9S/qq+b8kzGqIE5Qxc+MvlnxeDZMCAwNhq4XtAWt/riB5V7fj3ha4fj5LEF4erqVi/irnQrMVShiQ7b2HOGH+Bh51BUdNlMM+FP/8q0GOKdlfI7KElS7qEOO+XxC40DnwuWFZbMzSx9sYchBmHjgEvwIFgCIXsKPPiro/c3Cz04m2hJM5sQevVUkbhYt2K0Y5tnb/wXB9DatSBR2HW1SUbwH+v+ZjoflkkYokmTNpocNztLSj9A8wl3k1vfGjAjkguHces62VetIQkprv4RKskh9ip2PIjbvRcUetTA/GE2/iGZofG0MEVFEax1fkiFUadaYqLVnj/efr/peWryMDP2ZDoGdZcKzpjDqJXEwXJOMg6KqgI9+3fugd9cvmCSGkQYbnM0g99DvpTtKS0U/r24oJPSq+6VBMmH0zLJLg6sEZoZ9fcajwioTAdoUu9OxLi4rlGHV9SbBiAMxLQursqZExujiP6EvRJc4H2QLGRa4tJn4slba4uuDDDBztgHrxKDALMfpZgJGOQpe5xtPlypRdauJa9xkAQ91sV+waiwVTtZ8yMzc/fgvJdJl+VuwaVXiBScy7CMe/w4+cPdFGgnKEVf52pW8D/AAxYPTuZZhW25nZ6IeqE3eSQrf+lnfxpwdmVom+pt2Fl6HLljVWpFdWbxpunWRFyW0Os9LSn+Dczt4/8dyPtnUqAZt5vzqzQFmMoej2Ycl2qfwMsxUMSaQT8Trw1LkxzY0JwXNe4Hux+ww1jOPpAXOAp39kowNd9YjozRurnD4ntAMtH6Y48L0UgIEnydmRREUNjfxVjqBOXkTQkGVr720jVgPoWm6CfEq5xPkNT4SBXTkUusFRbPQBpzJ0etNX0v5sjVNEJhAiqu3MbZhGGFPIjBlwC+mtFK3bcI4TatBeScK3uSKBmMPBVjmuSkGL8mOCRlYlgP12fKhyuuvFSMVl//m4/CQK6cinP3JD0jHjhWqIJlFP+iczOOqNLseOKY/diOcF4UkQdIT0lsjsY3wdMQGOn/kZfRZ2rP253RvsS+RfMrYglExD29XgbwjHVXZWgaAQSIUgOhiJfmgGFf+HkKywDECOlbnNjONiJYD+UpnpHDn0fOK+F8cIHg3PjW7GsW0dCpjeZZPoSSAaqkx8/uGfSj8q/Po3w3C8aejsGR9ZbTGs81MsQgEsLJxhvhk9H2g8GQenbF5ixK87CseV6j30ZxHHNy4F8ziH41QA33Uq/74+pC70hfeAbxZzZ3B0Lx3opQK9bKCQ6DXaZhmaQDGCCnYA0zIZtn4wp4RllZPwY0i8/HH+R/ym7spZ9piL3zKHXhgpYq2Vs9ZxxeSpA92JyMzDjqQK3d96ME1CZxW0CxBS9My4yUQF8RbPtSPvXn7eY3OQOX/K796ugtuPz8vLPLhl8Sz3gsEjLWavPkExrcPd1B8MT1ziZDmvzxRC2kc5bO3poU5h3XEOS96bNoomd5nK8V6uOF2AuaBbU2I7EXQx+HebwYWhy5Fi/x6gxLlQEJL4KRGJsub+HNgHqmtBTv/Y95SXMiEeJYefV/QzdV7BdJN1RKSzZnIwVl1vDElbQiBlhdfQVw4QzsdSl2N6jtpWVfDMyLY+whT1OUaNPJhJy/uVEoRQXJq1GT6YCb0Dt7OR3l922rmJ7+XzZ4vNn2uvR3ByeSVcsusuZ7bc8zaffyDCd7DL+6qwnm8LHo5N3zbWV7aFLg3mb+DX53d6ARsgmTZw3vv4LozAi0TOOK6mf6wzo2JI+Su4obnAck+vTdSx+P5drjMlXA1JieEqC6HxXAuV1qhrmSj+vQRuMJ6xmOae/aAqTYRQq5vvACetvscAjI6NS+84jhd2u8HEmnUVIgQohFyZ4jTuX9J/45pM0lfFiyC7YKG0w0F4QFuhIr0gOwk7WvXUR4JW39Yk0sdfLYlwaInihZbdmDEm4nk7LmEwZgmO+WO5HsotzDbQwFwTmfdEkDq7naWVDTIBguEuSqmNn0lCF4FQbtAbq+OaHBZL+hgns5jqZKRz7A2SOLAoKEDe5m2kT22TXc9v36YEDsBo8grAMN3Mv8/0R757gp2yKVnjWyaKvu3ixbeYWCYmJcp9usHAcH43dLB3S0fCkXpCTtUroZLMvbxLtnmHzrarojF/wMqD5d7qduPqrUjuo0P4AfEn+LvRq+uXEKQYV2fqUDsIuWA75YONjIwc8lgP1u+74wQqouxkuO1+b987+dK5KGnQiVgPufrQyh/D1krIFtMGiEk9alpZxX5wRGZWdJJVHD0wA/cB/ZP2Y+sGNpTnGadIIAXcV7ViJPa2zGoW6ro2+H/B7ysn8j4v589Z4u6wbl2f45f4lPRIhxKP2j4fNT1UqxEebhY1agkk/AcW5U8USXVgfgKxw7oVGlvR8rddDznycjF+EkSwYT5Ktah2lCY6hLULc7hjgUxIKL51H24Q69inA04kmScp0FJ3UAUsSafM4IG3DfjpSIRNPOFIagiSjOnRLn/RJOP7KXqHExg+M7H84E5xzLwqFbtXlt9wZpCmSIrfY1rTCnlKaCbAwN6szJAAKZQg5ulYPWbuRokJAcIYQPqvf1sKnruNyaSHQiLfxgKkeVpMsQ3ftmgmhcCFp0qJ1SF+k8GaX6vay2sZX1qrHx6l55JTOkxn32Kyv+Eohhblw0MfcgGM6mW2+mywXvHv4q7H4AqO6lWpwFtZxIT1AasBcyhARU2dInjV2IJJ5cTx0f+CWAmG90UwKz4Q8nVcI/jX+AaOc57on3oksdJU2+WMaQwH57VtuyIVJt/kY8BFFguc3XywNrRM+dsPNOw97rku23ty5kGJnRhYs1uXybs9WXJ0Q7X8tJIWRIPiNuCHnORUAixEaS0s01bQtLxjhT+8MOu8wBjnc68ajFrJnmKIwMIWCbQZ/kPuKRAy219hxQJ3PARHfzWtylMraXabiex6O2vE53Rx3EuQD94TKfGyWnRpKGkrnQkkI5SE7mQu0IUe/pD9pg+vv9zk53g7etk96kqNs8gGqU41z/ON+GNqofFTfdVl5MXzP6uXlHijSufrXIayRg8rr3ysxbx4g8u3n46zcgLuF71v3E+TkuBfZPj39sEXKr3U2F3wa11LD7GNshcF5JBCi5780PW7LqfyomTcXO1Pyior379l7zqTzcZVAGyLEXgvnWNvqDq9eFPlEkoCxLC8YYnTnFfCyoVkBKUl0Uen2nno3/3ndZ6ry9bY4X89E/16J7uDXNQkcUgyAX1Z6Wf5UXb6JkpfIcvz+yKQItW18Zp0TVHIIPUA5zaYNEnf8ocBy3+rKr1KrziaQkVqnUg5noC17Sz/uzG0XNq7GDCtIlCJ8gMoZR1FQNKq53RqWjQiwZlvSCgc4vzTeJxCC0ZVSw0lRU95p+kZIZIABkfPv+kuJVVdsvRhOqhiNXXzPAJQ+0g/EpwSSJgLeMis28N/WUDLYXzrP4czFgqdfIbRWwKctJRx9XqgS15pVgFFKrdmfwHnd5mWTRWZcAYK35DyaDBgYLMCx9ZfLr9jBSp7uVIOMfw1W5Keo0DaCtXIWNT7ByCMHaVZxUoA4wL2YkN4L8scQI+1CvzeESX0ikhwT/HOmch7080l8QmWUBCghXYWqtAwDfa7BR91JPjxeGIrbo+qir9k3LC5YbtG6N9mqGNja/gOMifvZUEWlxlDq7XVVqXnvp6DFwS6k8ZFhkwZbkX0MJvz3V5UhOcNGrcqSmr0P/l0FagJwaQcl+WxNoj7ng0pVgS0luzmWAV4nssMQv8jzzdgV0SAckQsskFOjaYvjBHAExs6QpBCO4rG1U0YC7xUxcUxIK1ZssbNBfTaWMhfHfTcYBL7oJAeR8Cud4yW+LdIK6pYxC60r0rQOu0NbHphXiQxordIzvznN7ZESiXHOhTxaQKKsObcMsLwSrobyfknkFjdKWKpoG7hmKIXWdza+X2ubjBvqwDGj7jropBtYxAitbWHF4zzDNzCJMzFkWFl0EHr1vPo/vG+N3I0ORpXNMxJcr/ex0QIStgut1AtRf8JMi0+tyxSf9w80FvW4w87R85xmRLHmjJmumai4gaomPLH/X3KS2XMvabb1HPeRSco6XG7vk320AGKpqDT4XkSuuZUBlTjyDyhGVzamBSZgD/diXOprLtKhJk85jWq+tnTTpArT6Nbvz6vH67YUECrbb9/E5p03n0HTMBvxPUJGS+3L1bLzObAiURr7yRDd1qg2YTteYchcSURU7B25tJYA1LOvqmILFhZLZ9qw97iPNSjNAhJeZX5NOAS9of+4KPU0I9VrUjz7cl1YfjMtuuWieCeIk1k1vuMKQlhPZ08+GXj/C1wTM6Sv2Uyt0g8mxlvkZ+lPl30BOODljlpOwsuWdj7X9vzfpJc/CSCeEKuTOxeKvqgZAZrvedXYPJbBtR/1s+FiMq2T4yYoaiLimZWp1Qp1BhkrQpj6Mv5W7kABVgU5q4YvHrvOBvRaV8FiU2mlOqgbS1inhSIZ5vV4uSjU5kfp5VD0J4gSRE8iBKvV78LVXt31Y80DK6liuIAe6p13hSB7lzftTMwUEbx9GttU4N0y1leYV71lBia04g6Znkzxo/FIMV2tR/8XipaHtAcaqw/fBnmzp3CKlTQj4JJpZ3FpxJCsvagkGcBg7OyXKg6hwc29B7cmBghBwolzBAcvjDCOewe7AIRjYAGnQA0xpR3/8g+i2HTSc4yGQVOtSR6AAJp6AAhxEhsHVc7HLeAAKZqQLVH4aFdfMa347/TEuLiy7H269qFXjRq9EFEPFgbNsEbocfrfCW2lPG7hAdKqf7eAyXDPkA2iOpwIrU+SrQvEbZPv/trrmJNIhPuQhvoxswLXSVNZKR+lkvR5Dq0S8K1r4Yo4qrzL42fsZ8lbJeCaldH8eKZJ4jlGsft7yZwFYzOxWBjkcXEpJ+xWbNGKMPeH2AxlMG3L7drPbqvj3hyKWH2X8QKQED5VY/JJ1TA1fXWDayC1M2SreAmQgetU+yxBitIv0D9HreUbxllSwb1sZELZnNZgdXlLgFgoSVCA52Q4gbCD62my4oXpmHjMcY5mEAAtP6bJkpHmT/7K98Nf8Sk94o7cmu76V7K/AzysdrDm9HDm1Fz/2T3qkscxK5w7nXL1oKLLOWOlWZOnNcHrjkgTAFAhX3YixD8mAdYvd0r2vu4AtM3VXWCFUkhdwwta01luuGaYPEMKM5S3iBd0tjo3K5FnUPT8968CIddMHcdE1496AIzW2ZN3ss4Jsy+xJkYeXBFdB4Fgh4hDXBGvr/7Bm6tO6eF4QxgqdU8EkXa3G8nSGiYNgocEwMkV2YS+4FxwiS4VaO3h6Exs0uOUsoqS/+pEMkc+hACGhdHUIVbPg15kmlL9frKAKrLXr0J5WKA2v0mJbEN4RJejoCmhB4LN+YEQUOgs4asXbORw1Axf657bwTrk/kN6YGXYR8RB+XUDXNyTtqqWaHEgS02vPkcLjSFRYvv7JBVYcCxdlRgqZHU82S4D+QM04t6vObcVeeZFZ4YZC3n6guNOrRphRw24ZGMVHJXAlKPkouB1ek9qZUyq0uwc8d1cQ1Y0v6eCuAu4CBoMAoHm/ejDyldi2AAE8Tmdj7/+C5s17thCA4+Stl88feuKbwgYBAvnRrd7etTXlp14bWK8SQyKOtc5VW4nh8dchE4aWlUNakk+nuJjxMn4toxpsKYvJ7ZI2A7/NFsJKXCztDObr/4WVx9y94RZEFdeVMSZMbYtJhbQE0sCoep5aW39/3ICPnkjFO1ndnNGYj9m6BZhWXWpoUTjRxikoq0nljENLj2TtJMUc939EHdzgwvu2EP3xEFL6E3PoiNaY2fKxnbkf8xFA22sqNefQP7X6hYEdT17MTzJoXrVASmJPvoOlKLiIqm+SEwMHGhqzhahJRJ7nS652bP3eznSQy25ol58IuREuSRH1AcLGFgm4hUr5z3POx1FUlT6FVDPUG6OAnkGD2Rt0Qe3k5UMrqx8piYyi1RSgDyGEbkglmSd3G35R4XdRs5vN+Li82YA3FTsYYd+KaMvxZ/QMVszAh8Xex/p1/w1eMTgiDcP9XTKn+UI6Tj4FVhyKPXeszbSrrsmuT6kTK/RLhdPvsI7Q6zk17DFP8/zqBsH2WvNDV7hMiJyt6Y1TpWqUz0ur74tHcOJNfFSp+R7SeY4660HvL8WYedbcD/PHBtt2sclDgPo1gKGbutcSoNyAnXGTb4AePQUMO/kye08TdBINXd12ZOZSBMXqNZM/8+ZN9GnJM6NjX6ZWatlrvJcHU+vovaQKDQCEQsr5qd6PoS1e3D5dVn3hhWCXM9WZV20vAClcpZOeMUudNXpPI8rEe8Qarv6QloLVOaYyAHt7TGXdYkBDsn4SMFe4UhPjz7lh2oKRIKdAxOCB+sWx/wNPb4cUQ8tEN80ni5ASU33Mfoz3wTYzYPHsz0R6crAGZE6+4b/v6qJ8+fvWM0vIgIWbZy0U9VgMF2pKBsGBEo6hDpMU/2B3YyhamZYhu/bOQwZOoNgdAOY+2DFY4UeNmya+2QDzJQ5NO1az34pKZrtZQ0FWE4tVdkujkdpsbCkgtTyA+31aAYsnkWKjNAg1/3QvMP8pUfv+0X//Kv17+ibYeSh7VReGNyoXwlaiMvF3suVNVQe2QwuDRsQvBH5j28ztXnMLXF9zHbCxEKTVGArv04AKVRFrQZrfS0j+UqP40RBwjJSWtapUY48fqlAEX3YDYAOAuXUjldRA9AFsuqjNDtP9EKSdDfFdGFW7EfKY/pR55cQvXBLafVqh8ENInxY12HyeGHgGCl3ZSGSPx4moMebx1lydEO1/LSR/By33bm2K2+nWzt//83z1kKCLZT/UAa9q8zc10T+B4OUmeON2ncdPlht8/7Vd0wP2zPGV1j6TvSFsiIwImWN2cuyvfsXkX4iVfefATORskqrAnEx8Fk5Q7RRe37jrHUjHeeXmA9izb6XzLc8KxEx0xJcXNcCKFeRD944H0Qt0GbSW4TXurmi+aXlC+F5NspP7VYXH1vgFHCzHFgO3sU0dPYMnYUr1wgofZ0yBvNbD+o15Un1au/X2YFAD4RZegQ5Os6iP4rwDnscP3WP2Xcht4M0qSVVZXubhiO9HK4/q3Xbh/WnCICnzRlKZZrKaCe2V0j9NBgc9TNy5mfrYbyrmt7oSHagsFOCsRsloerdeYs2ECP43YGz/v1Rxk6t8RqzmGApqFqTm9n/BI4LFQNF8kHHSnmpDuRiT1yW/+y9tanF7cDpWpHFFSDg0nRbAQ4K3CXKf7IKGgrurtI5si+pvQYOFiejfkOOYSaBfSyaKrLIh34koyBRRdv73RcF5lopU04MUjQ8RJCnVd7SddoMdUpGRj1W5bMUqsDTOscXTteFaASV0zhQgPGosyqLy/XNsgHkY5U2amZzjrSn0Wf/oanrGuXcaW8F8eRF6Kee6kf7Jpkor0i7fpk1O5d5WBD1Lz9p0qLsjn6Q47y0R4tNg9XwqD7iXd9x7SYt8OYla2+1c4Ujt3DfDbQRRHTPOaZfmqH4KbRFyFfMwv1JttZ9df1lzsmSqrwJtC1FBlK2pT7OJ99BJR/O9oT/YNOIKerEH8Q9qmr5nAdu3UYXq/r3YBNlpEjlTSGhsgdVDXgTo94e3LurCVqhYobsu4CzezUgD19btvGxp4CAXxrpIXtRaIaWjKmOKuu225kWrWEY9v8RKTM6JOZOIx+hJGTnAKAb65wZLarTw/jwEjBksA4U7e/aS1UAka4EZjuk2S9NCLKmpTVp22Afwb/vQPelyh479K1suRRkCn2U+UOqZiLaCkLw3eqxD3PoCmHPi23ZgLJZ3I2lhyZpMn+qbTzOcK4f5An1ikhGo3518nDO3V4WtbrxdkV5D2vidIyO+W3JVTQ/w0S8ZXtDOfsTHgSrtaJkVKCzOqtw3UHIu6rIPa1z62poG8SoJd28uAaQKHP/lr/G8u96Otwfx39oCZBjyy53OmEw8/I42kwShLjRRsjkeLx1O9axbfn4/0UA5fkMblQrifO20//k2KKgZUgdo/1M/laMa7/QWDsMYxODjU+Z60lDyliKFjV0TRb482ipqTmyGpt1lWeZCGsX7UVe9pfGB2aKUq6wZF5yaX0AHn9MUkLVAWLB0XmtIMQTZb0WNQYJi+c3SMkPA8rGeGHpW9yNEWxCof6lB2dzR8OAOBfLyymU5PmmjRqIxoSMLfTFz7XiOWhhr3FsmRxJ7LzFgzmyBdQ6UqOmFoa2w6ReW4PaAo4oiyvCukX7iMY3OKQXDiuH0XMhkHeKBl0gWkPxyRcGIOAbbOSGcJYAvFGf7wx97bWnzQu8R6IeW6dcrALACezN7RkUVfdv0LEK2jk3ajNkTk8uijHk1jXumOsBW8IcTWzslQEBhFl/H4HH7iIoQ/aFciavikUQM84EJgCQpWAJYQswJ6pC0n0Xxb/pPV4Cif5f6wehSFBWOi4T+/5Ql7CzDGqKZde01nMcWDUYhe/L7H0fObSbCqkvgn5MItNShV9VoIazHFIJcKGzqXeUXJAhnxq4OSObAZgknekdCkVMOowix38nakoMxaFmiS+8T+wufg/5fPQGDJq9gdLNtJ8RYiT/oohnETWOqyWcxV0gHU+tqqHkKb3MYX3Q6ZJvNSVy/IiBJqh3CRmKZZ+DwoWIMeasjLmtRF6ENJfyKwPBiMbR7sYRiakZRPXJSDCttrys2GZ76ABIjMFiU0ySpMH5LfmE9Nnw+V13fy3mQpsV4/2sODDKGXHykogSI7sJ/WyYjcjJSBm6GhjrFieB9yCH/TJF05qsXBOEQRm9FU0vk/dPIvUHoebhOwdC5lj0B/drDtIACzKHJCPZ+vOcOOYKt0KK0GZjQmqXj/VJcQNj7wwJZ2tPmfo37xSzRi1TeaXePbZ7tSKRggaUevkFunR5DtyCuy7nz/9+6/ydJrAKWX1O9NcUhewGXRTXGsNbWJM9W7D0tLBrGLJvU7Ve8dzs/QAxIC9gSXZTCH0kRFng/+xUn86k8Izn4rbzudo3zMONa2fnF3pCZOuo4loPgXsg96Q/SLsSUpLoo9Os9QBNAVC84PBncn6GsN2UyDjfRMlL5Dl3W2YmPwKi67bVNv54fGja+jYBjaEocOilFqqr870Bm3dDIqnZufth+JJcAWBT5/MocJ/ECtXwPRDRgfKyv8JUoykJUuSuzxN9LswtpkM98UrchON7qqV9F1wI0ydACE5DGbwb3rmS385VS9F4v9Hth01oQepViqY+K1h5PdrBQBQC4eiHlSvqjzTuxLiAw7XFCbAH/l+r+IEf16ygZsk93ssYIkxxoH09ToSPAzHFbyp7CN2nOGQNjl4dVlKJpl/9qC3ldM2mTWa23NPHo3CMCiQkPvRIb9LGF009AQgx4EKd4LMZqLGTF4/CFQqH8XnjqEOAqeQYU6YHvCWx23d1VYLUsl/Lotq68N0oxcVQDk+6c02gLwdmMd/Vsz5rQmpaqEV6K4/ritMxnID91o3pnDCin4ev+t2GcDz0Gd88tKyuIhFzXFuB/0uuaXIT87/YeVqfH2ycgKIa/0X1EBHi85W6GcCLSysJSnzoGsmIdYOl7F0JNqxhe1zVLAMAzG6Zc3+ex/CiNpOYPk/qBfCuPe3HIG6adNZ1+nCzY8f/cR9OFEguHBGmySv1AEEMTt0iITV6UERhkEOcHelWY/BmvIOD6YFUF3TJnM1Ymi+azjno1TdQP2woSNNComxODZioT6lszEt/G4CNun3MIqqJNfgGsuxO3LV29fdj8hXg/lcpQBFkAAT8JO+R48AULReOSKqGDlMurlxiUwnD9USdA/UVrGtPEWS1O8zDCqoOaclYgeC/KuEFFCmvsYxJPgpO2vapzysCRLvWOvb3CjSa5+/9j7oTAc4LVDVFFibcqzbxRzgf+5Q//QmjvMLSlKREOJ5x8AFuqUz1d7XfwlcXgxf9nGT86Mb2fPOLTUZuAg0JOU2CEcur+bIfa5AAAAA==", "data:image/webp;base64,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"];const media=[[blue,295,126,18,20,64],[gold,432,277,16,28,77],[gold,432,277,16,165,77],[gold,432,277,16,28,77],[red,473,474,21,257,78]]
  const dock=make('div','orbBar'),dialog=make('dialog','orbDialog'),body=make('section','orbEffects')
  const heading=make('strong'),dismiss=button('×',()=>dialog.close());dismiss.setAttribute('aria-label','닫기')
  const head=make('div','orbRow');head.append(heading,dismiss);dialog.append(head,body);d.body.append(dialog)
  const tools=panel.querySelector('.boardTools'),mode=$('#compare'),point=$('.boardDock [aria-controls=settingsBody]')||$('.panelToggle[aria-controls=settingsBody]')
  const port=make('div','orbPort')
  let inactive=false,rows=[],extra='',seq=0,identity='',memo=new Map(),boardName=''
  const isApp=!!w.KinojoBoardData
  // This frame uses a frozen shared client. Observe only its board responses.
  const snapshots=new Map(),client=w.KinojoSupabaseClientCore
  if(isApp&&client?.invokeEdgeFunction){
   w.KinojoSupabaseClientCore=Object.freeze({...client,async invokeEdgeFunction(name,args,...options){
    const result=await client.invokeEdgeFunction(name,args,...options)
    if(name==='daevanion-lookup'&&result?.ok&&result.active?.length===5&&!args.extraBoard){
     const key=result.name+'['+result.server+']'
     snapshots.set(key,{counts:result.active.map(a=>a.length),more:result.openCounts,job:result.className})
     if(snapshots.size>12)snapshots.delete(snapshots.keys().next().value)
    }
    return result
   }})
  }
  let packedPlan,packedJob
  function ring(b,n){
   const gem=b?.querySelector('.orbGem')
   if(!gem)return
   const known=Number.isInteger(n)&&n>=0&&n<=152
   gem.style.setProperty('--progress',known?(n/152*360)+'deg':'0deg')
   gem.classList.toggle('unknown',!known)
   const name=b.childNodes[1]?.textContent||''
   b.title=name+(known?' · '+n+' / 152 ('+Math.round(n/152*100)+'%)':' · 개방 정보 없음')
   b.setAttribute('aria-label',b.title+(b.querySelector('small')?' · '+b.querySelector('small').textContent:''))
  }
  function rings(){
   const snap=snapshots.get(identity)
   let counts=snap?.counts
   if(isApp&&$('#recommend')?.getAttribute('aria-pressed')==='true'){
    let job=w.ArcanaApp?.classService?.list.find(t=>t.name===$('#classLabel').textContent)?.key
    if(job==='brawler')job='fighter'
    if(job&&w.KinojoBoardData[job]){
     if(packedJob!==job){packedPlan=JSON.parse(w.KinojoBoardData[job]);packedJob=job}
     const m=packedPlan.modes[+$('#mode').value]
     counts=m.picks[+$('#slider').value].map((j,i)=>w.atob(m.paths[i][j]).length)
    }
   }
   const more=snap?.more||JSON.parse(shelf.dataset.openCounts||'{}')
   ;[...shelf.querySelectorAll(':scope>button,:scope>span')].forEach((b,i)=>{
    const cached=memo.get(titles[i-5])
    const n=i<5?(counts?.[i]??(b.dataset.openNodes!=null?+b.dataset.openNodes:undefined)):
     cached?cached.cells.filter(c=>c.on).length:more[titles[i-5]]
    ring(b,n)
   })
  }
  ws.classList.add('orbWorkspace',isApp?'orbApp':'orbWeb')
  const origButton=button('포인트 설정 ⚙',()=>point?.click())
  origButton.className='orbShortcut'
  if(!isApp){
   origButton.onclick=()=>{if(point?.getAttribute('aria-expanded')==='false')point.click();point?.scrollIntoView({block:'center'})}
  }
  tools.prepend(origButton)
  hero.append(mode)
  panel.append(dock)
  const side=make('div','orbSide'),title=make('strong'),pc=w.matchMedia(isApp?'(min-width:960px) and (min-height:466px)':'(min-width:600px)')
  side.hidden=true
  if(!isApp){
   panel.append(side)
   const fit=()=>{
    if(!panel.isConnected||$('#viewer').open)return
    const bg=$('[data-home-bgm]'),edge=bg&&w.getComputedStyle(bg).position==='fixed'?Math.max(0,w.innerHeight-bg.getBoundingClientRect().top):0
    panel.style.setProperty('--room',Math.max(128,w.innerHeight-panel.getBoundingClientRect().top-w.scrollY-edge-9)+'px')
    panel.style.setProperty('--compact-height',Math.max(128,w.innerHeight-panel.getBoundingClientRect().top-w.scrollY-edge-4)+'px')
    panel.style.setProperty('--orb-height',Math.max(385,w.innerHeight-panel.getBoundingClientRect().top-w.scrollY-edge-8)+'px')
   }
   const ro=new w.ResizeObserver(fit);ro.observe(hero);ro.observe(d.body)
   w.addEventListener('resize',fit);w.requestAnimationFrame(fit)
   const settings=$('.dv #workspace>.settings'),sheet=make('dialog','orbSettings')
   const close=button('닫기',()=>sheet.close())
   sheet.setAttribute('aria-label','포인트 설정')
   close.className='orbClose'
   sheet.append(close);ws.append(sheet);sheet.append(settings)
   origButton.onclick=()=>{if(!ws.classList.contains('empty'))sheet.showModal()}
   sheet.onclick=e=>{if(e.target===sheet)sheet.close()}
   $('#search').addEventListener('submit',()=>sheet.close())
   pc.addEventListener('change',placeEffects)
   new w.MutationObserver(placeEffects).observe($('#viewer'),{attributes:true,attributeFilter:['open']})
  }
  const sideHead=make('div','effectHead')
  sideHead.append(title)
  function placeEffects(){
   if(isApp)return
   const pin=pc.matches&&!$('#viewer').open&&side.isConnected
   side.hidden=!pin||(!rows.length&&!ws.classList.contains('empty'))
   if(pin){
    if(dialog.open)dialog.close()
    title.textContent=ws.classList.contains('empty')?'데바니온 효과':heading.textContent
    if(origButton.parentElement!==sideHead)sideHead.append(origButton)
    if(body.parentNode!==side)side.append(sideHead,body)
   }else {
    if(body.parentNode!==dialog)dialog.append(body)
    if(!$('#viewer').open && dock.querySelector('.orbSwitch'))dock.querySelector('.orbSwitch').after(origButton)
   }
  }
  const switches=new Map()
  function switcher(key){
   if(switches.has(key)){
    const existing=switches.get(key)
    ;[...existing.children].forEach((b,i)=>{
     b.setAttribute('aria-pressed',String(!!i===inactive))
     b.classList.toggle('orbActive',!!i===inactive)
    })
    return existing
   }
   const row=make('div','orbSwitch')
   for(const [i,t] of ['활성 효과','비활성 효과'].entries()){
    const b=button(t,()=>{
     if(inactive===!!i)return
     const container=row.parentNode,restore=d.activeElement===b
     inactive=!!i;effects()
     if(restore)container.querySelector('.orbActive')?.focus({preventScroll:true})
    })
    b.setAttribute('aria-pressed',String(!!i===inactive));b.classList.toggle('orbActive',!!i===inactive);row.append(b)
   }switches.set(key,row);return row
  }
  function effects(){
   const entries=new Map()
   for(const row of rows)for(const desc of row.effects){
    const match=desc.match(/^(.+?)\s*\+([\d,.]+)(%?)$/)
    if(!match)continue
    const [,name,num,unit]=match,key=name+unit
    if(!entries.has(key))entries.set(key,{name,unit,v:[0,0],icon:row.icon,nodes:[]})
    const item=entries.get(key)
    item.v[row.on?0:1]+=Number(num.replaceAll(',',''));item.nodes.push(row.node)
   }
   const value=(r,v)=>'+'+v.toLocaleString('ko-KR',{maximumFractionDigits:4})+r.unit
   const list=Array.from(entries.values()).filter(e=>e.v[+inactive])
   const skills=list.filter(e=>e.icon),stats=list.filter(e=>!e.icon)
   const activate=e=>{
    dialog.close()
    panel.querySelectorAll('.orbLit').forEach(n=>n.classList.remove('orbLit'))
    for(const n of e.nodes)n.classList.add('orbLit')
    dock.replaceChildren(make('b','',e.name),make('span','','활성 '+value(e,e.v[0])+' · 비활성 '+value(e,e.v[1])+' · 합계 '+value(e,e.v[0]+e.v[1])),button('닫기',()=>{e.nodes.forEach(n=>n.classList.remove('orbLit'));effects()}))
   }
   const full=button('전체 보기 ⌃',()=>{if(!dialog.open)dialog.showModal()})
   const filter=switcher('dock')
   if(dock.firstChild!==filter)dock.replaceChildren(filter)
   while(filter.nextSibling)filter.nextSibling.remove()
   dock.append(full)
   const peek=make('div','orbPeek')
   peek.append(make('b','','스킬 '+skills.length))
   for(const item of skills.slice(0,5)){
    const target=button('',()=>activate(item)),img=make('img');img.src=item.icon;img.alt=item.name;target.append(img);peek.append(target)
   }
   peek.append(make('b','','능력치 '+stats.length))
   if(stats.length)peek.append(make('span','',stats[0].name+' '+value(stats[0],stats[0].v[+inactive])))
   dock.append(peek)
   heading.textContent=(extra||boardName)+' · '+(extra||$('#current').getAttribute('aria-pressed')==='true'?'현재':'추천')+' 효과'
   placeEffects();body.scrollTop=0;const toggle=switcher('list')
   if(body.firstChild!==toggle)body.replaceChildren(toggle)
   while(toggle.nextSibling)toggle.nextSibling.remove()
   for(const [label,items] of [['스킬',skills],['능력치',stats]]){
    if(!items.length)continue
    const group=make('div','orbCards')
    for(const item of items){
     const b=button('',()=>activate(item))
     if(item.icon){const im=make('img');im.alt='';im.src=item.icon;b.append(im)}
     b.append(make('span','',item.name),make('b','',value(item,item.v[+inactive])));group.append(b)
    }
    body.append(make('h3','',label+' '+items.length),group)
   }
   if(!list.length)body.append(make('p','','표시할 효과가 없어요.'))
  }
  function resetExtra(){
   seq++;extra='';port.remove();panel.classList.remove('orbExtra');mode.inert=false
   shelf.querySelectorAll('.orbSpecial').forEach(b=>b.setAttribute('aria-pressed','false'))
  }
  function showSpecial(result){
   const matrix=make('div','orbMatrix')
   rows=result.cells.map(c=>{
    const b=button('',()=>{const msg=make('p','',c.effects.join(' · ')+'　'+(c.on?'활성':'비활성'));dock.replaceChildren(msg,button('닫기',effects))})
    b.style.gridArea=Math.ceil(c.p/15)+'/'+((c.p-1)%15+1);b.setAttribute('aria-label',c.effects.join(' · '));b.className=c.grade+(c.on?' lit':'')
    const k=c.grade.toLowerCase()+(c.on?'_open':'')
    b.style.backgroundImage='url("'+(w.KinojoBoardIcons?.[k]||'/app/board/icons/board_icon_'+k+'.png')+'")'
    matrix.append(b);return {...c,node:b}
   })
   const open=rows.filter(r=>r.on).length
   rings()
   const start=make('strong','','✦');start.style.gridArea='8/8';matrix.append(start)
   port.replaceChildren(make('div','',extra+' · 현재 개방 '+open+' / 152　공용 추천 제외'),matrix)
   effects()
  }
  async function special(name,b){
   if(!identity||ws.classList.contains('empty'))return
   resetExtra();extra=name;const id=seq
   panel.classList.add('orbExtra');b.setAttribute('aria-pressed','true');mode.inert=true
   side.hidden=true;stage.after(port);port.replaceChildren(make('span','',name+' 확인 중…'));dock.replaceChildren(button('공용 보드로',sync))
   try{
    const [character,server]=identity.split('[')
    let r=memo.get(name)
    if(!r){
     r=await w.KinojoSupabaseClientCore.invokeEdgeFunction('daevanion-lookup',{name:character,server:server.replace(']',''),extraBoard:name},{timeoutMs:45000})
     if(id!==seq)return
     if(r?.extra!==name||!Array.isArray(r.cells)||r.cells.length!==152||r.name!==character)throw Error('incomplete')
     memo.set(name,r)
    }
    if(seq===id)showSpecial(r)
   }catch{if(id===seq)port.replaceChildren(make('span','',name+' 조회 실패'),button('다시 시도',()=>special(name,b)))}
  }
  // Draw only the public board geometry. No profile, recommendation or point values.
  function previewBoard(){
   if(stage.querySelector('.boardPreview'))return
   const svg=d.createElementNS('http://www.w3.org/2000/svg','svg')
   svg.classList.add('boardPreview')
   svg.setAttribute('viewBox','0 0 510 510')
   svg.setAttribute('aria-hidden','true')
   stage.querySelector('.viewport').append(svg)
   w.fetch('./data/boards.json?v=2026122301').then(r=>r.json()).then(([map])=>{
    const xy=p=>[((p-1)%15)*34+17,Math.floor((p-1)/15)*34+17]
    const path=d.createElementNS(svg.namespaceURI,'path')
    path.setAttribute('d',map.links.map(([a,b])=>'M'+xy(a)+'L'+xy(b)).join(''))
    path.setAttribute('stroke','#a6c6dd')
    path.setAttribute('stroke-width','2')
    svg.append(path)
    for(const {p,grade} of map.nodes){
     const [x,y]=xy(p),img=d.createElementNS(svg.namespaceURI,'image')
     const icon=p===113?'common':grade.toLowerCase()
     img.setAttribute('href','/app/board/icons/board_icon_'+icon+'_open.png')
     img.setAttribute('x',x-14);img.setAttribute('y',y-14)
     img.setAttribute('width',28);img.setAttribute('height',28)
     svg.append(img)
    }
   }).catch(()=>svg.remove())
  }
  function sync(){
   resetExtra();side.hidden=true;dock.replaceChildren();rows=[]
   if(dialog.open)dialog.close()
   const who=$('#character').value.trim()
   if(identity!==who||ws.classList.contains('empty'))memo.clear()
   identity=who
   const common=[...shelf.querySelectorAll(':scope>button,:scope>span')].filter(x=>!x.classList.contains('orbSpecial'))
   origButton.disabled=ws.classList.contains('empty')
   if(!common.length)return
   if(!common[0].matches('button')){
    if(common.length===5)for(const title of titles)shelf.append(make('span','',title))
    if(isApp||legacySurface)return
   }
   if(!shelf.querySelector('.orbSpecial'))for(const title of titles){
    const b=button(title,()=>special(title,b));b.className='orbSpecial';b.setAttribute('aria-pressed','false');shelf.append(b)
   }
   ;[...shelf.querySelectorAll(':scope>button,:scope>span')].forEach((b,i)=>{
    if(b.querySelector('i.orbGem'))return
    const icon=make('i','orbGem')
    const [url,width,height,x,y,size]=media[Math.max(0,i-4)]
    icon.style.backgroundImage='url("'+url+'")';icon.style.backgroundSize=width/size*100+'% auto';icon.style.backgroundPosition=x/(width-size)*100+'% '+y/(height-size)*100+'%'
    if(i===7)icon.style.filter='hue-rotate(56deg)'
    b.prepend(icon)
   })
   if(ws.classList.contains('empty')){
    previewBoard()
    dock.append(switcher('dock'),make('span','','전체 보기 ⌃'))
    body.replaceChildren(switcher('list'))
    for(const label of ['스킬','능력치']){
     body.append(make('h3','',label),make('div','previewLines'))
    }
    placeEffects()
    return
   }
   rings()
   const chosen=common.find(b=>b.getAttribute('aria-pressed')==='true')
   boardName=chosen?.childNodes[1]?.textContent||''
   rows=[...grid.querySelectorAll('g[data-cell]')].filter(n=>n.dataset.cell!=='113').map(node=>{
    const text=node.getAttribute('aria-label').split(/ · \d+행/)[0]
    return {node,on:node.classList.contains('active'),effects:text.split(' · '),icon:node.querySelector('image[data-skill]')?.getAttribute('href')}
   })
   const count=rows.filter(r=>r.on).length
   const pct=Math.round(100*count/152)
   let caption=stage.querySelector('.orbCaption')
   if(!caption){caption=make('span','orbCaption');stage.querySelector('.line').prepend(caption)}
   caption.textContent=rows.length?boardName+'  '+count+' / 152   ·   '+pct+'%':''
   if(rows.length)effects();else dock.replaceChildren()
  }
  new w.MutationObserver(sync).observe(grid,{childList:true})
  new w.MutationObserver(()=>{
   if(ws.classList.contains('empty')&&shelf.querySelectorAll(':scope>button,:scope>span').length===5)sync()
  }).observe(shelf,{childList:true})
  $('#search').addEventListener('submit',()=>{memo.clear();resetExtra()},true)
  sync()
  style(d.head,`#workspace.orbWorkspace .panels section:has(.panelToggle:is([aria-controls=skills],[aria-controls=unique],[aria-controls=common])),#workspace.orbApp .boardDock{display:none!important}
html body .dv #workspace.orbApp{display:grid!important;grid-template-rows:auto minmax(0,1fr)!important;grid-template-columns:100%!important;gap:5px!important;overflow:auto!important}
#workspace.orbApp>#kjTop{grid-area:1/1!important}
#workspace.orbApp>.board{grid-area:2/1!important}
#workspace.orbApp.showPanel .panels{grid-area:2/1!important;inset:0!important;max-width:480px;margin-left:auto}
#workspace.orbApp.showPanel .drawerShade{grid-area:2/1!important;inset:0!important}
html body .dv #workspace.orbWorkspace>.board:has(#tabs){display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto minmax(200px,1fr) auto!important;gap:5px!important;padding:2px!important;min-width:0;min-height:0}
html body .dv #workspace.orbWorkspace .board>.line{grid-area:1/1!important;min-height:0!important;height:auto!important;position:static!important;padding:0!important}
.orbWorkspace .board>.line h2{display:none!important}
.orbWorkspace .board .boardTools{display:flex!important;align-items:center;gap:6px}
#dvHero #compare{display:flex;gap:4px;padding:0;background:none}
#dvHero #compare button{width:auto;height:32px;padding:0 10px;background:transparent;color:white;border:0;border-radius:10px}
#dvHero #compare button[aria-pressed=true]{background:white!important;color:#0956b8!important;text-shadow:none!important}
#dvHero #dvIdentity{min-width:0;overflow:hidden;text-overflow:ellipsis}
html body .dv #workspace.orbWorkspace #tabs,.dv #viewer #tabs{display:grid!important;grid-area:2/1!important;grid-template-columns:repeat(9,minmax(0,1fr))!important;grid-template-rows:auto!important;gap:2px!important;padding:2px!important;margin:0!important;height:auto!important;min-width:0}
html body .dv #tabs#tabs>button,html body .dv #tabs#tabs>span{display:flex!important;flex-direction:column;justify-content:center;align-items:center;gap:2px;font-size:12px!important;font-weight:700;min-width:0;min-height:44px!important;height:auto!important;white-space:nowrap;padding:3px 0!important;border:0!important;background:#f3f7fc!important;color:#314e75!important;border-radius:11px!important}
html body .dv .board:not(.orbExtra) #tabs#tabs button[aria-pressed=true],html body .dv .orbExtra #tabs#tabs button.orbSpecial[aria-pressed=true]{background:transparent!important;color:#075fc4!important;box-shadow:none!important}
.orbGem{display:block;width:24px;height:24px;border-radius:50%;outline:2px solid #69aff8;outline-offset:1px;margin:3px;flex:none}
html body .dv #workspace.orbWorkspace .board .stage,.orbPort{grid-area:3/1!important;min-width:0;min-height:0;background:radial-gradient(ellipse at 45% 118%,#10568a,transparent 65%),#0b2445!important;border-radius:16px!important}
html body .dv #workspace.orbWorkspace .stage{display:flex!important;flex-direction:column;align-items:stretch;padding:4px!important}
html body .dv #workspace.orbWorkspace .stage .viewport{flex:1;display:grid;place-items:center;min-height:0!important;container-type:size}
html body .dv #workspace.orbWorkspace .viewport #grid{width:min(100cqw,100cqh)!important;height:min(100cqw,100cqh)!important;max-width:none!important;max-height:none!important}
html body .dv #workspace.orbWeb>.board{height:max(590px,calc(100dvh - 280px))!important}
.orbWorkspace .stage .legend{display:none!important}
.orbWorkspace .board>#info{display:none}
.orbBar,.orbRow,.orbSwitch{display:flex;align-items:center;justify-content:space-between;gap:5px}
.orbBar{grid-area:4/1;min-width:0;padding:5px;background:#fff;border-radius:13px;font-size:13px;flex-wrap:wrap}
.orbBar:empty{display:none}
.orbBar button,.orbDialog button{font:inherit;font-weight:700;padding:7px 10px;border:0;border-radius:10px;color:#125197;background:#eff5fd;cursor:pointer;min-height:36px}
.orbSwitch{background:#e8effb;padding:3px;border-radius:12px}
.orbSwitch button{flex:1;white-space:nowrap}
.orbDialog{width:min(96vw,720px);max-height:86dvh;margin:auto auto 0;padding:16px 16px max(16px,env(safe-area-inset-bottom));background:white;border:none;border-radius:22px 22px 0 0;color:#152843;font:600 14px Pretendard,sans-serif;box-sizing:border-box}
.orbDialog::backdrop{background:#03153359;backdrop-filter:blur(4px)}
.orbRow{font-size:17px;margin-bottom:10px}
.orbEffects h3{font-size:14px;margin:14px 0 7px}
.orbCards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.orbCards button{display:flex;align-items:center;gap:5px;text-align:left;color:#162d49;min-width:0;font-size:13px}
.orbCards img{width:23px;height:23px;border-radius:6px}
.orbCards b{color:#0856c0;margin-left:auto;white-space:nowrap}
.orbLit{outline:2px solid #ffd563;filter:drop-shadow(0 0 3px #ffbd12)}
.orbPort{display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;font-size:13px;gap:4px;container-type:size}
.orbMatrix{display:grid;grid-template:repeat(15,1fr)/repeat(15,1fr);width:min(98cqw,90cqh);aspect-ratio:1;text-align:center}
.orbMatrix button{background:center/cover;border:none;padding:0;min-width:0;min-height:0;height:auto;opacity:.35;margin:1px}
.orbMatrix button.lit{opacity:1}
.orbExtra .stage,.orbExtra #expand,.orbExtra #zoom{visibility:hidden!important;pointer-events:none}
.orbExtra #compare{opacity:.4}
@media(max-width:680px){
html body .dv #workspace.orbWorkspace #tabs,.dv #viewer #tabs{grid-template-columns:repeat(5,1fr)!important}
html body .dv #tabs#tabs>button,html body .dv #tabs#tabs>span{font-size:11px!important;gap:0;min-height:40px!important}
.orbGem{width:18px;height:18px}
.orbBar{font-size:11px;gap:2px;padding:2px}.orbBar button{font-size:11px!important;padding:4px!important}.orbCards{grid-template-columns:repeat(2,minmax(0,1fr))}.orbCards button{font-size:12px;padding:6px}
}
@media(min-width:620px) and (max-width:959px) and (min-height:470px){
html body .dv #workspace.orbWorkspace>.board:has(#tabs){grid-template-columns:102px minmax(0,1fr)!important;grid-template-rows:auto minmax(260px,1fr) auto!important}
html body .dv #workspace.orbWorkspace #tabs{grid-area:1/1/4/2!important;grid-template-columns:1fr!important;grid-template-rows:repeat(9,minmax(42px,1fr))!important;overflow:auto}
html body .dv #workspace.orbWorkspace #tabs#tabs>*{flex-direction:row!important;justify-content:flex-start!important;gap:4px;flex-wrap:wrap;align-content:center}
html body .dv #workspace.orbWorkspace #tabs#tabs small{font-size:10px;display:block;flex-basis:100%;text-align:center}
html body .dv #workspace.orbWorkspace .board>.line{grid-area:1/2!important}
html body .dv #workspace.orbWorkspace .board .stage,.orbPort{grid-area:2/2!important}
.orbBar{grid-area:3/2}.orbGem{width:22px;height:22px}
}
@media(max-height:460px){html body .dv #workspace.orbWorkspace>.board:has(#tabs){min-height:475px!important}.orbDialog{max-height:94dvh}}
@media(min-width:960px){.orbDialog{margin:auto;border-radius:22px}}
html body .dv #workspace.orbWorkspace .viewport #grid{margin-inline:auto!important;justify-self:center!important;position:static!important}
#dvHero #compare[hidden]{display:none!important}
html body .dv #workspace.orbWeb #tabs,html body .dv #workspace.orbWeb .board>.line{position:static!important;width:auto!important;inset:auto!important}
html body .dv #workspace.orbWeb .board .stage{margin:0!important;position:relative!important}
html body .dv #workspace.orbWeb .board .viewport{margin:0!important;max-height:none!important}
html body .dv #workspace.orbWeb .stage>.line{position:static!important;width:auto!important;flex-direction:row!important;padding:6px!important}
html body .dv #workspace.orbWeb #tabs small{color:#526981!important}
html body .dv #workspace.orbWeb .boardTools{width:auto!important;flex-direction:row!important}
html body .dv #workspace.orbWeb #tabs#tabs>*,html body .dv #dvHero #compare button{border-radius:10px!important}
html body .dv #workspace.orbWeb #tabs#tabs .orbGem{border-radius:50%!important}
@media(max-width:959px){
html body .dv #workspace.orbWeb{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:auto auto!important;height:auto!important;overflow:visible!important}
html body .dv #workspace.orbWeb>.settings{grid-area:2/1!important;position:static!important;max-height:none!important;width:100%!important}
html body .dv #workspace.orbWeb>.board{grid-area:1/1!important;height:max(435px,calc(100dvh - 250px))!important}
html.kinojo-content-only body .dv #workspace.orbWeb>.board{height:max(435px,calc(100dvh - 140px))!important}
}
@media(min-width:960px){.orbWeb .orbShortcut{display:none}}
.orbShortcut{background:#e6f0ff;color:#195898;padding:6px;border:0;font-weight:bold}
#viewer[open] .orbBar{grid-area:auto;grid-column:1/-1;color:#173256}
#viewer[open] .board #tabs{grid-area:auto!important;grid-column:1/-1!important}
.orbSide{display:none}
@media(min-width:960px){
html body .dv #workspace.orbWeb{grid-template-columns:clamp(300px,26vw,350px) minmax(0,1fr)!important}
html body .dv #workspace.orbWeb .settings{display:flex!important;max-height:none!important;gap:8px!important}
html body .dv .orbWeb .panels{gap:5px}
html body .dv .orbWeb .orbSide:not([hidden]){display:block;min-height:0;padding:10px;background:white;border:1px solid #dce4f3;border-radius:16px!important}
html body .dv .orbWeb .orbSide>strong{display:block;margin:0 4px 8px;font-size:15px}
html body .dv .orbSide .orbEffects{padding:0;border:0;max-height:clamp(230px,calc(100dvh - 530px),540px);overflow:auto;overscroll-behavior:contain;scrollbar-width:thin}
.orbSide .orbSwitch{position:sticky;top:0;z-index:1;border-radius:12px!important}
html body .dv .orbSide button{font:inherit;font-size:13px;font-weight:700;padding:6px;border:none;border-radius:9px!important;color:#17549c;background:#f2f7fd;cursor:pointer;min-height:34px}
html body .dv .orbSide .orbCards{grid-template-columns:1fr;gap:3px}
html body .dv .orbSide .orbCards button{color:#21344f}
html body .dv .orbSide .orbCards button:hover{background:#dcecff}
html body .dv .orbSide .orbCards:has(img){grid-template-columns:repeat(2,minmax(0,1fr))}
html body .dv .orbSide .orbCards img{flex:none;width:22px;height:22px}
html body .dv .orbSide .orbCards span{font-size:12px;line-height:1.25;word-break:keep-all;white-space:normal}
html body .dv .orbWeb .board .orbBar:has(.orbSwitch){display:none}
}
html body .dv #workspace.orbWeb .board:has(#tabs){height:max(430px,calc(100dvh - 258px))!important}
html.kinojo-content-only body .dv #workspace.orbWeb .board:has(#tabs){height:max(430px,calc(100dvh - 147px))!important}
html body .dv #workspace.orbWeb .board #tabs#tabs .orbGem{border-radius:50%!important}
html body .dv #workspace.orbWeb .board #tabs#tabs>button{border-radius:10px!important}
`)
 }
}

installOrbit(window);
