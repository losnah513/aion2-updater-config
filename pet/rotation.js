(()=>{
const q=(s,r=document)=>r.querySelector(s),qa=(s,r=document)=>[...r.querySelectorAll(s)],body=document.body;
const lock=document.createElement('dialog');lock.id='kj-rotate';lock.innerHTML='<span aria-hidden="true"><i></i></span><strong>스마트폰을 세로로 돌려 주세요</strong><p>보던 화면에서 바로 이어갈 수 있어요.</p>';lock.setAttribute('aria-label','스마트폰을 세로로 돌려 주세요');body.append(lock);
// Stack above any open input dialog. Keep its DOM and values intact.
lock.addEventListener('cancel',event=>event.preventDefault());
const mg=matchMedia('(pointer:coarse)');
let guideVisible=false,guideFrame=0,guideTimer=0;
const blocked=new Set();
function blockChild(el){
 if(el.nodeType!==1||el===lock||el.inert||el.matches('style,script,link'))return;
 blocked.add(el);el.inert=true;
}
function orientation(){
 const shortSide=Math.min(screen.width,screen.height);
 const phone=mg.matches&&shortSide<600;
 const w=document.documentElement.clientWidth;
 // Use display proportions for posture so an IME or URL bar cannot rotate the layout.
 const tall=screen.height>=screen.width;
 const mobile=mg.matches||w<1024;
 const shape=!mobile?'desktop':phone||w<600
  ? (w<=360||screen.height/screen.width>=2.28?'slim':'regular')
  : (tall?'expanded-portrait':'expanded-landscape');
 const root=document.documentElement;
 if(root.dataset.frame!==shape)root.dataset.frame=shape;
 root.classList.toggle('short-cover',mobile&&tall&&w<600&&screen.height/screen.width<=1.82);

 const show=phone&&innerWidth>innerHeight&&screen.width>=screen.height;
 if(show===guideVisible)return;
 guideVisible=show;
 document.documentElement.classList.toggle('kj-portrait',show);
 if(show){
  for(const el of body.children)blockChild(el);
  if(lock.isConnected)lock.showModal();
 }else {

  for(const el of blocked)el.inert=false;
  blocked.clear();
  lock.close();
 }
}
// Window, visual viewport and physical screen can settle in separate events.
// Batch bursts into one frame and recheck once after the final event.
function scheduleGuide(){
 if(document.hidden)return;
 orientation();
 if(!guideFrame)guideFrame=requestAnimationFrame(()=>{guideFrame=0;orientation()});
 clearTimeout(guideTimer);
 guideTimer=setTimeout(orientation,250);
}
function suspendGuide(){
 cancelAnimationFrame(guideFrame);guideFrame=0;
 clearTimeout(guideTimer);
}
document.addEventListener('cancel',e=>{if(guideVisible)e.preventDefault()},true);
orientation();
for(const event of ['resize','orientationchange','pageshow'])addEventListener(event,scheduleGuide);
screen.orientation?.addEventListener?.('change',scheduleGuide);
window.visualViewport?.addEventListener('resize',scheduleGuide);
mg.addEventListener?.('change',scheduleGuide);
document.addEventListener('visibilitychange',()=>document.hidden?suspendGuide():scheduleGuide());
addEventListener('pagehide',suspendGuide);
})();
// Each summary acts as a direction selector on landscape fold displays.
(()=>{
 const hero=document.querySelector('#hero'),tables=document.querySelector('#tables');
 let selected=0;
 function choose(index){
  selected=index;
  [...hero.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
  [...tables.children].forEach((el,i)=>el.toggleAttribute('data-off',i!==index));
 }
 const mq=matchMedia('(min-width:600px) and (max-width:1100px)');
 function update(){
  if(hero.children.length!==2){selected=0;return}
  const active=mq.matches&&['expanded-landscape','expanded-portrait'].includes(document.documentElement.dataset.frame);
  [...hero.children].forEach((el,i)=>{
   if(active){el.setAttribute('role','button');el.tabIndex=0;el.onclick=()=>choose(i);el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(i)}}}
   else{for(const a of ['aria-pressed','role','tabindex'])el.removeAttribute(a);el.onclick=el.onkeydown=null}
  });
  if(active)choose(selected);
 }
 const observer=new MutationObserver(update);
 observer.observe(hero,{childList:true});observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-frame']});mq.addEventListener('change',update);update()
})();
