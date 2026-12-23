(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const jobs = ArcanaApp.classService.list;
  const cache = new Map();
  const iconBase = 'https://assets.playnccdn.com/static-aion2/characters/img/daevanion/board_icon_';
  $('grid').addEventListener('load', e => {
    if (e.target.matches('image')) e.target.parentNode.classList.add('loaded');
  }, true);
  let epoch = 0, boards, profile, data, tab = 0, current = false;
  function load(key) {
    if(window.KinojoBoardData){
      if(!cache.has(key))cache.set(key,JSON.parse(window.KinojoBoardData[key]));
      return cache.get(key);
    }
    if (!cache.has(key)) {
      const request = fetch('./data/' + key + '.json?v=2026122301').then(response => {
        if (!response.ok) throw Error('데이터를 불러오지 못했습니다.');
        return response.json();
      }).catch(error => { cache.delete(key); throw error; });
      cache.set(key, request);
    }
    return cache.get(key);
  }
  function button(parent, label, action, pressed) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.onclick = action;
    if (pressed !== undefined) b.setAttribute('aria-pressed', String(pressed));
    parent.append(b);
    return b;
  }
  const notice=$('lookupNotice');
  function dismissNotice(){
    if ($('submit').disabled) reset();
    else message('');
    $('character').focus({preventScroll:true});
  }
  $('noticeClose').onclick=dismissNotice;
  notice.oncancel=event=>{event.preventDefault();dismissNotice()};
  function message(text, error = false) {
    $('status').textContent = text;
    if (!text) {
      if (notice.open) notice.close();
      return;
    }
    $('noticeTitle').textContent=error?'조회 안내':'캐릭터 조회 중';
    $('noticeClose').textContent=error?'확인':'취소';
    if(!notice.open) notice.showModal();
    $('noticeClose').focus({preventScroll:true});
  }
  function busy(flag) {
    $('submit').disabled = flag;
    $('submit').setAttribute('aria-busy',String(flag));
    $('workspace').setAttribute('aria-busy', String(flag));
  }
  function points(value, showCurrent = false) {
    if (!profile) return;
    const p = Math.min(837, Math.max(0, Math.trunc(Number(value) || 0)));
    $('points').value = $('slider').value = p;
    current = showCurrent;
    render();
  }
  function valid(result, maps) {
    if (result.active?.length !== 5 || !Number.isInteger(result.points) || result.points < 0 || result.points > 837) return false;
    let used = 0;
    for (let i = 0; i < maps.length; i++) {
      const arr = result.active[i];
      if (!Array.isArray(arr) || new Set(arr).size !== arr.length) return false;
      for (const p of arr) {
        const node = maps[i].nodes.find(n => n.p === p);
        if (!node?.cost) return false;
        used += node.cost;
      }
    }
    return used === result.points;
  }

  const panelButtons=document.querySelectorAll('.dv .panelToggle');
  const panels=Array.from(panelButtons,button=>({
    button,section:button.closest('section'),body:$(button.getAttribute('aria-controls'))
  }));
  function openPanel(id, animate=false) {
    const smooth=animate && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    // Measure both layouts before starting either transition, including interrupted clicks.
    const starts=panels.map(p=>p.section.getBoundingClientRect().height);
    for(const p of panels){
      p.motion?.cancel();
      p.motion=null;
      const open=p.body.id===id;
      p.button.setAttribute('aria-expanded',String(open));
      p.body.hidden=p.body.inert=!open;
      if(open)p.body.scrollTop=0;
    }
    if(!smooth)return;
    const ends=panels.map(p=>p.section.getBoundingClientRect().height);
    panels.forEach((p,i)=>{
      if(Math.abs(starts[i]-ends[i])<1)return;
      p.body.hidden=false;
      const frames=[starts[i],ends[i]].map(h=>({height:h+'px',flexShrink:0,overflow:'hidden'}));
      const motion=p.motion=p.section.animate(frames,{duration:290,easing:'cubic-bezier(.25,.8,.25,1)'});
      motion.onfinish=()=>{
        if(p.motion!==motion)return;
        p.body.hidden=p.body.inert;
        p.motion=null;
      };
    });
  }
  for(const button of panelButtons){
    button.onclick=()=>openPanel(button.getAttribute('aria-expanded')==='true' ? null : button.getAttribute('aria-controls'),true);
  }
  function reset() {
    resetView();
    ++epoch;
    busy(false);
    profile = data = boards = null;
    current = false;
    tab = 0;
    $('workspace').classList.add('empty');
    $('classLabel').textContent = '미선택';
    $('points').value = '';
    $('points').disabled = true;
    $('slider').value = 0;
    $('mode').selectedIndex = 0;
    $('numbers').checked = false;
    openPanel('settingsBody');
    $('expand').hidden = $('compare').hidden = $('sequence').hidden = true;
    for (const id of ['tabs','grid','stepList','skillCount','uniqueCount','info','summary','modeHint']) $(id).replaceChildren();
    for (const [id,count] of [['skills',7],['unique',14],['common',6]]) {
      $(id).innerHTML = '<div aria-hidden="true">'+
        '<div class="line placeholder"></div>'.repeat(count)+'</div>';
    }
    for (let i=0;i<5;i++) {
      const tabSlot=document.createElement('span');
      tabSlot.setAttribute('aria-hidden','true');
      $('tabs').append(tabSlot);
    }
    message('');
  }
  async function select(job, result, request) {
    try {
      const [maps, plan] = await Promise.all([load('boards'), load(job.key === 'brawler' ? 'fighter' : job.key)]);
      if (request !== epoch) return;
      if (job.name !== plan.className || !valid(result,maps)) throw Error('invalid board');
      boards = maps;
      data = {...plan, icon:job.key === 'brawler' ? 'fighter' : job.key};
      profile = result;
      tab = 0;
      $('workspace').classList.remove('empty');
      $('points').disabled = false;
      $('expand').hidden = $('compare').hidden = false;
      $('classLabel').textContent = job.name;
      message('');
      $('character').value = profile.name+'['+profile.server+']';
      points(profile.points, true);
    } catch {
      if (request === epoch) message('보드 데이터를 확인하지 못했습니다. 새로고침 후 다시 시도해 주세요.',true);
    }
  }
  $('search').onsubmit = async event => {
    event.preventDefault();
    reset();
    const m = $('character').value.trim().match(/^([가-힣a-zA-Z0-9]{1,20})\s*\[([가-힣]{1,12})\]$/);
    if (!m) return message('캐릭터명[서버] 형식으로 입력해 주세요. 예) 키노조[지켈]',true);
    const request = ++epoch;
    busy(true);
    message('공식 캐릭터 정보와 공용 보드 5개를 확인하고 있습니다.');
    try {
      const result = await window.KinojoSupabaseClientCore.invokeEdgeFunction('daevanion-lookup',
        {name:m[1],server:m[2]}, {timeoutMs:60000});
      if (request !== epoch) return;
      const job = jobs.find(t=>t.name===result.className);
      if (!job) throw Error('unknown class');
      await select(job,result,request);
    } catch (e) {
      if (request === epoch) message((e.data?.message || '조회하지 못했습니다. 잠시 후 다시 시도해 주세요.'),true);
    } finally {
      if (request === epoch) busy(false);
    }
  };
  function progress(name,k,n) {
    return '<div class="line"><span>'+name+'</span><b>'+Array.from({length:n},(_,i)=>'<i class="'+(k>i?'lit':'')+'"></i>').join('')+' '+k+'/'+n+'</b></div>';
  }
  function render() {
    if (!data) return;
    const budget = +$('slider').value, expanded = $('mode').value === '1';
    const mode = data.modes[Number(expanded)];
    const suggested = mode.picks[budget].map((j,i)=>Array.from(atob(mode.paths[i][j]),x=>x.charCodeAt(0)));
    const selected = current ? profile.active : suggested;
    const active = selected.map(arr=>new Set(arr));
    const skills = {}, stats = {}, other = {};
    let total = 0;
    $('tabs').replaceChildren();
    boards.forEach((b,i)=>{
      let cost = 0;
      for (const q of b.nodes) {
        const on = Number(active[i].has(q.p)), skill = data.labels[i][q.p];
        cost += q.cost * on;
        if (skill) skills[skill] = (skills[skill] || 0) + on;
        if (q.grade==='Unique') {
          const label = q.label.split(' +')[0];
          const v = stats[label] ??= {max:0,count:0};
          v.max++; v.count+=on;
        }
        if (q.grade==='Common') other[q.label]=(other[q.label]||0)+on;
      }
      total+=cost;
      const btn=button($('tabs'),b.name,()=>{tab=i;render()},tab===i);
      const value=document.createElement('small');
      value.textContent=cost+'P';btn.append(value);
    });
    $('summary').textContent=(current?'현재 ':'추천 ')+total+'P / '+(current?profile.points:budget)+'P';
    $('modeHint').textContent=expanded?'핵심 스킬과 유일 노드에 더해 차순위 스킬도 확보합니다.':'핵심 스킬과 유일 노드를 먼저 열고 일반 능력치를 최적화합니다.';
    $('current').setAttribute('aria-pressed',String(current));
    $('recommend').setAttribute('aria-pressed',String(!current));
    $('sequence').hidden=current;
    if(current && !$('steps').hidden)openPanel('settingsBody');
    $('numbers').disabled=current;
    $('skillCount').textContent=data.core.reduce((s,k)=>s+skills[k],0)+' / '+data.core.length*4;
    $('skills').innerHTML=
      '<div class="coreRows">'+data.core.map(k=>progress(k,skills[k],4)).join('')+'</div>'+
      '<details><summary>그 외 스킬</summary>'+Object.keys(skills).filter(k=>!data.core.includes(k)).map(k=>progress(k,skills[k],4)).join('')+'</details>';
    $('uniqueCount').textContent=Object.values(stats).reduce((s,k)=>s+k.count,0)+' / 40';
    $('unique').innerHTML=
      Object.entries(stats).map(([k,v])=>progress(k,v.count,v.max)).join('');
    $('common').innerHTML=data.stats.map(k=>{
      const [name,unit]=k.split(' +');
      return '<div class="line"><span>'+name+' <small>'+other[k]+'칸</small></span><b>+'+(other[k]*Number(unit)).toLocaleString('ko-KR')+'</b></div>';
    }).join('');
    draw(boards[tab], selected[tab],suggested[tab]);
  }
  function draw(board, list, suggested) {
    hideTip();
    const seq = new Map(list.map((p,i)=>[p,i+1])), open=p=>p===113||seq.has(p);
    const xy=p=>[((p-1)%15)*34+17,Math.floor((p-1)/15)*34+17];
    const info={};
    let svg='';
    for (const [a,b] of board.links) {
      const lit=open(a)&&open(b);
      svg+='<path d="M'+xy(a)+' L'+xy(b)+'" stroke="'+(lit?'#99bef1':'#344762')+'" stroke-width="'+(lit?3:2)+'"/>';
    }
    for (const q of board.nodes) {
      const p=q.p, skill=data.labels[tab][p], core=data.core.includes(skill);
      const name=skill?skill+' +1':q.label, on=open(p);
      const diff=profile&&p!==113&&profile.active[tab].includes(p)!==suggested.includes(p);
      const text=[name,Math.ceil(p/15)+'행 '+((p-1)%15+1)+'열',q.cost+'P',p===113?'시작':on?'활성':'비활성',
        core?'핵심 스킬':'',diff?suggested.includes(p)?'추가 추천':'해제 추천':''].filter(Boolean).join(' · ');
      info[p]=text;
      const number=!current&&$('numbers').checked&&on?seq.get(p):'';
      const icon=p===113?'start_'+data.icon:q.grade.toLowerCase()+(on?'_open':'');
      svg+='<g class="'+q.grade+(on?' active':'')+'" data-cell="'+p+'" tabindex="0" role="button" aria-label="'+text+'" transform="translate('+xy(p)+')">'+
        '<circle r="16" fill="transparent"/>'+(core?'<circle r="15" fill="none" stroke="currentColor"/>':'')+
        '<circle class="dot" r="'+(q.grade==='Common'?8:12)+'"/>'+
        '<image href="'+(window.KinojoBoardIcons?.[icon] || iconBase+icon+'.png')+'" x="-16" y="-16" width="32" height="32"/>'+
        (diff?'<path d="M7 -14h8v8z" fill="'+(suggested.includes(p)?'#76f0cd':'#ff8989')+'"/>':'')+
        (number?'<text y="13">'+number+'</text>':'')+'</g>';
    }
    $('grid').innerHTML=svg;
    const add=suggested.filter(p=>!profile?.active[tab].includes(p)).length;
    const drop=profile?.active[tab].filter(p=>!suggested.includes(p)).length;
    $('info').textContent=board.name+' · '+list.length+'칸'+(profile?' · 초록 표시 추가 '+add+'칸 / 빨강 표시 해제 '+drop+'칸':'')+' · 노드에 마우스를 올리거나 터치해 보세요.';
    $('stepList').innerHTML=current?'':list.map(p=>'<li>'+info[p]+'</li>').join('');
  }
  const viewer=$('viewer'), boardPanel=document.querySelector('.dv .board');
  // Keep the reference while the panel is detached from the document.
  const boardInfo=$('info');
  const spacer=document.createElement('div');
  spacer.className='board';
  spacer.setAttribute('aria-hidden','true');
  const frame=window.frameElement;
  let restoreFrame;
  const lookup=$('search').parentElement;
  const picker=$('dvPicker'), members=$('dvMembers');
  let listRequest=0;
  const token=()=>window.KinojoAuth?.getToken?.() || '';
  $('dvClose').onclick=()=>picker.close();
  picker.onclose=()=>{ ++listRequest; members.replaceChildren(); };
  window.addEventListener('kinojo:auth-changed',()=>picker.close());
  $('dvMine').onclick=async()=>{
    const sessionToken=token();
    if(!sessionToken){
      window.KinojoAuth.openLoginModal('로그인하면 내 캐릭터를 선택할 수 있어요.');
      return;
    }
    const request=++listRequest;
    const current=()=>request===listRequest && picker.open && sessionToken===token();
    members.textContent='캐릭터 목록을 불러오는 중입니다.';
    picker.showModal();
    try{
      const result=await window.KinojoSupabaseClientCore.invokeEdgeFunction('kinojo-member-profile',
        {action:'characters',sessionToken},{timeoutMs:20000});
      if(!current())return;
      if(!result?.ok || !Array.isArray(result.characters))throw new Error();
      const rows=result.characters.filter(c=>c.characterName && c.serverName)
        .sort((a,b)=>(Number(b.displayCombatPower)||0)-(Number(a.displayCombatPower)||0));
      members.textContent=rows.length?'':'등록된 캐릭터가 없습니다.';
      for(const c of rows){
        const button=document.createElement('button');
        button.type='button';
        const name=c.characterName+'['+c.serverName+']';
        const job=jobs.find(j=>j.name===c.className);
        if(job){
          const icon=new Image(21,21);
          icon.alt=job.name;
          icon.src=job.icon;
          button.append(icon);
        }
        button.append(name);
        button.onclick=()=>{
          if(!current())return;
          picker.close();
          $('character').value=name;
          $('search').requestSubmit();
        };
        members.append(button);
      }
    }catch{
      if(current())members.textContent='캐릭터 목록을 불러오지 못했어요. 잠시 후 다시 조회해 주세요.';
    }
  };
  function mountHeading(){
    const heading=document.querySelector('.kinojo-page-heading');
    if(!heading)return;
    heading.classList.add('dv-heading');
    for(const el of [$('dvMine'),$('search')])el.style.setProperty('border-radius','12px','important');
    picker.style.setProperty('border-radius','18px','important');
    heading.append($('info'),lookup);
    // The shared music shell normally mirrors text and buttons only. Keep the
    // real input in this document so Enter, validation and focus still work.
    if(!frame?.hasAttribute('data-kinojo-content'))return;
    const hostBar=frame.ownerDocument.querySelector('body.kinojo-content-host > [data-persistent-bar]');
    if(!hostBar)return;
    heading.removeAttribute('data-shell-source');
    const visibility=hostBar.style.visibility;
    hostBar.style.visibility='hidden';
    frame.style.setProperty('--frame-start','var(--kinojo-shell-top)');
    window.addEventListener('pagehide',()=>{
      hostBar.style.visibility=visibility;
      frame.style.removeProperty('--frame-start');
    },{once:true});
  }
  document.addEventListener('DOMContentLoaded',mountHeading,{once:true});
  $('expand').onclick=()=>{
    if (!profile || viewer.open) return;
    lastTap=null;
    hideTip();
    spacer.style.height=boardPanel.getBoundingClientRect().height+'px';
    boardPanel.replaceWith(spacer);
    boardPanel.append(boardInfo);
    viewer.append(boardPanel);
    // Persistent music navigation reserves space outside its content frame.
    if(frame?.classList.contains('kinojo-bgm-page')){
      const previous=frame.getAttribute('style');
      restoreFrame=()=>previous===null?frame.removeAttribute('style'):frame.setAttribute('style',previous);
      frame.style.setProperty('top','0','important');
      frame.style.setProperty('height','100dvh','important');
      frame.style.setProperty('z-index','2147483647','important');
    }
    $('zoom').hidden=false;
    viewer.showModal();
    viewer.scrollTop=0;
    $('collapse').focus({preventScroll:true});
  };
  function closeViewer(){
    if(!viewer.open)return;
    resetView();
    viewer.close();
    spacer.replaceWith(boardPanel);
    lookup.before(boardInfo);
    $('zoom').hidden=true;
    restoreFrame?.();
    restoreFrame=null;
    $('expand').focus({preventScroll:true});
  }
  $('collapse').onclick=closeViewer;
  viewer.oncancel=e=>{e.preventDefault();closeViewer()};
  viewer.onclick=e=>{if(e.target===viewer)closeViewer()};
  window.addEventListener('pagehide',closeViewer);
  const grid=$('grid'), tip=$('nodeTip');
  let inspected=null, anchor;
  // Keep the SVG layout fixed. Pan in board coordinates so rotation preserves focus.
  const pointers=new Map();
  const size=grid.viewBox.baseVal.width;
  let scale=1, cx=size/2, cy=size/2, gesture, moved=false, lastTap;
  function setView(next,x,y){
    lastTap=null;
    hideTip();
    scale=next;
    const edge=size/scale, half=edge/2;
    const limit=v=>Math.max(half,Math.min(size-half,v));
    cx=limit(x);
    cy=limit(y);
    grid.setAttribute('viewBox',[cx-half,cy-half,edge,edge].join(' '));
    grid.classList.toggle('pannable',scale>1);
    $('zoom').hidden=!viewer.open && scale===1;
    $('zoom').textContent=scale>1?'원위치':'2배';
    $('zoom').setAttribute('aria-pressed',String(scale>1));
  }
  function resetView(){
    pointers.clear();
    grid.classList.remove('dragging');
    lastTap=null;
    setView(1,size/2,size/2);
  }
  function point(e){
    const r=grid.getBoundingClientRect(), unit=size/Math.min(r.width,r.height);
    return {x:(e.clientX-r.left-r.width/2)*unit,y:(e.clientY-r.top-r.height/2)*unit};
  }
  function toggleView(p){
    if(scale>1)resetView();
    else setView(2,cx+p.x/2,cy+p.y/2);
  }
  $('zoom').onclick=()=>toggleView({x:0,y:0});
  grid.addEventListener('wheel',e=>{
    if(!profile || !e.deltaY)return;
    const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?grid.clientHeight:1);
    const next=Math.max(1,Math.min(4,scale*Math.exp(-delta*.002)));
    if(scale===1 && next===1 && !viewer.open)return;
    e.preventDefault();
    const p=point(e), factor=1/scale-1/next;
    setView(next,cx+p.x*factor,cy+p.y*factor);
  },{passive:false});
  function measure(){
    const [a,b=a]=pointers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(b.x-a.x,b.y-a.y)||1};
  }
  function rebase(){
    if(pointers.size)gesture={...measure(),cx,cy,scale};
  }
  grid.addEventListener('pointerdown',e=>{
    if(!profile || e.button!==0 || pointers.size>=2)return;
    if(!pointers.size)moved=false;
    else {moved=true;lastTap=null;hideTip()}
    pointers.set(e.pointerId,point(e));
    e.target.setPointerCapture(e.pointerId);
    rebase();
  });
  grid.addEventListener('pointermove',e=>{
    if(!pointers.has(e.pointerId))return;
    pointers.set(e.pointerId,point(e));
    const p=measure(),g=gesture;
    if(!moved && Math.hypot(p.x-g.x,p.y-g.y)<5)return;
    moved=true;
    lastTap=null;
    const next=Math.max(1,Math.min(4,g.scale*p.d/g.d));
    grid.classList.toggle('dragging',next>1);
    setView(next,g.cx+g.x/g.scale-p.x/next,g.cy+g.y/g.scale-p.y/next);
  });
  function release(e){
    if(!pointers.delete(e.pointerId))return;
    if(pointers.size)rebase();
    else grid.classList.remove('dragging');
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])grid.addEventListener(event,release);
  grid.addEventListener('click',e=>{
    if(!e.detail || !profile)return;
    if(moved){e.stopImmediatePropagation();return}
    const time=performance.now();
    if(lastTap && lastTap.cell===cell(e) && time-lastTap.time<350 && Math.hypot(e.clientX-lastTap.x,e.clientY-lastTap.y)<18){
      e.stopImmediatePropagation();
      lastTap=null;
      toggleView(point(e));
    }else lastTap={time,x:e.clientX,y:e.clientY,cell:cell(e)};
  },true);

  function hideTip(){
    if(!inspected)return;
    inspected.removeAttribute('aria-describedby');
    inspected=null;
    tip.hidden=true;
  }
  function showTip(node){
    if(!node || node===inspected)return;
    hideTip();
    inspected=node;
    const [title,...details]=node.getAttribute('aria-label').split(' · ');
    tip.firstElementChild.textContent=title;
    tip.lastElementChild.textContent=details.join(' · ');
    node.setAttribute('aria-describedby',tip.id);
    tip.hidden=false;
    const rect=node.getBoundingClientRect(), area=grid.parentElement.getBoundingClientRect();
    anchor=rect;
    const margin=8, width=tip.offsetWidth, height=tip.offsetHeight;
    const right=document.documentElement.clientWidth-margin;
    // Keep the card clear of the fixed site header and music player.
    const inset=viewer.open || window.KinojoBoardData || frame?.classList.contains('kinojo-bgm-page') ? margin : 64;
    const top=Math.max(inset,area.top), bottom=Math.min(window.innerHeight-inset,area.bottom);
    let x=rect.right+margin, y=(rect.top+rect.bottom-height)/2;
    if(x+width>right){
      x=rect.left-margin-width;
      if(x<margin){
        x=(rect.left+rect.right-width)/2;
        y=rect.top-margin-height>=top?rect.top-margin-height:rect.bottom+margin;
      }
    }
    tip.style.left=Math.max(margin,Math.min(x,right-width))+'px';
    tip.style.top=Math.max(top,Math.min(y,bottom-height))+'px';
  }
  const cell=e=>e.target.closest('g[data-cell]');
  grid.addEventListener('pointerover',e=>{
    if(!pointers.size && e.pointerType!=='touch')showTip(cell(e));
  });
  grid.addEventListener('pointerout',e=>{
    if(e.pointerType!=='touch' && inspected && !inspected.contains(e.relatedTarget))hideTip();
  });
  grid.addEventListener('click',e=>showTip(cell(e)));
  grid.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))showTip(cell(e))});
  grid.addEventListener('focusout',hideTip);
  grid.addEventListener('keydown',e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();showTip(cell(e))}
  });
  document.addEventListener('pointerdown',e=>{if(inspected && !inspected.contains(e.target))hideTip()},true);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && inspected){e.preventDefault();hideTip()}
  });
  document.addEventListener('scroll',()=>{
    if(!inspected)return;
    const rect=inspected.getBoundingClientRect();
    if(rect.top!==anchor.top || rect.left!==anchor.left)hideTip();
  },true);
  window.addEventListener('resize',hideTip);
  for(const p of [200,400,600,837])button($('quick'),p+'P',()=>points(p));
  $('points').oninput=()=>{if($('points').value!=='')points($('points').value)};
  $('points').onchange=()=>points($('points').value);
  $('slider').oninput=()=>points($('slider').value);
  $('mode').onchange=()=>{current=false;render()};
  $('numbers').onchange=render;
  $('recommend').onclick=()=>{current=false;render()};
  $('current').onclick=()=>{current=true;render()};
  $('character').oninput=()=>{
    if(profile || $('submit').disabled) reset();
    else if(notice.open) message('');
  };
  reset();
})();
