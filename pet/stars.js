// KINOJO unified star renderer, scoped to the standalone simulator.
(()=>{
// The web shell owns this same-origin frame. Offline app views keep their own renderer.
if(window.frameElement?.id==='petView'&&parent.document.body?.dataset.kinojoLayout==='pet')return;
const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)],body=document.body;
const btns='#kj-rotate i,.sky,.menu,.kj-welcome,.switch button[aria-pressed=true],.classes button[aria-pressed=true],.axes button[aria-pressed=true],.controls i:nth-child(3)';
let dirty=true,fields=[],last=0;
const mark=()=>dirty=true;
// Scroll changes geometry only. Changes inside the board SVG and lyric text
// cannot add or remove a star surface.
let geometry=true,surfaces=[];
const reposition=()=>geometry=true;
const ob=new MutationObserver(mark);
ob.observe(body,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed','hidden','open','class']})
addEventListener('resize',mark);addEventListener('scroll',reposition,true);addEventListener('transitionend',mark,true);
document.addEventListener('visibilitychange',mark);
document.fonts.ready.then(mark)
function refresh(){
 surfaces=qa(btns)
 for(const e of qa('.kj-live'))if(!e.matches(btns)){e.classList.remove('kj-live','kj-static');q(':scope>canvas.kj-field',e)?.remove()}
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
