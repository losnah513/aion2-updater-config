(()=>{
const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)],body=document.body;
const lock=document.createElement('aside');lock.id='kj-rotate';lock.innerHTML='<span aria-hidden="true"><i></i></span><strong>스마트폰을 세로로 돌려 주세요</strong><p>보던 화면에서 바로 이어갈 수 있어요.</p>';body.append(lock);
// A fixed element alone cannot cover a native modal. Keep the original
// dialog (and its input state) open underneath a manual top-layer guide.
if(lock.showPopover){
 lock.popover='manual';
 Object.assign(lock.style,{margin:'0',padding:'0',border:'0',width:'auto',height:'auto'});
}
const mg=matchMedia('(pointer:coarse)');
let guideVisible=false,guideFrame=0,guideTimer=0;
const blocked=new Set();
function blockChild(el){
 if(el.nodeType!==1||el===lock||el.inert||el.matches('style,script,link'))return;
 blocked.add(el);el.inert=true;
}
function orientation(){
 const phone=mg.matches&&Math.min(screen.width,screen.height)<600;
 const show=phone&&innerWidth>innerHeight&&screen.width>=screen.height;
 if(show===guideVisible)return;
 guideVisible=show;
 document.documentElement.classList.toggle('kj-portrait',show);
 if(show){
  for(const el of body.children)blockChild(el);
  if(lock.isConnected)lock.showPopover?.();
 }else {
  lock.hidePopover?.();
  for(const el of blocked)el.inert=false;
  blocked.clear();
 }
}
// Window, visual viewport and physical screen can settle in separate events.
// Batch bursts into one frame and recheck once after the final event.
function scheduleGuide(){
 if(document.hidden)return;
 if(!guideFrame)guideFrame=requestAnimationFrame(()=>{guideFrame=0;orientation()});
 clearTimeout(guideTimer);
 guideTimer=setTimeout(orientation,250);
}
function suspendGuide(){
 cancelAnimationFrame(guideFrame);guideFrame=0;
 clearTimeout(guideTimer);
}
orientation();
for(const event of ['resize','orientationchange','pageshow'])addEventListener(event,scheduleGuide);
screen.orientation?.addEventListener?.('change',scheduleGuide);
window.visualViewport?.addEventListener('resize',scheduleGuide);
mg.addEventListener?.('change',scheduleGuide);
document.addEventListener('visibilitychange',()=>document.hidden?suspendGuide():scheduleGuide());
addEventListener('pagehide',suspendGuide);
const btns='#drawerToggleBtn,#tabs[data-slider],#kinojoCodeRequestLookupBtn,.bell.on,.hero .tag,#app .chip.on,#app .tones button.on,nav button.on .tabIcon,#dvMine,#arcanaImportOpen,#app button.blue,.kj-welcome:not([data-flow]),.arcana-character-entry:not([data-flow]),#dvHero:not([data-flow]),[data-tool-header] .kjFlow>i,.kj-more,.bgm-sky,[data-bgm-play],[data-bgm-repeat]:is([data-mode=one],[data-mode=all]),[data-bgm-more][aria-expanded=true],#kj-rotate i,#kjLogin,.kinojo-login-submit,.v3-thumb,.v3-go,.v3-chip[aria-pressed=true],.v3-seg button[aria-pressed=true],.primary,button.orbActive,.orbShortcut,.orbSwitch button[aria-pressed=true],.arcana-btn-primary,.kj-refresh-hero,.kj-refresh-track span,.kinojo-page-filter[open]>summary,#sanScope button[aria-pressed=true],#sanTeamSwitch button[aria-pressed=true],.san-forces button[aria-pressed=true],#sanctuaryManagementAddTeam:enabled,#hofMyRankingLoginBtn,.hof-table-actions .v3-btn,.kinojo-drawer-nav a.active,.admin-btn.primary,.admin-nav button.active,.admin-top-subnav button.active,.arcana-choice[aria-pressed=true],.arcana-tab.is-active,.arcana-tab.active,.kj-analysis-button,.kj-welcome button.primary,#kjChoice .kjFields>button:first-child,.kj-refresh-line>i,.orbDialog button[aria-pressed=true],.mobile-bottom-nav a.is-active,button[data-bgm-shuffle][aria-pressed=true],button[data-bgm-vocals][aria-pressed=false],button[data-bgm-like][aria-pressed=true]';
// Filled actions opt in automatically. Explicit hooks cover panels and fills,
// including states where the source background is a repeated texture.
const extra=`
 [data-kj-sky="on"],body[data-kinojo-layout=document] .top,.kinojo-bgm-dialog header,
 .kj-meter,.v3-detail-inner .v3-btn:enabled,.sg-tabs button.on,.admin-access-block button,
 #kinojoFrameRow button[aria-pressed=true]:not(#compare button),.kinojo-page-heading button[aria-pressed=true]:not(#compare button),
 .kv3 :is(.legion-bar,.legion-desktop .kinojo-page-heading,.legion-desktop .ranking-controls,
 .legion-desktop .ranking-panel-title,.legion-desktop .tree-tools,.legion-desktop .roster-tools)
 :is(.v3-btn:enabled,[data-kinojo-heading-action]:enabled),.scopefoot button.playResults:enabled,.cats button[aria-pressed=true],.pick button[aria-pressed=true],
 .install,.install button,dialog[aria-label="설치 방법"] button,.kinojo-idle-actions button:first-child,
 .kinojo-admin-notification-head,.kinojo-my-info-action-btn.is-primary,.kinojo-image-editor__button--primary,
 .kinojo-character-equipment-subtabs button.active,.kinojo-character-overview-subtabs button.active,
 .kinojo-character-reaction-type.active,.kinojo-character-reaction-submit,.kinojo-detail-refresh-head button,
 .kinojo-detail-refresh-progress i b,.kinojo-filter-switch input:checked+.kinojo-filter-switch-track,
 #rosterFamilyEdit,.legion-tree-editor-legions button[aria-pressed=true],.legion-tree-editor-foot button.is-primary,
 #sanWeekToggle[aria-expanded=true],.sanctuary-management-force-overview-button,
 .san-v3 .san-draft-options button[aria-pressed=true],.san-v3 .san-event[aria-pressed=true],
 .san-v3 .sg-roles button[aria-pressed=true],.san-v3 .sg-panel :is([type=submit],[data-apply]),
 .sanctuary-management-support-dialog [data-support-submit]:enabled,
 .sanctuary-management-scope button[aria-pressed=true],.sanctuary-inline-relation button.is-selected,
 .sanctuary-management-addition-controls button[aria-pressed=true],.sanctuary-management-transition-confirm-list input:checked+span,
 .admin-shellbar-main,.admin-subnav button.active,.admin-btn.active,.admin-account-save:enabled,
 .admin-permission-toggle.on,.admin-lookup-exit-safety.complete i,.admin-lookup-progress i,
 .admin-lookup-phase.active .admin-lookup-phase-progress i,.bew-page-badge.is-selected,
 #workspace :is(#zoom,#resetPlaceholder):enabled,#lookupNotice #status,
 #arcanaImportDialog:not(.is-carousel) #arcanaImportStatus:not(:empty):not(:has(.kj-refresh-card)),
 #kjExit button:last-child,.arcana-routes [aria-pressed=true] b,.plans .on i,
 .kinojo-event-notice-actions button:hover,.kinojo-event-preview-wrap footer button:hover,
.san-v3 :is(.san-tools,.sanctuary-management-section-info) button:enabled:hover:not([aria-pressed],[aria-expanded])
`;
const actions='button,[role=button],a[href],summary,header,.bar,.bgm-band,[data-kj-sky]';
const automatic=new Set(),recheck=new Set(),plain=new WeakMap();
function blue(e){
 if(e.closest('#compare,.kjFlow,.kinojo-drawer-nav a,[data-kj-sky="off"],#grid,.arcana-class-card,.picker-cell,.sanctuary-management-draft-slot')||!e.offsetWidth||!e.offsetHeight)return false;
 const css=getComputedStyle(e);
 const color=css.backgroundImage==='none'?css.backgroundColor:css.backgroundImage;
 if(css.backgroundSize.startsWith('198px 62px'))return true;
 if(color.includes('url(')||color.includes('conic-gradient('))return false;
 return [...color.matchAll(/rgba?\((\d+), (\d+), (\d+)(?:, ([.\d]+))?\)/g)].some(([,r,g,b,a])=>
  (a??1)>=.85 && b>=135 && b-r>=85 && b-g>=40 && g-r>=12 && g<172);
}
function state(e){
 if(!e?.matches?.(actions))return;
 if(e.matches(btns)||e.closest('#tabs'))return;
 plain.delete(e);
 recheck.add(e);mark();
}
for(const event of ['pointerover','pointerout','pointerdown','pointerup','pointercancel','focusin','focusout'])
 document.addEventListener(event,ev=>state(ev.composedPath().find(el=>el.matches?.(actions))),true);
document.addEventListener('change',()=>mark(),true);

let dirty=true,fields=[];
const mark=()=>dirty=true;
// Scroll changes geometry only. Changes inside the board SVG and lyric text
// cannot add or remove a star surface.
let geometry=true,surfaces=[];
const reposition=()=>geometry=true;
const ob=new MutationObserver(records=>{
 // The guest admin gate replaces the body contents during bootstrap.
 // Restore the original guide even if that happens mid-rotation.
 if(!lock.isConnected&&body.querySelector(':scope > .admin-access-block')){
  body.append(lock);
  if(guideVisible)lock.showPopover?.();
 }
 if(guideVisible&&lock.isConnected&&lock.showPopover&&records.some(r=>
  r.attributeName==='open'&&r.target.matches('dialog[open]'))){
  // A pending lookup can also open a modal after the phone has rotated.
  lock.hidePopover();
  lock.showPopover();
 }
 if(guideVisible)for(const record of records)if(record.target===body){
  for(const el of record.removedNodes)if(blocked.delete(el))el.inert=false;
  for(const el of record.addedNodes)if(el.parentNode===body)blockChild(el);
 }
 for(const r of records){
  if(r.target.closest?.('#grid,.kinojo-bgm-lyrics'))continue;
  if(r.type==='childList'&&![...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1)){
   if(r.target.id==='arcanaAnalysisStatus')mark();
   if(!r.target.closest?.('.bgm-meter'))reposition();
   continue;
  }
  if(r.type==='attributes'){
   plain.delete(r.target);
   if(automatic.has(r.target))recheck.add(r.target);
   if(r.attributeName==='data-lit'){reposition();continue}
  }
  mark();
 }
}),watched=new WeakSet;
function watch(root){if(!watched.has(root)){watched.add(root);ob.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-lit','hidden','aria-pressed','class','open','data-flow','aria-expanded','data-mode','disabled','aria-selected','data-kj-sky','data-slider']})}}
watch(body);addEventListener('resize',mark);addEventListener('scroll',reposition,true);addEventListener('transitionend',ev=>{
 if(ev.propertyName==='background-color'&&!automatic.has(ev.target))state(ev.target);
 reposition();
},true);
addEventListener('animationend',reposition,true);
document.fonts.ready.then(mark);
const fillSize=new ResizeObserver(reposition);
const resize=new ResizeObserver(entries=>{
 if(entries.some(({target:e,contentRect:r})=>r.width&&r.height&&!e.classList.contains('kj-live')))mark();
 else reposition();
});
const tracked=new Set();
const pet=q('#petView');
pet?.addEventListener('load',mark);
const petSelector='#kj-rotate i,.sky,.menu,.kj-welcome:not([data-flow]),.kjFlow>i,.switch button[aria-pressed=true],.classes button[aria-pressed=true],.axes button[aria-pressed=true],.controls i:nth-child(3)';

const doubleChevron='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 11l6-6 6 6M6 19l6-6 6 6"/></svg>';
const navs=new WeakSet();
function installNavigation(){
 const nav=q('#kinojoTopNav');
 if(!nav||navs.has(nav))return;
 navs.add(nav);
 const shell=nav.closest('.kinojo-topbar-shell');
 for(const toggle of qa('button[aria-controls]',nav)){
  const arrow=q('i',toggle);
  if(!arrow)continue;
  if(toggle.id==='kinojoTopLegionToggle')toggle.firstChild.textContent='레기온';
  arrow.outerHTML=doubleChevron;
 }
 const visitor=q('#kinojoTopVisitorRow',shell);
 if(visitor)new ResizeObserver(()=>{
  const size=visitor.getBoundingClientRect().width;
  shell.style.setProperty('--kj-visit',size?Math.ceil(size)+10+'px':'0px');
 }).observe(visitor);
}
// Preserve the original controls, authorization checks and click listeners.
function installAccountMenu(){
 const host=q('#kinojoUserStatus'),label=q('#kinojoAuthLabel',host||document);
 if(!host||!label||q('#kjAccountToggle',host))return;
 const actions=document.createElement('div'),toggle=document.createElement('button');
 actions.id='kjAccountActions';actions.hidden=true;
 toggle.id='kjAccountToggle';toggle.type='button';
 toggle.setAttribute('aria-controls',actions.id);
 toggle.innerHTML=doubleChevron;
 label.before(toggle);
 actions.append(...qa('#kinojoMyInfoBtn,#kinojoLogoutBtn,.admin-menu-wrap',host));
 host.append(actions);
 const set=open=>{
  toggle.setAttribute('aria-expanded',String(open));
  toggle.setAttribute('aria-label',open?'계정 메뉴 접기':'계정 메뉴 펼치기');
  actions.hidden=!open;
 };
 let previous=null;
 const sync=()=>{
  const name=q('.kinojo-auth-name',label);
  const identity=label.textContent;
  toggle.hidden=!name;
  if(name)name.title=name.textContent;
  if(identity!==previous)set(false);
  previous=identity;
 };
 sync();
 new MutationObserver(sync).observe(label,{childList:true});
 toggle.onclick=()=>set(actions.hidden);
 label.addEventListener('click',()=>{if(!toggle.hidden)toggle.click()});
 actions.addEventListener('click',e=>{
  if(e.target.closest('button'))queueMicrotask(()=>{
   if(actions.contains(document.activeElement))toggle.focus();
   set(false);
  });
 },true);
 const outside=e=>{if(!actions.hidden&&!host.contains(e.target))set(false)};
 document.addEventListener('pointerdown',outside,true);
 document.addEventListener('focusin',outside,true);
 window.addEventListener('blur',()=>{if(!actions.hidden)set(false)});
 host.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!actions.hidden){e.stopPropagation();set(false);toggle.focus()}
 });
}

function title(){
 const brand=q('.kinojo-site-name');if(!brand)return;
 const frame=q('iframe[data-kinojo-content]'),embedded=frame?.contentDocument;
 const from=embedded?.querySelector('.kj-page-label')?.dataset.full;
 let name=from||q('#kinojoFrameRow>strong')?.textContent||q('.arcana-workspace-header h1,#kjTop .kjHeading strong')?.textContent||q('.kinojo-page-heading h1')?.textContent||'';
 let label=q('.kj-page-label');
 if(!label){label=document.createElement('span');label.className='kj-page-label';brand.after(label)}
 name=name.trim();if(name==='KINOJO INFO')name='';
 const brief=innerWidth<520?name.replace('아르카나 스킬 시뮬레이터','아르카나').replace('데바니온 보드','데바니온').split(' · ')[0]:name;
 if(label.textContent!==brief)label.textContent=brief;
 if(label.dataset.full!==name){label.hidden=!name;label.title=label.dataset.full=name;window.frameElement?.dispatchEvent(new Event('kj-title'))}
}
document.addEventListener('kj-title',mark,true);
document.addEventListener('load',e=>{if(e.target?.matches?.('iframe[data-kinojo-content]'))mark()},true);
// The fixed player stays in the parent document during in-site navigation.
const hostFrame=window.frameElement;
const picker=q('#arcanaImportDialog');
const pickerClose=picker?.querySelector('#arcanaImportClose');
if(pickerClose){
 pickerClose.setAttribute('aria-label','내 캐릭터 선택 닫기');
 pickerClose.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 5 L19 19 M19 5 L5 19"/></svg>';
}
if(hostFrame?.matches('iframe.kinojo-bgm-page') && picker){
 const captions=hostFrame.ownerDocument.querySelector('.kinojo-bgm-lyrics');
 const player=captions?.closest('.kinojo-home-bgm');
 const panel=player?.querySelector('.kj-more');
 const fit=()=>{
  const h=captions?.offsetHeight;
  const extra=player?.classList.contains('bgm-expanded') ? panel?.offsetHeight||0 : 0;
  if(picker.open && h)picker.style.setProperty('--kj-caption-room',(Math.max(64,h+22)+extra)+'px');
  else picker.style.removeProperty('--kj-caption-room');
 };
 const observer=captions && new ResizeObserver(fit);
 const changes=new MutationObserver(fit);
 const stop=()=>{observer?.disconnect();changes.disconnect()};
 const syncPicker=()=>{
  hostFrame.toggleAttribute('data-picker-open',picker.open);
  if(picker.open && player){
   observer.observe(captions);
   if(panel)observer.observe(panel);
   changes.observe(player,{attributes:true,attributeFilter:['class']});
  }else stop();
  fit();
 };
 new MutationObserver(syncPicker).observe(picker,{attributes:true,attributeFilter:['open']});
 addEventListener('pagehide',()=>{stop();hostFrame.removeAttribute('data-picker-open')});
 addEventListener('pageshow',syncPicker);
 syncPicker();
}
// One web component for the three character tools. The host owns chrome and
// viewport metrics. Slot contents and the existing lookup handlers stay local.
// Keep overrides in the owning shadow roots. No changes to the native views.
const foldPanels=`
:host(#kjLoadout[data-kj-progress]) #summary:has(.mobileStatus){display:none!important}

@media(min-width:600px) and (max-width:719px) and (max-height:750px){
 :host(#kjLoadout) #ring .slots{grid-template-rows:repeat(8,minmax(20px,1fr));gap:1px}
 :host(#kjLoadout) #ring .slots .compare{min-height:0;margin:0;padding-block:0}
 :host(#kjLoadout) #ring .foot{margin-block:1px;min-height:18px;padding-block:0}
}
@media(min-width:720px) and (max-width:1049px) and (max-height:716px){
 :host(#kjLoadout) #ring .ringSide{min-height:0}
 :host(#kjLoadout) #ring .ringSide .slots .compare>*, :host(#kjLoadout) #ring .ringSide .slots .option{min-height:0;margin-block:0;padding-block:0}
 :host(#kjLoadout) #ring .ringSide .slots{grid-template-rows:repeat(8,minmax(20px,1fr));gap:1px}
 :host(#kjLoadout) #ring .ringSide .slots .compare{margin:0;padding-block:0;min-height:0}
 :host(#kjLoadout) #ring .ringSide .content{padding-block:2px}
 :host(#kjLoadout) #ring .ringSide .foot{margin-top:1px;min-height:18px;padding:1px 0}
 :host(#kjLoadout) #ring .ringLabel{height:32px;padding-block:1px}
 :host(#kjLoadout) #ring .ringLabel img{height:28px;width:28px}
 :host(#kjLoadout) #ring .compare.top{min-height:18px;padding-block:0}
 @media(max-height:625px){:host(#kjLoadout) #ring .heading.accessoryHead{height:34px;min-height:34px;padding-block:0}}
}
@media(min-width:600px) and (max-width:1100px){
 :host([data-fixed-roster]) #result .partygrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
 :host([data-fixed-roster]) #result .partygrid>.panel{padding:4px 5px}
 :host([data-fixed-roster]) #result .partygrid :is(.person,.open-seat,.line.label){min-height:0;height:auto;padding-block:1px}
 :host([data-fixed-roster]) #result .partygrid .person{min-height:clamp(33px,calc(20dvh + var(--kj-team-chrome,0px) / 5 - 93px),48px)}
 :host([data-fixed-roster]) #result .partygrid .line.label{min-height:24px}
 :host([data-fixed-roster]) #result .partygrid .role{padding-block:1px;min-height:30px;height:clamp(30px,calc(20dvh + var(--kj-team-chrome,0px) / 5 - 93px),40px)}
 :host([data-fixed-roster]) #result .partygrid .open-seat .vacant{height:30px}
 :host([data-fixed-roster]) #result .partygrid .meter{margin-block:4px}
 :host([data-fixed-roster]) #result .rolebar{padding-block:3px}
 :host([data-fixed-roster]) #result .partygrid .name{line-height:1.15}
 :host([data-fixed-roster]) #result .rolebar .options{margin-top:2px;height:auto}
}
`;
const toolRows=new WeakSet();
function toolHeader(doc){
 const row=doc.querySelector('.kjTopLayout'),button=row?.querySelector('#kjSwitch');
 if(!button||toolRows.has(row))return;
 const hero=row.querySelector('.kj-welcome,#dvHero,.arcana-character-entry');
 if(!hero)return;
 toolRows.add(row);
 const win=doc.defaultView,petPage=!!doc.querySelector('main.kjSimulation>.layout')&&doc!==document;
 const set=(el,styles)=>{for(const [key,value] of Object.entries(styles))el.style.setProperty(key,value,'important')};
 row.dataset.toolHeader='';
 const sheet=doc.createElement('style');
 sheet.textContent=`
 [data-tool-header] {--kj-bar:66px!important;--kj-name:22px!important;--kj-inset:16px!important;--kj-refresh:38px!important;--tool-pad:13px;--tool-bottom:10px;--tool-gap:10px;--tool-button:112px}
 @media(max-width:1100px){
 [data-tool-header]{--kj-bar:44px!important;--kj-name:16px!important;--kj-inset:10px!important;--kj-refresh:32px!important;--tool-pad:9px;--tool-bottom:8px;--tool-gap:8px;--tool-button:96px;--kj-min-button:0px!important;--kj-icon:25px!important}
 }
 @media(max-width:560px){[data-tool-header]{--tool-button:80px;--tool-gap:6px;--kj-name:14px!important;--kj-inset:7px!important}}
 body #distribution.line button{line-height:1!important;display:grid;place-items:center;padding:0}
 [data-tool-header] #kjSwitch svg{width:16px!important;height:16px!important;display:block!important}
 @media(max-width:560px){[data-tool-header] #kjSwitch svg{display:none!important}}
 [data-tool-header] [data-flow]{background:transparent!important;isolation:isolate;position:relative}
 [data-tool-header] [data-flow] .kjFlow{z-index:-1;position:absolute!important;inset:0!important;overflow:hidden!important;pointer-events:none;background:transparent!important}
 [data-tool-header] [data-flow] .kjFlow>i{position:absolute;inset:0 auto 0 0;width:var(--done);overflow:hidden;transition:width .42s}
 [data-tool-header] [data-flow] .kjFlow>i::after{display:none!important}
 [data-tool-header] [data-flow] .kjFlow>b{position:absolute;inset:auto 8px 4px var(--kj-inset)!important;color:white!important;font:600 12px/15px system-ui;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
 [data-tool-header] [data-flow] .kjFlow>b{z-index:1}
 [data-tool-header] [data-flow] :is(#identity,#dvIdentity,#arcanaCharacterSummary,.kjWho,.kjFlow>b){paint-order:stroke fill;-webkit-text-stroke:2px #103f75}
 [data-tool-header] [data-flow] .kjFlow>i{mask-image:linear-gradient(to right,#000 calc(100% - min(42px,18%)),transparent)}
 [data-tool-header] [data-flow] .kjFlow[style*="100%"]>i{mask-image:none}
 [data-tool-header] [data-flow] :is(#identity,#dvIdentity,#arcanaCharacterSummary,.kjWho){transform:translateY(-8px)!important}
 [data-tool-header] [data-flow] :is(#dvSync,#arcanaRefresh,#bannerText,.kjRetry:disabled){display:none!important}
 @media(max-width:1100px){[data-tool-header] [data-flow] .kjFlow>b{bottom:3px!important;font:600 11px/13px system-ui}}
 @media(prefers-reduced-motion:reduce){[data-tool-header] .kjFlow>i{transition:none!important}}
 [data-tool-header] #bannerText{font-size:12px;white-space:nowrap}
 @media(max-width:620px){[data-tool-header] #bannerText{display:none!important}}
 `;
 doc.head.append(sheet);
 const width='min(1280px, 100vw - 2 * max(env(safe-area-inset-left),env(safe-area-inset-right),clamp(10px,calc(6vw - 26px),32px)))';
 const page=petPage?row.parentElement:row.closest('.arcana-page,.kinojo-page-grid');
 if(page)set(page,{'--kj-page-width':width,width,'max-width':'none','margin-inline':'auto','padding-inline':'0','box-sizing':'border-box'});
 const dv=row.closest('.dv-heading');
 if(dv){
  set(doc.body,{'margin':'0'});
  set(dv,{'margin':'0','padding':'0','width':'100%','max-width':'none'});
 }
 set(row,{display:'grid','grid-template-columns':'minmax(0,1fr) var(--tool-button)','grid-template-rows':'var(--kj-bar)','column-gap':'var(--tool-gap)',padding:'var(--tool-pad) 0 var(--tool-bottom)',margin:'0',width:'100%','box-sizing':'border-box'});
 for(const bar of row.querySelectorAll('.kj-welcome,#dvHero,.arcana-character-entry')){
  set(bar,{'grid-area':'1/1','height':'var(--kj-bar)','min-height':'var(--kj-bar)','max-height':'var(--kj-bar)','padding':'0 var(--kj-inset)','border-radius':'16px',margin:'0','box-sizing':'border-box'});
  for(const name of bar.querySelectorAll('#identity,.kjWho,#dvIdentity,#arcanaCharacterName'))set(name,{'font-size':'var(--kj-name)','line-height':'1.3','font-weight':'800','letter-spacing':'-.05em'});
 }
 const slot=button.parentElement===row?button:button.parentElement;
 set(slot,{'grid-area':'1/2',width:'100%','min-width':'0','max-width':'none'});
 set(button,{color:'#1856ad',border:'1px solid #cedcf1','letter-spacing':'-.045em','height':'var(--kj-bar)','min-height':'var(--kj-bar)','width':'100%','min-width':'0','max-width':'none',margin:'0',padding:'0','box-sizing':'border-box','border-radius':'11px','font-size':'clamp(11px,1.3vw,13px)','font-weight':'700',gap:'4px','justify-content':'center'});
 const label=button.querySelector('span');
 if(label){
  const sync=()=>{if(label.textContent!=='캐릭터 조회')label.textContent='캐릭터 조회'};
  sync();
  new MutationObserver(sync).observe(label,{childList:true,characterData:true,subtree:true});
 }
 if(petPage){
  // Reserve the banner before fitting the calculator, never zoom its parent.
  sheet.textContent+=`main.kjSimulation{zoom:1!important}
   @media(min-width:1101px) and (max-height:559px){
    main .layout{grid-template-columns:38% minmax(0,1fr);gap:10px}
    main aside,main .report{padding:5px 10px}
    main .fields{grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
    main .fields input{padding-inline:4px 15px;font-size:15px}
    main .classes button{height:29px}
    main aside hr{margin-block:3px}
    main td,main th{padding-block:0}
   }`;
  const board=page.querySelector('.layout');
  function fitBoard(){
   board.style.removeProperty('zoom');
   board.style.removeProperty('--available');
   if(win.innerWidth<600||win.innerHeight<350)return;
   const base=parseFloat(win.getComputedStyle(board).zoom)||1;
   const box=board.getBoundingClientRect();
   const room=win.innerHeight-box.top-win.scrollY-parseFloat(win.getComputedStyle(page).paddingBottom)-2;
   if(room<=0||!box.height)return;
   if(room<box.height)set(board,{zoom:String(Math.max(.65,base*(room-2)/box.height))});
   const height=board.getBoundingClientRect().height;
   if(height<room)board.style.setProperty('--available',Math.floor(board.offsetHeight*room/height)+'px');
  }
  // The embedded calculator also runs its native fit on input and resize.
  // Reconcile after it without changing any installed app resources.
  let pending=false;
  function schedule(){
   if(!pending){pending=true;win.requestAnimationFrame(()=>{pending=false;fitBoard()})}
  }
  new win.MutationObserver(schedule).observe(board,{childList:true,subtree:true});
  win.addEventListener('resize',schedule);
  doc.fonts.ready.then(schedule);
  schedule();
  win.dispatchEvent(new Event('resize'));
 }
}
// Fit complete rows at the default scale. Keep user zoom, expanded details
// and the scroll position under the tree viewer's control.
const tree=q('#legionTreeRoot');
if(tree&&document.body.matches('.kinojo-page-legion-tree:not(.legion-desktop)')){
 let scheduled=0;
 const fit=()=>{
  scheduled=0;
  if(innerWidth<600||tree.clientHeight<240||Number(tree.style.getPropertyValue('--tree-zoom')||1)!==1)return;
  if(q('.tree-detail',tree))return;
  const members=qa('.legion-tree-character:not([hidden])',tree);
  const origin=tree.getBoundingClientRect().top-tree.scrollTop;
  let rows=0,last=-1,overhead=0;
  for(const el of members){
   const rect=el.getBoundingClientRect();
   const top=rect.top-origin;
   if(!rect.height||Math.abs(top-last)<1)continue;
   if(top>tree.clientHeight)break;
   overhead=top-rows*rect.height;
   rows++;last=top;
  }
  const space=tree.clientHeight-overhead-7;
  if(rows<3||space<160)return;
  const size=Math.min(44,Math.max(36,space/Math.round(space/40)));
  tree.style.setProperty('--kj-member-height',size.toFixed(2)+'px');
 };
 const requestFit=()=>{if(!scheduled)scheduled=requestAnimationFrame(fit)};
 new ResizeObserver(requestFit).observe(tree);
 new MutationObserver(requestFit).observe(tree,{childList:true});
 q('#treeReset')?.addEventListener('click',requestFit);
}
const toolFrame=window.frameElement;
if(toolFrame?.hasAttribute('data-kinojo-content')&&/^\/(arcana|daevanion|pet)\//.test(location.pathname)){
 const root=toolFrame.ownerDocument.body;
 root.classList.add('kj-tool-host');
 addEventListener('pagehide',()=>root.classList.remove('kj-tool-host'),{once:true});
}

const seen=new WeakSet;
function refresh(){
 installNavigation();installAccountMenu();title();surfaces=[];
 const panel=q('.kinojo-home-bgm .kj-more');
 if(panel && !seen.has(panel)){
  seen.add(panel);
  new ResizeObserver(()=>{
   const lyrics=q('.kinojo-bgm-lyrics');
   if(lyrics && panel.offsetHeight)lyrics.style.setProperty('--options-height',panel.offsetHeight+'px');
  }).observe(panel);
 }
 for(const e of qa('[style*="drop-shadow"]'))if(e.style.filter.includes("drop-shadow("))e.style.setProperty("filter","none","important");
 const hosts='#alertStory,.kj-inline-plans,#kjLoadout,[data-fixed-roster],[data-sanctuary-team] *';
 const roots=[document,...qa('body>div,#sanWeeklyRoster>div,'+hosts)
  .map(e=>e.shadowRoot).filter(r=>r&&(r.host.matches(hosts)||r.querySelector('link[href*="sanctuary/temporary/weekly.css"]')))];
 const child=pet?.contentDocument;
 if(child?.body&&!seen.has(child)){seen.add(child);watch(child.body);child.addEventListener('scroll',reposition,true);forward(child)}
 toolHeader(document);
 const loadout=q('#kjLoadout');
 if(loadout){
  // Only fold the analysis hint into the gauge while verification is active.
  const bar=q('.arcana-character-entry[data-flow] .kjFlow');
  const run=q('#arcanaRunSimulation');
  const message=q('#arcanaAnalysisStatus')?.textContent.trim();
  const active=!!(bar&&run?.dataset.sync==='checking'&&message);
  loadout.toggleAttribute('data-kj-progress',active);
  let hint=bar?.querySelector('.kj-queue-hint');
  if(active){
   if(!hint){
    hint=document.createElement('span');
    hint.className='kj-queue-hint';
    hint.setAttribute('aria-hidden','true');
    bar.insertBefore(hint,bar.lastElementChild);
   }
   const compact=run.textContent==='대기 취소'?'확인 후 자동 분석':
     run.getAttribute('aria-disabled')==='true'?'장비 확인 중':'분석 예약 가능';
   if(hint.dataset.short!==compact)hint.dataset.short=compact;
   if(hint.textContent!==message)hint.textContent=message;
  }else hint?.remove();
 }
 if(child?.body){toolHeader(child);roots.push(child)}
 if(pet&&!seen.has(pet)){seen.add(pet);resize.observe(pet)}
 for(const e of recheck)if(automatic.delete(e)){
  e.classList.remove('kj-live','kj-static');
  q(':scope>canvas.kj-field',e)?.remove();
 }
 recheck.clear();
 // Stateful controls must never inherit a sampled hover or transition colour.
 const stateful='[aria-pressed],[aria-selected],[aria-expanded],[role=tab],#kjChoice form button';
 for(const e of automatic)if(!e.isConnected||!roots.includes(e.getRootNode())||e.matches(stateful))automatic.delete(e);
 for(const r of roots){
 const shadow=r.nodeType===11,sel=r===child?petSelector:shadow?'.actions .team-detail:enabled,.install,.install button,dialog[aria-label="설치 방법"] button,.openPlan,.plans .on i,button.primary,.actions .primary,button[aria-pressed=true],button[data-action=applyRoles],#actions .primary,#mobileNav button[aria-pressed=true],.meter>*,.rail button.on,.types button[aria-pressed=true],.compare.diff>.tag,[data-kj-sky="on"]':btns+','+extra;
 if(shadow&&!seen.has(r)){seen.add(r);watch(r)}
 // The analysis panel replaces its shadow children every time a plan changes.
 if(shadow&&!r.querySelector('style[data-kj-sky-style]')){
 const style=document.createElement('style');style.dataset.kjSkyStyle='';style.textContent='*{text-shadow:none!important;box-shadow:none!important}.kj-live{isolation:isolate;background-repeat:no-repeat!important;background-origin:border-box!important;background-color:#074cb3!important;background-image:radial-gradient(ellipse at 85% 17%,#009de9,transparent 55%),linear-gradient(133deg,#082b83,#075dd3 55%,#063b94)!important;background-size:var(--cw,100vw) var(--ch,100vh)!important;background-position:var(--cx,0px) var(--cy,0px)!important;color:white!important}.kj-static{position:relative!important}.kj-live>canvas.kj-field{position:absolute!important;inset:0!important;height:100%!important;width:100%!important;pointer-events:none!important;z-index:-1!important;border-radius:inherit!important;display:block!important}@media(max-width:1100px){:host(.kj-inline-plans) .plans button.pick{min-height:40px!important;max-height:44px!important;padding-block:0!important}}';style.textContent+=foldPanels;r.append(style)}
 const selected=new Set(qa(sel,r).filter(e=>!e.matches('input,img,svg,select,[data-kj-sky="off"],#kjChoice form button')));
 for(const e of qa('.kj-live',r))if(!selected.has(e)&&!automatic.has(e)){
  e.classList.remove('kj-live','kj-static');q(':scope>canvas.kj-field',e)?.remove()
 }
 if(r!==child)for(const e of qa(actions,r)){
  if(selected.has(e)||e.matches(stateful)||e.closest('#tabs,#mobileNav')||e.matches('#sanWeekToggle,#sanScope button,#sanTeamSwitch button,.san-forces button,.v3-chip,.v3-seg button,.pick button,.cats button,.admin-subnav button,.admin-nav button,.legion-tree-editor-legions button,[data-bgm-more],[data-bgm-repeat],[data-bgm-shuffle],[data-bgm-like],[data-bgm-vocals]')||e.matches('[data-kj-sky="off"]'))continue;
  if(automatic.has(e)){selected.add(e);continue}
  const stateKey=[e.className,e.ariaPressed,e.ariaExpanded,e.ariaSelected,e.disabled,e.dataset.kjSky,e.style.background].join('|');
  if(plain.get(e)===stateKey||!e.offsetWidth||!e.offsetHeight)continue;
  if(blue(e)){automatic.add(e);selected.add(e);plain.delete(e)}
  else plain.set(e,stateKey);
 }
 surfaces.push(...selected);
 }
 const visible=surfaces.filter(e=>e.offsetWidth&&e.offsetHeight);
 const next=new Set(surfaces);
 for(const e of tracked)if(!next.has(e)){resize.unobserve(e);tracked.delete(e)}
 for(const e of next)if(!tracked.has(e)){resize.observe(e);tracked.add(e)}
 const statics=visible.filter(e=>getComputedStyle(e).position==='static');
 for(const e of statics)if(!e.classList.contains('kj-static'))e.classList.add('kj-static');
 for(const e of visible){
 if(!e.classList.contains('kj-live'))e.classList.add('kj-live');
 let c=q(':scope>canvas.kj-field',e);if(!c){c=document.createElement('canvas');c.width=c.height=1;c.className='kj-field';c.setAttribute('aria-hidden','true');e.append(c);if(e.matches('.kj-meter'))fillSize.observe(c)}
 }
 ob.takeRecords();dirty=false;geometry=true;
}
// Use the padding edge for the canvas and the border edge for the CSS sky.
function origin(view){
 let left=0,top=0;
 while(view!==host&&view.frameElement){
  const frame=view.frameElement,b=frame.getBoundingClientRect();
  if(!b.width||!b.height||frame.checkVisibility?.({visibilityProperty:true,opacityProperty:true})===false)return null;
  left+=b.left+frame.clientLeft;top+=b.top+frame.clientTop;view=view.parent;
 }
 return {left,top};
}
function positionFields(){
 fields=[];
 const offsets=new Map();
 const boxes=[];
 for(const e of surfaces){
  const view=e.ownerDocument.defaultView;
  if(!view||!e.isConnected)continue;
  if(!offsets.has(view))offsets.set(view,origin(view));
  const offset=offsets.get(view),c=q(':scope>canvas.kj-field',e);
  if(!offset||!c||!e.clientWidth||!e.clientHeight||e.checkVisibility?.({visibilityProperty:true,opacityProperty:true})===false)continue;
  // An unstyled canvas would grow with every DPR-scaled backing store resize.
  if(getComputedStyle(c).position!=='absolute')continue;
  const rect=c.getBoundingClientRect();
  if(!rect.width||!rect.height||rect.bottom<=0||rect.top>=view.innerHeight||rect.right<=0||rect.left>=view.innerWidth)continue;
  const left=offset.left+rect.left,top=offset.top+rect.top;
  if(left>=host.innerWidth||top>=host.innerHeight||left+rect.width<=0||top+rect.height<=0)continue;
  const border=e.matches('#tabs,.orbShortcut,.kj-meter')?rect:e.getBoundingClientRect();
  boxes.push({e,c,left,top,w:rect.width,h:rect.height,bx:offset.left+border.left,by:offset.top+border.top});
 }
 for(const {e,c,left,top,w,h,bx,by} of boxes){
  const scale=Math.min(2,Math.max(1,host.devicePixelRatio),Math.sqrt(1500000/(w*h)));
  const width=Math.max(1,Math.round(w*scale)),height=Math.max(1,Math.round(h*scale));
  if(c.width!==width)c.width=width;if(c.height!==height)c.height=height;
  for(const [key,n] of [['--cx',-bx],['--cy',-by],['--cw',host.innerWidth],['--ch',host.innerHeight]]){
   if(e.style.getPropertyValue(key)!==n+'px')e.style.setProperty(key,n+'px');
  }
  const g=c.getContext('2d');
  if(g)fields.push({g,w,h,left,top,rx:width/w,ry:height/h});
 }
 geometry=false;
}
const host=window.frameElement&&window.parent.kjSkyClock?window.parent.kjSkyClock.host:window;
function forward(doc){
 doc.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse')return;
  const o=origin(doc.defaultView);
  if(o)host.kjSkyClock.pointer?.(event.clientX+o.left,event.clientY+o.top);
 },{passive:true,capture:true});
}
if(host!==window)forward(document);
function createClock(){
let seed=83;
const rand=()=>((seed=seed*16807%2147483647)/2147483647);
const planes=[36,26,18,10,4].map((k,i)=>({k,i,points:Array.from({length:[790,520,390,190,94][i]},()=>[rand()*640,rand()*700,(.95+i*.39)/2,.35+.5*rand()])}));
// Cache wrapped 50px bands of the 700px tile. Filtering preserves the
// original drawing order and includes the four-pixel star tips on both edges.
const bands=new WeakMap();
function candidates(points,sy,height){
 const start=((-sy-4)%700+700)%700,first=Math.floor(start/50);
 const count=1+Math.floor((start+height+8)/50)-first;
 if(count>=14)return points;
 if(!bands.has(points))bands.set(points,new Map());
 const cache=bands.get(points),key=first*14+count;
 if(!cache.has(key))cache.set(key,points.filter(p=>(Math.floor(p[1]/50)-first+14)%14<count));
 return cache.get(key);
}
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
let dx=0,dy=0,x=0,y=0,base=null;
const views=new Set();
const invalidate=()=>views.forEach(v=>v.invalidate());
addEventListener('deviceorientation',e=>{
 if(e.gamma==null||e.beta==null||reduce.matches)return;
 base??=[e.gamma,e.beta];const a=(screen.orientation?.angle||0)*Math.PI/180,u=e.gamma-base[0],v=e.beta-base[1],clamp=z=>Math.max(-1.6,Math.min(1.6,z/10));
 x=clamp(u*Math.cos(a)+v*Math.sin(a));y=clamp(v*Math.cos(a)-u*Math.sin(a));
});
reduce.addEventListener('change',invalidate);
// The meter's old opacity stops and 1.1–4.1s periods now follow the
// shared stars, including when a star crosses a window boundary.
function sparkle(phase){
 const [start,end,lo,hi]=phase<.36?[0,.36,.12,1]:phase<.75?[.36,.75,1,.36]:phase<.81?[.75,.81,.36,.7]:[.81,1,.7,.12];
 const p=(phase-start)/(end-start);
 return lo+(hi-lo)*p*p*(3-2*p);
}
const light=Float32Array.from({length:256},(_,i)=>sparkle(i/256));
let last=-100,px=0,py=0;
function paint(t){
 requestAnimationFrame(paint);
 if(document.hidden)return;
 const refreshAll=!reduce.matches&&t-last>=40;
 if(!refreshAll){
  let pending=false;
  for(const view of views)if(view.changed()){pending=true;break}
  if(!pending)return;
 }
 if(reduce.matches)px=py=0;
 if(refreshAll){
  last=t;dx+=.18*(x-dx);dy+=.18*(y-dy);
  const css=document.documentElement.style;
  px=dx+(parseFloat(css.getPropertyValue('--kj-star-x'))||0)/36;
  py=dy+(parseFloat(css.getPropertyValue('--kj-star-y'))||0)/36;
 }
 const time=reduce.matches?0:(performance.timeOrigin+last)/1000;
 for(const view of views){
  if(!view.connected()){views.delete(view);continue}
  if(!refreshAll&&!view.changed())continue;
  for(const {g,w,h,left,top,rx,ry} of view.prepare()){
  g.setTransform(rx,0,0,ry,0,0);g.clearRect(0,0,w,h);g.fillStyle='#dcfaff';
  for(const {k,i,points} of planes){
   const sx=(time*(3+k*.45))%640+px*k-left,sy=(time*(1+i*.3))%700+py*k-top;
   for(const [a,b,r,alpha] of candidates(points,sy,h)){
    const xx=((a+sx+4)%640+640)%640-4,yy=((b+sy+4)%700+700)%700-4;
    if(xx>w+4||yy>h+4)continue;
    for(let X=xx;X<w+4;X+=640)for(let Y=yy;Y<h+4;Y+=700){
     g.globalAlpha=reduce.matches||i===0?alpha:alpha*(.5+.7*light[Math.floor(256*((time/(1.1+3*a/640)+b/700)%1))]);
     g.beginPath();
     if(i<4)g.arc(X,Y,r,0,Math.PI*2);
     else for(const [u,v] of [[-4,0],[-1,-1],[0,-4],[1,-1],[4,0],[1,1],[0,4],[-1,1]])g.lineTo(X+u,Y+v);
     g.fill()
    }
   }
  }
 }
}
}
requestAnimationFrame(paint);
addEventListener('resize',invalidate);
document.addEventListener('visibilitychange',invalidate);
return {host:window,views};
}
const clock=window.kjSkyClock=host===window?createClock():host.kjSkyClock;
const view={changed:()=>dirty||geometry,connected:()=>host===window||!!window.frameElement?.isConnected,
 invalidate:mark,prepare(){if(dirty)refresh();if(geometry)positionFields();return fields}};
clock.views.add(view);
addEventListener('pagehide',()=>clock.views.delete(view));
addEventListener('pageshow',()=>{clock.views.add(view);mark()});
addEventListener('kj-slide',reposition);

})();

// Shared by the desktop pages and the web shell's same-origin views.
function installStarMotion(w) {
  const root = w.document.documentElement
  if (w.kjStarMotion) return
  w.kjStarMotion = true
  if(w.kjSkyClock&&w.kjSkyClock.host!==w)return
  const reduced = w.matchMedia('(prefers-reduced-motion: reduce)')
  let x = 0, y = 0, goalX = 0, goalY = 0, frame = 0, last = 0

  function paint() {
    root.style.setProperty('--kj-star-x', x.toFixed(2) + 'px')
    root.style.setProperty('--kj-star-y', y.toFixed(2) + 'px')
  }
  function step(now) {
    const ease = 1 - Math.exp(-Math.max(0, now - last) / 135)
    last = now
    x += (goalX - x) * ease
    y += (goalY - y) * ease
    if (Math.abs(goalX - x) + Math.abs(goalY - y) < .05) {
      x = goalX
      y = goalY
      frame = 0
    } else frame = w.requestAnimationFrame(step)
    paint()
  }
  function aim(a, b) {
    goalX = a
    goalY = b
    if (!frame && (x !== a || y !== b)) {
      last = w.performance.now()
      frame = w.requestAnimationFrame(step)
    }
  }
  function reset() {
    if (reduced.matches || w.document.hidden) {
      w.cancelAnimationFrame(frame)
      frame = x = y = goalX = goalY = 0
      paint()
    } else aim(0, 0)
  }
  const axis = (v, size) => Math.max(-1, Math.min(1, 2 * v / Math.max(1, size) - 1))
  if(w.kjSkyClock?.host===w)w.kjSkyClock.pointer=(a,b)=>{
    if(!reduced.matches)aim(30*axis(a,w.innerWidth),18*axis(b,w.innerHeight))
  }
  w.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse' || reduced.matches) return
    aim(30 * axis(e.clientX, w.innerWidth), 18 * axis(e.clientY, w.innerHeight))
  }, {capture:true, passive:true})
  root.addEventListener('pointerleave', reset)
  w.addEventListener('blur', reset)
  w.addEventListener('resize', reset)
  w.document.addEventListener('visibilitychange', reset)
  reduced.addEventListener('change', reset)
}
installStarMotion(window)
