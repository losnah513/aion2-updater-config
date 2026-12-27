(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const jobs = ArcanaApp.classService.list;
  const cache = new Map();
  const iconBase = '/app/board/icons/board_icon_';
  const skillUrls = new Map();
  function skillUrl(key) {
    if (!window.KinojoSkillFiles) return './skills/'+key+'.webp?v=2026122502';
    if (!skillUrls.has(key) && KinojoSkillFiles[key]) {
      const bytes=Uint8Array.from(atob(KinojoSkillFiles[key]),c=>c.charCodeAt(0));
      skillUrls.set(key,URL.createObjectURL(new Blob([bytes],{type:'image/webp'})));
    }
    return skillUrls.get(key);
  }
  $('grid').addEventListener('error', e => {
    const img=e.target;
    if(!img.matches('image[data-fallback]'))return;
    const fallback=img.dataset.fallback;
    delete img.dataset.fallback;
    img.parentNode.querySelector('.skillFrame')?.remove();
    img.removeAttribute('filter');
    for(const attr of ['x','y'])img.setAttribute(attr,'-16');
    for(const attr of ['width','height'])img.setAttribute(attr,'32');
    img.setAttribute('href',fallback);
  },true);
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
      const request = fetch(key==='skills'?'./skills/index.json?v=2026122502':'./data/' + key + '.json?v=2026122301').then(response => {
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
    change.focus({preventScroll:true});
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
    $('noticeClose').textContent='×';$('status').dataset.busy=String(!error);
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
  const packaged=!!window.KinojoBoardData;
  function setPreview(empty) {
    const area = $('workspace');
    area.classList.toggle('empty',empty);
    if(packaged){$('expand').hidden=$('compare').hidden=empty;return;}
    for (const panel of area.querySelectorAll(':scope > .settings, :scope > .orbSettings > .settings, :scope > .board, :scope > .boardDock')) {
      panel.inert = empty;
    }
  }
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
    ++epoch;failed=false;KJLookup.flow($('dvHero'),'');
    busy(false);
    profile = data = boards = null;identity();
    current = false;
    tab = 0;
    setPreview(true);
    $('classLabel').textContent = '미선택';
    $('points').value = '';
    $('points').disabled = true;
    $('slider').value = 0;
    $('mode').selectedIndex = 0;
    $('numbers').checked = false;
    openPanel('settingsBody');
    $('expand').hidden = $('compare').hidden = packaged;
    $('sequence').hidden = true;
    $('recommend').setAttribute('aria-pressed','false');
    $('current').setAttribute('aria-pressed','false');
    boardViews.clear();
    for (const id of ['tabs','grid','stepList','skillCount','uniqueCount','info','summary','modeHint']) $(id).replaceChildren();
    for (const [id,count] of [['skills',7],['unique',14],['common',6]]) {
      $(id).innerHTML = '<div aria-hidden="true">'+
        '<div class="line placeholder"></div>'.repeat(count)+'</div>';
    }
    for (const name of ['네자칸','지켈','바이젤','트리니엘','루미엘']) {
      const tabSlot=document.createElement('span');
      if(packaged)tabSlot.setAttribute('aria-hidden','true');
      else tabSlot.textContent=name;
      $('tabs').append(tabSlot);
    }
    message('');stage('');
  }
  async function select(job, result, request) {
    try {
      const [maps, plan, icons] = await Promise.all([load('boards'), load(job.key === 'brawler' ? 'fighter' : job.key), Promise.resolve(load('skills')).catch(()=>({}))]);
      if (request !== epoch) return;
      if (job.name !== plan.className || !valid(result,maps)) throw Error('invalid board');
      const keep=profile && profile.name===result.name && profile.server===result.server && profile.className===result.className && !current
      const draft=+ $('slider').value
      boards = maps;
      data = {...plan, skills:icons[job.name], icon:job.key === 'brawler' ? 'fighter' : job.key};
      profile = result;expires=Date.now()+86400000;identity();setTimeout(age,86400001);
      tab = 0;
      setPreview(false);
      $('points').disabled = false;
      $('classLabel').textContent = job.name;
      message('');
      $('character').value = profile.name+'['+profile.server+']';
      points(keep?draft:profile.points,!keep);
    } catch {
      if(request===epoch)throw Error('invalid board');
    }
  }
  const saved=new Map()
  let lastQuery=null,failed=false
  function stage(text,pct){
    KJLookup.flow($('dvHero'),text,pct)
    const prompt=document.querySelector('.prompt')
    if(prompt)prompt.style.visibility=text?'hidden':''
    $('compare').hidden=!!text||!profile||failed
    if(text){refresh.hidden=false;refresh.disabled=true;refresh.textContent='확인 중'}
  }
  $('search').onsubmit = async event => {
    event.preventDefault()
    const m=$('character').value.trim().match(/^([가-힣a-zA-Z0-9]{1,20})\s*\[([가-힣]{1,12})\]$/)
    if(!m)return message('캐릭터명[서버] 형식으로 입력해 주세요.',true)
    const key=m[1]+'['+m[2]+']'
    if(lastQuery===key && $('submit').disabled)return
    const same=profile && lastQuery===key
    if(!same)reset()
    lastQuery=key;failed=false
    const request=++epoch
    busy(true)
    if(!same)$('dvIdentity').textContent=m[1]
    stage('캐릭터 정보 확인 중',15)
    try{
      if(!same&&saved.has(key)){
        const previous=saved.get(key)
        await select(jobs.find(t=>t.name===previous.className),previous,request)
        if(request!==epoch)return
      }
      stage('공식 보드 5개 확인 중',36)
      const result=await window.KinojoSupabaseClientCore.invokeEdgeFunction('daevanion-lookup',
        {name:m[1],server:m[2]},{timeoutMs:60000})
      if(request!==epoch)return
      const job=jobs.find(t=>t.name===result.className)
      if(!job)throw Error('unknown class')
      stage('투자 포인트와 스킬 확인 중',73)
      await select(job,result,request)
      if(request!==epoch)return
      saved.set(key,result)
      if(saved.size>12)saved.delete(saved.keys().next().value)
      stage('추천 배치 반영 중',100)
      await new Promise(resolve=>setTimeout(resolve,360))
    }catch(e){
      if(request===epoch){
        failed=true
        if(!profile)$('dvIdentity').textContent=m[1]+' · 조회 실패'
        message(e.data?.message||'공식 정보를 확인하지 못했어요. 다시 시도해 주세요.',true)
      }
    }finally{
      if(request===epoch){
        busy(false);stage('')
        if(profile)identity()
        age()
      }
    }
  }
  function progress(name,k,n) {
    return '<div class="line"><span>'+name+'</span><b>'+Array.from({length:n},(_,i)=>'<i class="'+(k>i?'lit':'')+'"></i>').join('')+' '+k+'/'+n+'</b></div>';
  }
  // Only valid for a single character, budget, mode and numbering state.
  // Switching tabs leaves those inputs and all aggregate stats unchanged.
  const boardViews = new Map();
  function render() {
    boardViews.clear();
    if (!data) return;
    const budget = +$('slider').value, expanded = $('mode').value === '1';
    const mode = data.modes[Number(expanded)];
    const suggested = mode.picks[budget].map((j,i)=>Array.from(atob(mode.paths[i][j]),x=>x.charCodeAt(0)));
    const selected = current ? profile.active : suggested;
    const active = selected.map(arr=>new Set(arr));
    const skills = {}, stats = {}, other = {};
    let total = 0;
    $('tabs').dataset.openCounts=JSON.stringify(profile?.openCounts||{});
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
      const btn=button($('tabs'),b.name,()=>{
        if (tab===i && btn.getAttribute('aria-pressed')==='true') return;
        tab=i;
        for (const item of $('tabs').children) item.setAttribute('aria-pressed',String(item===btn));
        draw(boards[i],selected[i],suggested[i]);
      },tab===i);
      const value=document.createElement('small');
      btn.dataset.openNodes=String(active[i].size);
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
  function nodeImage(skill, grade, on, icon) {
    const fallback=window.KinojoBoardIcons?.[icon] || iconBase+icon+'.png';
    const entry=skill && data.skills?.[skill];
    const url=entry && skillUrl(entry.icon);
    if(!url)return '<image href="'+fallback+'" x="-16" y="-16" width="32" height="32"/>';
    const border=on?(grade==='Rare'?'#58e5ab':'#64b5ff'):'#53667e';
    const filter=on?'':' filter="url(#dvInactiveSkill)"';
    return '<image data-skill="'+entry.id+'" data-fallback="'+fallback+'" href="'+url+'" x="-12" y="-12" width="24" height="24"'+filter+'/>'+
      '<rect class="skillFrame" x="-12" y="-12" width="24" height="24" rx="3" fill="none" stroke="'+border+'" stroke-width="1.4" pointer-events="none"/>';
  }
  function draw(board, list, suggested) {
    hideTip();
    const previous = boardViews.get(tab);
    if (previous) {
      $('grid').replaceChildren(...previous.nodes);
      $('info').textContent=previous.caption;
      $('stepList').replaceChildren(...previous.steps);
      return;
    }
    const seq = new Map(list.map((p,i)=>[p,i+1])), open=p=>p===113||seq.has(p);
    const xy=p=>[((p-1)%15)*34+17,Math.floor((p-1)/15)*34+17];
    const info={};
    // WebKit can report a CSS filter on an SVG image without painting it.
    // Convert to luminance at 64% brightness without filtering the frame or markers.
    const row='0.136 0.458 0.046 0 0 ';
    let svg='<defs><filter id="dvInactiveSkill" color-interpolation-filters="sRGB">'+
      '<feColorMatrix type="matrix" values="'+row.repeat(3)+'0 0 0 1 0"/></filter></defs>';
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
        nodeImage(skill,q.grade,on,icon)+
        (diff?'<path d="M7 -14h8v8z" fill="'+(suggested.includes(p)?'#76f0cd':'#ff8989')+'"/>':'')+
        (number?'<text y="13">'+number+'</text>':'')+'</g>';
    }
    $('grid').innerHTML=svg;
    const add=suggested.filter(p=>!profile?.active[tab].includes(p)).length;
    const drop=profile?.active[tab].filter(p=>!suggested.includes(p)).length;
    $('info').textContent=board.name+' · '+list.length+'칸'+(profile?' · 초록 표시 추가 '+add+'칸 / 빨강 표시 해제 '+drop+'칸':'')+' · 노드에 마우스를 올리거나 터치해 보세요.';
    $('stepList').innerHTML=current?'':list.map(p=>'<li>'+info[p]+'</li>').join('');
    boardViews.set(tab,{nodes:Array.from($('grid').children),caption:$('info').textContent,steps:Array.from($('stepList').children)});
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
function installLookup(container,controls,mine,form,board=false){
 const style=document.createElement('style')
 style.textContent=`
 html body #kjChoice, html body #dvPicker, html body #lookupNotice, html body #arcanaImportDialog:not(.is-carousel){
  box-sizing:border-box!important;width:min(340px,calc(100vw - 20px))!important;max-width:340px!important;min-width:0!important;
  height:fit-content!important;max-height:calc(100dvh - 28px)!important;overflow:auto!important;scrollbar-width:none!important;
  margin:auto!important;inset:0!important;position:fixed!important;transform:none!important;padding:18px!important;
  background:#fff!important;color:#142842!important;border:0!important;border-radius:21px!important;box-shadow:0 18px 56px #071c4238!important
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
 style.textContent=style.textContent.replaceAll('html body ', 'html body:is(body,#kjPriority#kjPriority#kjPriority#kjPriority#kjPriority) ')
 document.head.append(style)
 const dialog=document.createElement('dialog'),switcher=document.createElement('button')
 dialog.id='kjChoice';dialog.setAttribute('aria-labelledby','kjChoiceTitle')
 dialog.innerHTML='<h2><span id="kjChoiceTitle">다른 캐릭터 조회</span><button type="button" class="kjX" aria-label="닫기">×</button></h2>'
 const icon=d=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="'+d+'"/></svg>'
 switcher.id='kjSwitch';switcher.type='button';switcher.setAttribute('aria-haspopup','dialog')
 switcher.innerHTML=icon('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6')+'<span>다른 캐릭터 조회</span>'
 container.append(switcher)
 controls.classList.add('kjFields');dialog.append(controls);document.body.append(dialog)
 mine.insertAdjacentHTML('afterbegin',icon('M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-2a8 5 0 0 1 16 0v2'))
 switcher.onclick=()=>{dialog.showModal();mine.focus({preventScroll:true})}
 const close=()=>dialog.close()
 dialog.querySelector('button').onclick=close
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}})
 mine.addEventListener('click',close,true)
 form.addEventListener('submit',()=>{const input=form.querySelector("input");if(!board&&!/^[가-힣a-zA-Z0-9]{1,20}\s*\[\s*[가-힣]{1,12}\s*\]$/.test(input.value.normalize("NFKC").trim()))return;input.blur();close()},true)
 for(const [el,radius] of [[dialog,21],[switcher,11],[mine,12],[form,12],[dialog.querySelector('button'),20]])el.style.setProperty('border-radius',radius+'px','important')
 return switcher
}
  const mobileBoard=!!window.KinojoBoardData;
  const top=document.createElement('div');
  top.id='kjTop';
  top.innerHTML='<div class="kjHeading"><strong>데바니온 보드</strong></div><div id="dvHero"><strong id="dvIdentity">캐릭터 미선택</strong><button type="button" id="dvSync" disabled>↻ 최신화</button></div>';
  $('workspace').before(top);
  if(mobileBoard){
    const mine=document.createElement('button');mine.id='dvMine';mine.type='button';mine.textContent='내 캐릭터 조회';lookup.prepend(mine);
    const pick=document.createElement('dialog');pick.id='dvPicker';pick.setAttribute('aria-labelledby','dvPickerTitle')
    pick.innerHTML='<h2 id="dvPickerTitle">내 캐릭터 선택<button type="button" id="dvClose">×</button></h2><div id="dvMembers" aria-live="polite"></div>';
    document.body.append(pick)
  }
  const change=installLookup(top.firstChild,lookup,$('dvMine'),$('search'),true)
  if(!packaged)$('workspace').addEventListener('click',event=>{
    if ($('workspace').classList.contains('empty') && !top.contains(event.target)) change.click();
  })
  const refresh=$('dvSync')

 // Recheck on resume and while the screen is visible. Never infer maintenance from a failed request.
 let inMaintenance=false
 async function readMaintenance(){
   if(document.hidden||readMaintenance.busy)return
   readMaintenance.busy=true
   const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),6500)
   try{
     const cfg=await window.KinojoSupabaseClientCore.ensureConfig()
     const r=await fetch(cfg.url+'/rest/v1/rpc/kj_aion_feed',{method:'POST',headers:{apikey:cfg.publishableKey,'Content-Type':'application/json'},body:'{}',signal:ac.signal})
     if(!r.ok)return
     const data=await r.json()
     if(typeof data.blocked!=='boolean'||data.blocked===inMaintenance)return
     inMaintenance=data.blocked
     identity();age()
   }catch{}finally{clearTimeout(timer);readMaintenance.busy=false}
 }
 document.addEventListener('visibilitychange',readMaintenance)
 setInterval(readMaintenance,120000)
 setTimeout(readMaintenance,0)
  function identity(){
    const row=$('dvIdentity'),p=profile
    row.replaceChildren()
    if(p){
      const job=jobs.find(j=>j.name===p.className)
      if(job){const im=new Image(36,36);im.src=job.icon;im.alt=job.name;row.append(im)}
    }
    row.append(p?.name||'캐릭터 미선택')
    change.lastElementChild.textContent=p?'다른 캐릭터 조회':'캐릭터 조회'
    refresh.disabled=true
    refresh.hidden=!inMaintenance
    refresh.textContent=inMaintenance?'점검 중':'↻ 최신화'
  }
  let expires=0
  function age(){
    refresh.hidden=!inMaintenance&&!failed&&!$('submit').disabled&&(!profile||Date.now()<expires)
    if(inMaintenance){refresh.disabled=true;refresh.textContent='점검 중';return}
    if($('submit').disabled){refresh.disabled=true;refresh.textContent='확인 중';return}
    if(failed){refresh.disabled=false;refresh.textContent='↻ 재시도';return}
    if(profile && Date.now()>=expires){refresh.disabled=false;refresh.textContent='↻ 최신화'}
  }
  document.addEventListener('visibilitychange',age)
  window.addEventListener('pageshow',age)
  refresh.onclick=()=>{if(lastQuery&&!refresh.disabled){$('character').value=lastQuery;$('search').requestSubmit()}}
  const css=document.createElement('style')
  css.textContent=`
   #kjTop{display:grid;gap:9px;padding:9px 0;box-sizing:border-box;grid-column:1/-1;min-width:0}
   #kjTop .kjHeading{display:flex;align-items:center;gap:16px;font-size:23px;font-weight:800;letter-spacing:-.06em}
   #kjTop #dvHero{display:flex;justify-content:space-between;align-items:center;box-sizing:border-box;min-width:0;height:66px;background:linear-gradient(108deg,#172f55,#225ab1);border-radius:17px!important;color:white;padding:0 16px;gap:8px}
   #dvIdentity{display:flex;align-items:center;gap:8px;font-size:clamp(19px,5.7vw,23px);font-weight:800;letter-spacing:-.05em;white-space:nowrap;overflow:hidden}
   #dvIdentity img{flex:none;object-fit:contain;width:var(--kj-icon);height:var(--kj-icon)}
   #dvSync[hidden]{display:none!important}
   #dvHero #dvSync{background:white;color:#1755b4;border-radius:11px!important;border:1px solid #ffffff45;height:39px;font-weight:700;font-size:13px;padding:0 11px;min-width:88px;flex:none}
   #dvHero #dvSync:disabled{background:#ffffff0e;color:#d4e4f8;opacity:1;cursor:default}
   html body .kinojo-page-heading.dv-heading{display:block!important;height:auto!important;padding:0!important}
   .dv-heading>:not(#kjTop){display:none!important}
   body .dv #workspace{--head:129px}
   #info{font-size:12px;line-height:1.35}
   @media(max-width:1000px){#kjTop .kjHeading{justify-content:space-between;font-size:clamp(16px,5.1vw,22px)}}
   `+(mobileBoard?`
   html body .dv #workspace{grid-template-rows:auto minmax(0,1fr) var(--bar);height:100%}
   #kjTop{grid-row:1;padding:3px 4px 1px}
   @media(max-height:550px){#kjTop{grid-template-columns:1fr 1fr;gap:10px}#kjTop #dvHero{height:42px}#dvIdentity{font-size:16px}#dvIdentity img{width:24px;height:24px}#dvHero #dvSync{min-width:0;height:30px;font-size:11px}}
   @media(max-height:550px) and (min-width:600px){html body .dv #workspace{grid-template-rows:auto minmax(0,1fr)}}
   `:'')
  css.textContent+=`
    #arcanaImportDialog.is-carousel{margin:auto!important;padding:0!important;background:transparent!important;border:none!important;overflow:visible!important}
    #arcanaImportDialog.is-carousel section{display:block!important}
    #arcanaImportDialog.is-carousel #arcanaImportList{display:grid!important;padding:0!important;gap:0!important}
    #arcanaImportDialog.is-carousel .picker-photo{object-fit:cover!important}
    #dvHero[data-flow] .kjFlow>b{right:95px}
    #dvIdentity{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #dvSync{flex:none}
    `
  document.head.append(css)
  if(mobileBoard)$('workspace').prepend(top)
  $('dvClose').setAttribute('aria-label','닫기')
  $('dvClose').textContent='×'
  $('noticeClose').setAttribute('aria-label','닫기')
  top.querySelector('#dvHero').style.setProperty('border-radius','17px','important')
  refresh.style.setProperty('border-radius','11px','important')
  if(mobileBoard){
    css.textContent+=`
    #workspace .board>.line>h2{display:none!important}
    #workspace .boardTools{width:100%;justify-content:flex-end}
    @media(max-height:550px) and (min-width:460px){
      html body .dv #workspace{grid-template-rows:auto minmax(0,1fr);grid-template-columns:minmax(125px,26%) minmax(0,1fr)}
      html body .dv #workspace>.board{grid-area:2/2}
      html body .dv #workspace .boardDock{grid-area:2/1;grid-template-columns:1fr;grid-template-rows:repeat(4,minmax(0,1fr))}
      #kjTop{grid-column:1/-1;grid-template-columns:1fr 1fr}
      #kjTop .kjHeading{font-size:15px;gap:2px}
      #kjTop #dvHero{padding:0 6px}
      #kjTop #kjSwitch{font-size:11px!important;padding:0 5px!important}
      #kjSwitch svg{display:none}
    }
    @media(max-height:550px) and (max-width:599px){#kjTop{grid-template-columns:1fr}}
    @media(max-height:550px) and (min-width:460px) and (max-width:599px){#kjTop{grid-template-columns:1fr 1fr}#kjTop #dvIdentity img{display:none}}
    `
  }
  if(!mobileBoard){
    refresh.before(boardInfo)
    css.textContent+=`
      html body .dv #workspace{--head:calc(16px + var(--height,131px));--side-top:calc(var(--kinojo-shell-top,56px) + var(--head))}
      html.kinojo-content-only body .dv #workspace{--side-top:var(--head)}
      #dvHero #info{min-height:0;color:#e1efff;font-size:12px;text-align:center;line-height:1.4;max-width:55%}
      #dvHero #info:empty{display:none}
      @media(max-width:930px){#dvHero #info{display:none}}
      @media(min-width:1001px){#kjTop{padding:5px 0;gap:6px}#kjTop .kjHeading{justify-content:space-between}}
    `
  }
  if(mobileBoard)css.textContent+='@media(max-height:265px) and (min-width:460px){html body .dv #workspace{padding-block:2px;row-gap:3px}#kjTop{padding-block:0}#kjTop #dvHero{height:34px}}'
  KJLookup.header(top,top.querySelector('.kjHeading strong'),[$('dvHero')],mobileBoard)
  const picker=$('dvPicker')
  picker.id='arcanaImportDialog'
  picker.className='arcana-class-dialog arcana-import-dialog'
  picker.setAttribute('aria-labelledby','arcanaImportTitle')
  picker.innerHTML='<section><header><h2 id="arcanaImportTitle">내 캐릭터 선택</h2><button type="button" id="arcanaImportClose" aria-label="닫기">×</button></header><p id="arcanaImportStatus" role="status"></p><div class="arcana-import-list-wrap"><div id="arcanaImportList" class="arcana-import-list"></div></div></section>'
  const token=()=>window.KinojoAuth?.getToken?.()||''
  let activeList
  const adapter={
    emblemUrl:icon=>icon,
    dialog:picker,status:$('arcanaImportStatus'),list:$('arcanaImportList'),
    getToken:token,
    invoke:(name,payload)=>window.KinojoSupabaseClientCore.invokeEdgeFunction(name,payload,{timeoutMs:20000}),
    isCurrent:r=>r===activeList&&picker.open&&r.token===token(),
    loadCharacter(r,c){
      if(!adapter.isCurrent(r))return
      picker.close()
      $('character').value=c.characterName+'['+c.serverName+']'
      $('search').requestSubmit()
    }
  }
  $('arcanaImportClose').onclick=()=>picker.close()
  picker.onclick=e=>{if(e.target===picker)picker.close()}
  window.addEventListener('kinojo:auth-changed',()=>{picker.close();if(!token()){saved.clear();lastQuery=null;reset()}})
  $('dvMine').onclick=()=>KJLookup.mine(async()=>{
    const request=activeList={token:token()},carousel=ArcanaApp.characterCarousel
    carousel.beginList(adapter,request)
    picker.showModal()
    try{
      const rows=(await carousel.members(adapter,request.token)).filter(c=>c.characterName&&c.serverName)
      if(!adapter.isCurrent(request))return
      if(rows.length)return carousel.show(adapter,request,rows)
      carousel.endList(adapter,request)
      adapter.status.textContent='연결된 캐릭터가 없어요.'
    }catch{
      if(!adapter.isCurrent(request))return
      carousel.endList(adapter,request)
      adapter.status.textContent='목록을 불러오지 못했어요. 다시 시도해 주세요.'
    }
  })
  function mountHeading(){
    const heading=document.querySelector('.kinojo-page-heading');
    if(!heading)return;
    heading.classList.add('dv-heading');
    for(const el of [$('dvMine'),$('search')])el.style.setProperty('border-radius','12px','important');
    picker.style.setProperty('border-radius','18px','important');
    heading.append(top);new ResizeObserver(()=>{const h=heading.offsetHeight+'px';if($('workspace').style.getPropertyValue('--height')!==h)$('workspace').style.setProperty('--height',h)}).observe(heading);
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
    if(mobileBoard)boardPanel.append(boardInfo);else refresh.before(boardInfo);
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
    // SVG xMidYMid meet exposes the longer axis beyond the square viewBox.
    const {width,height}=grid.getBoundingClientRect();
    const unit=half/Math.max(1,Math.min(width,height));
    const limit=(v,span)=>span>=size/2?size/2:Math.max(span,Math.min(size-span,v));
    cx=limit(x,width*unit);
    cy=limit(y,height*unit);
    grid.setAttribute('viewBox',[cx-half,cy-half,edge,edge].join(' '));
    grid.classList.toggle('pannable',scale>1);
    $('zoom').hidden=!viewer.open && scale===1;
    $('zoom').textContent=scale>1?'원위치':'2배';
    $('zoom').setAttribute('aria-pressed',String(scale>1));
  }
  new ResizeObserver(()=>{if(scale>1)setView(scale,cx,cy)}).observe(grid);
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
    if(notice.open) message('');
  };
  reset();
  if(document.body.hasAttribute('data-board-web')){
    const selector='.orbEffects,.dv .panelBody,.orbBar,.orbSettings,.orbDialog,.dv dialog,#dvMembers,#arcanaImportList,#tabs';
    const update=el=>{
      const more=el.clientHeight>0 && el.scrollHeight-el.clientHeight-el.scrollTop>1 &&
        /^(auto|scroll)$/.test(getComputedStyle(el).overflowY);
      el.toggleAttribute('data-more-below',more);
    };
    const resize=new ResizeObserver(entries=>{
      const containers=new Set();
      for(const {target} of entries){
        if(target.matches(selector))containers.add(target);
        if(target.parentElement?.matches(selector))containers.add(target.parentElement);
      }
      containers.forEach(update);
    });
    let pending=false;
    function refresh(){
      if(pending)return;
      pending=true;
      requestAnimationFrame(()=>{
        pending=false;
        resize.disconnect();
        document.querySelectorAll(selector).forEach(el=>{
          resize.observe(el);
          for(const child of el.children)resize.observe(child);
          update(el);
        });
      });
    }
    document.addEventListener('scroll',e=>{
      if(e.target.matches?.(selector))update(e.target);
    },{capture:true,passive:true});
    const changes=new MutationObserver(records=>{
      if(records.some(r=>!grid.contains(r.target)))refresh();
    });
    changes.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open']});
    window.addEventListener('resize',refresh);
    refresh();
  }
})();
