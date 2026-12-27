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
const btns='#drawerToggleBtn,#tabs>button[data-lit],#kinojoCodeRequestLookupBtn,.bell.on,.hero .tag,#app .chip.on,#app .tones button.on,nav button.on .tabIcon,#dvMine,#arcanaImportOpen,#app button.blue,.kj-welcome,.arcana-character-entry,#dvHero:not([data-flow]),#dvHero .kjFlow>i,.kj-more,.bgm-sky,[data-bgm-play],[data-bgm-repeat]:is([data-mode=one],[data-mode=all]),[data-bgm-more][aria-expanded=true],#kj-rotate i,#kjLogin,.kinojo-login-submit,.v3-thumb,.v3-go,.v3-chip[aria-pressed=true],.v3-seg button[aria-pressed=true],.primary,button.orbActive,.orbShortcut,.orbSwitch button[aria-pressed=true],.arcana-btn-primary,.kj-refresh-hero,.kj-refresh-track span,.kinojo-page-filter[open]>summary,#sanScope button[aria-pressed=true],#sanTeamSwitch button[aria-pressed=true],.san-forces button[aria-pressed=true],#sanctuaryManagementAddTeam,#hofMyRankingLoginBtn,.hof-table-actions .v3-btn,.kinojo-drawer-nav a.active,.admin-btn.primary,.admin-nav button.active,.admin-top-subnav button.active,.arcana-choice[aria-pressed=true],.arcana-tab.is-active,.arcana-tab.active,.kj-analysis-button,.kj-welcome button.primary,#kjChoice .kjFields>button:first-child,.kj-refresh-line>i,.orbDialog button[aria-pressed=true],.mobile-bottom-nav a.is-active,button[data-bgm-shuffle][aria-pressed=true],button[data-bgm-vocals][aria-pressed=false],button[data-bgm-like][aria-pressed=true]';
let dirty=true,fields=[],last=0;
const mark=()=>dirty=true;
// Scroll changes geometry only. Changes inside the board SVG and lyric text
// cannot add or remove a star surface.
let geometry=true,surfaces=[];
const reposition=()=>geometry=true;
const ob=new MutationObserver(records=>{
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
 if(!dirty && records.some(r=>!r.target.closest?.('#grid, .bgm-meter, .kinojo-bgm-lyrics')))mark();
}),watched=new WeakSet;
function watch(root){if(!watched.has(root)){watched.add(root);ob.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['data-lit','hidden','aria-pressed','class','open','data-flow','aria-expanded','data-mode']})}}
watch(body);addEventListener('resize',mark);addEventListener('scroll',reposition,true);addEventListener('transitionend',mark,true);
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
const seen=new WeakSet;
function refresh(){
 title();surfaces=[];
 const panel=q('.kinojo-home-bgm .kj-more');
 if(panel && !seen.has(panel)){
  seen.add(panel);
  new ResizeObserver(()=>{
   const lyrics=q('.kinojo-bgm-lyrics');
   if(lyrics && panel.offsetHeight)lyrics.style.setProperty('--options-height',panel.offsetHeight+'px');
  }).observe(panel);
 }
 for(const e of qa('[style*="drop-shadow"]'))if(e.style.filter.includes("drop-shadow("))e.style.setProperty("filter","none","important");
 const roots=[document,...qa('#kjLoadout,[data-fixed-roster],[data-sanctuary-team] *').map(e=>e.shadowRoot).filter(Boolean)];
 for(const r of roots){
 const shadow=r!==document,sel=shadow?'button.primary,.actions .primary,button[aria-pressed=true],button[data-action=applyRoles],#actions .primary,#mobileNav button[aria-pressed=true],.meter>*,.rail button.on,.types button[aria-pressed=true],.compare.diff>.tag':btns;
 if(shadow&&!seen.has(r)){seen.add(r);watch(r);const style=document.createElement('style');style.textContent='*{text-shadow:none!important;box-shadow:none!important}.kj-live{isolation:isolate;color:white!important;background:linear-gradient(133deg,#082b83,#075dd3 55%,#063b94)!important}.kj-static{position:relative!important}.kj-field{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;z-index:-1!important;pointer-events:none;border-radius:inherit}';r.append(style)}
 for(const e of qa('.kj-live',r))if(!e.matches(sel)){e.classList.remove('kj-live','kj-static');q(':scope>canvas.kj-field',e)?.remove()}
 for(const e of qa(sel,r)){
 if(!e.matches('input,img,svg,select'))surfaces.push(e);
 }
 }
 const visible=surfaces.filter(e=>e.offsetWidth&&e.offsetHeight);
 const statics=visible.filter(e=>getComputedStyle(e).position==='static');
 for(const e of statics)e.classList.add('kj-static');
 for(const e of visible){

 if(!e.classList.contains('kj-live'))e.classList.add('kj-live');
 let c=q(':scope>canvas.kj-field',e);if(!c){c=document.createElement('canvas');c.className='kj-field';c.setAttribute('aria-hidden','true');e.append(c)}
 }
 ob.takeRecords();dirty=false;geometry=true;
}
function positionFields(){
 fields=[];
 const boxes=surfaces.map(e=>({e,rect:e.getBoundingClientRect(),w:e.clientWidth,h:e.clientHeight}));
 for(const {e,rect,w,h} of boxes){
 const c=q(':scope>canvas.kj-field',e);
 if(!c)continue;
 if(!w||!h||rect.bottom<0||rect.top>innerHeight||rect.right<0||rect.left>innerWidth)continue;
 if(c.width!==w*2)c.width=w*2;if(c.height!==h*2)c.height=h*2;
 e.style.setProperty('--cx',-rect.left+'px');e.style.setProperty('--cy',-rect.top+'px');
 fields.push({g:c.getContext('2d'),w,h,left:rect.left,top:rect.top});
 }
 geometry=false;
}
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
const invalidate=mark;
addEventListener('deviceorientation',e=>{
 if(e.gamma==null||e.beta==null||reduce.matches)return;
 base??=[e.gamma,e.beta];const a=(screen.orientation?.angle||0)*Math.PI/180,u=e.gamma-base[0],v=e.beta-base[1],clamp=z=>Math.max(-1.6,Math.min(1.6,z/10));
 x=clamp(u*Math.cos(a)+v*Math.sin(a));y=clamp(v*Math.cos(a)-u*Math.sin(a));
});
reduce.addEventListener('change',invalidate);
function paint(t){
 requestAnimationFrame(paint);
 if(document.hidden||(!dirty&&!geometry&&(reduce.matches||t-last<40)))return;
 if(dirty)refresh();
 if(geometry)positionFields();
 last=t;
 dx+=.18*(x-dx);dy+=.18*(y-dy);
 const time=reduce.matches?0:(performance.timeOrigin+t)/1000;
 const css=getComputedStyle(document.documentElement),px=reduce.matches?0:dx+(parseFloat(css.getPropertyValue('--kj-star-x'))||0)/36,py=reduce.matches?0:dy+(parseFloat(css.getPropertyValue('--kj-star-y'))||0)/36;
 for(const {g,w,h,left,top} of fields){
  g.setTransform(2,0,0,2,0,0);g.clearRect(0,0,w,h);g.fillStyle='#dcfaff';
  for(const {k,i,points} of planes){
   const sx=(time*(3+k*.45))%640+px*k-left,sy=(time*(1+i*.3))%700+py*k-top;
   for(const [a,b,r,alpha] of candidates(points,sy,h)){
    const xx=((a+sx+4)%640+640)%640-4,yy=((b+sy+4)%700+700)%700-4;
    if(xx>w+4||yy>h+4)continue;
    for(let X=xx;X<w+4;X+=640)for(let Y=yy;Y<h+4;Y+=700){
     g.globalAlpha=alpha;g.beginPath();
     if(i<4)g.arc(X,Y,r,0,Math.PI*2);
     else for(const [u,v] of [[-4,0],[-1,-1],[0,-4],[1,-1],[4,0],[1,1],[0,4],[-1,1]])g.lineTo(X+u,Y+v);
     g.fill()
    }
   }
  }
 }
}
paint(0);
})();

// Shared by the desktop pages and the web shell's same-origin views.
function installStarMotion(w) {
  const root = w.document.documentElement
  if (w.kjStarMotion) return
  w.kjStarMotion = true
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
