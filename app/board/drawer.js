const dock=document.createElement('div');
dock.className='boardDock';
dock.setAttribute('role','group');
dock.setAttribute('aria-label','데바니온 세부 정보');
const shade=document.createElement('div');
shade.className='drawerShade';
const drawer=document.querySelector('.panels');
const workspace=$('workspace');
workspace.append(shade,dock);
const controls=panels.slice(0,4);
const close=()=>openPanel(null);
for(const extra of panels.slice(4)){
  const detail=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent=extra.button.textContent;
  detail.append(summary,extra.body);
  extra.body.hidden=false;
  extra.body.classList.remove('panelBody');
  extra.section.replaceChildren(detail);
  controls[0].body.append(extra.section);
}
let selected=null;
for(const p of controls){
  const label=p.button.firstChild.textContent.trim();
  p.tab=button(dock,label,()=>openPanel(selected===p?null:p.body.id));
  p.tab.setAttribute('aria-controls',p.body.id);
  p.button.setAttribute('aria-label',label+' 닫기');
  p.button.onclick=close;
  p.body.hidden=false;
}
function openPanel(id){
  const previous=selected;
  selected=controls.find(p=>p.body.id===id)||null;
  for(const p of controls){
    const active=p===selected;
    p.tab.setAttribute('aria-expanded',active);
    p.button.setAttribute('aria-expanded',active);
    if(selected)p.section.hidden=!active;
  }
  drawer.inert=!selected;
  workspace.classList.toggle('showPanel',!!selected);
  if(selected){
    selected.body.scrollTop=0;
    if(previous && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      selected.section.animate([{opacity:.45,transform:'translateY(14px)'},{opacity:1,transform:'none'}],{duration:190});
  }else if(previous)previous.tab.focus({preventScroll:true});
}
shade.onclick=close;
document.addEventListener('keydown',e=>{if(selected && e.key==='Escape')close()});
let startY;
drawer.addEventListener('touchstart',e=>{startY=e.target.closest('h2')?e.touches[0].clientY:null},{passive:true});
drawer.addEventListener('touchend',e=>{if(startY!=null && e.changedTouches[0].clientY-startY>38)close()});
