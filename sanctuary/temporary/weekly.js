window.KinojoMountWeekly=(root,api,signal)=>{
const chevron='<svg aria-hidden="true" viewBox="0 0 24 24" class="chevron"><path d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z"/></svg>'
const routeIcon='<svg aria-hidden="true" viewBox="0 0 16 16" class="routeIcon"><path d="M3 2Q3 1 4 1.5L14 7.5Q14.8 8 14 8.5L4 14.5Q3 15 3 14Z"/></svg>'
const routeLabel=v=>'<span class="route">'+v.replace('→',routeIcon)+'</span>'
const $=id=>root.getElementById(id),modal=$('modal'),result=$('result'),range=n=>Array.from({length:n},(_,i)=>i)
const jobs='수호성 검성 치유성 호법성 마도성 궁성 살성 정령성 권성'.split(' '),icons='templar gladiator cleric chanter sorcerer ranger assassin elementalist fighter'.split(' ')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const image=c=>!icons[c]?"":'<img src="/assets/images/classes/class_icon_'+icons[c]+'.png" alt="'+jobs[c]+'" title="'+jobs[c]+'">'
const fmt=p=>p>=1e6?(p/1e6).toFixed(3)+'M':(p/1000).toFixed(1)+'K'
let n=1,raw={},data={},locked={},team=null,active=api.active||0,busy=false,adding=false,ticket=0,toastTimer
const key=(r,c)=>r+'-'+c, cols=()=>range(n), keys=()=>range(api.rows||10).flatMap(r=>cols().map(c=>key(r,c)))
const count=()=>keys().filter(k=>+k.split('-')[1]<n&&data[k]).length
function toast(t){let el=$('toast');(modal.open?modal:root).append(el);el.textContent=t;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.textContent='',2600)}
const today=new Set()
function start(add=false){
 today.clear()
 adding=add;raw=add?{...team.raw}:{};data=add?{...team.data}:{};locked={...data};busy=false;ticket++
 if(!add)n=1
 root.append($('toast'));$('toast').textContent=''
 firstAlt=1;invalid.clear();modal.className='wizard';modal.removeAttribute('style')
 modal.innerHTML='<div id="above"></div><div id="focusStep"></div><div id="below"></div>'
 if(!add)showType()
 modal.showModal();api.lock(true);if(add)enterGrid()
}
modal.onclose=()=>{api.lock(false);if(!team){ticket++;host.close();return}ticket++;if(team){n=team.size;data=team.data;}root.append($('toast'));$('toast').textContent=''}
let firstAlt=1,invalid=new Set()
const closeX='<button class="close" aria-label="닫기" data-action="close">×</button>'
function slide(stage,top,center,bottom=''){
 const prev=modal.open?$('focusStep').getBoundingClientRect():null
 modal.dataset.stage=stage
 $('above').innerHTML=top
 $('focusStep').innerHTML=center
 $('below').innerHTML=bottom
 if(stage==='grid')draw()
 if(prev&&top&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  const card=$('above'),rect=card.getBoundingClientRect()
  const settings={duration:350,easing:'cubic-bezier(.22,.74,.24,1)'}
  card.animate([{transform:'translateY('+(prev.top+prev.height/2-rect.top-rect.height/2)+'px)',opacity:.5},{transform:'none',opacity:1}],settings)
  $('focusStep').animate([{transform:'translateY(65px)',opacity:0},{transform:'none',opacity:1}],settings)
 }
}
function showType(){
 modal.style.removeProperty('width')
 slide('type','',`<section class="panel" id="type"><div class="spread"><h3><span class="step">1</span>팀 유형 선택</h3>${closeX}</div><div class="choices">
 <button data-action="fixed">고정팀 생성<small>매주 함께하는 팀</small></button>
 <button id="temp" data-action="expand">임시팀 생성<small>이번 주만 함께하는 팀</small></button></div></section>`)
}
function expand(){
 modal.style.removeProperty('width')
 if(busy)return
 slide('forces',`<div class="panel summary spread"><b><span class="step">1</span>임시팀 생성</b><button class="text" data-action="showType">유형 변경</button></div>`,
 `<section class="panel"><div class="spread"><h3><span class="step">2</span>몇 포스를 구성할까요?</h3>${closeX}</div>
 <nav id="forces">${range(5).map(i=>'<button data-size="'+(i+1)+'">'+(i+1)+'포스</button>').join('')}</nav></section>`)
}
function resizeForces(delta){
 if(busy||!adding||!editable||n+delta<team.size||n+delta>5)return
 if(delta<0&&keys().some(k=>k.endsWith('-'+(n-1))&&(raw[k]||data[k]))){
  $('note').textContent='마지막 부캐 칸의 입력을 먼저 지워 주세요.'
  return
 }
 const top=$('scroll').scrollTop
 n+=delta
 firstAlt=Math.max(1,n-capacity())
 enterGrid()
 $('scroll').scrollTop=top
}
function enterGrid(){
 slide('grid',`<section class="panel summary spread"><strong>${adding?(api.native&&count()===n*10?'편성 수정':'편성 추가하기'):'임시팀 생성'}　·　${n}포스</strong><div class="row">${adding?(team.size<5?`<span style="display:flex;gap:4px"><button class="text" style="padding:4px" aria-label="추가한 포스 취소" data-action="shrink" ${n===team.size?'hidden':''}>−</button><button class="text" style="padding:4px;white-space:nowrap;font-size:13px" data-action="grow" ${n===5?'disabled':''}>${n===5?'최대 5포스':'＋ 포스'}</button></span>`:''):'<button id="sizeChange"  class="text" data-action="expand">포스 변경</button>'}${closeX}</div></section>
 <div class="panel spread summary"><h3>${adding?'': '<span class="step">3</span>'}참여 <span id="counter"></span></h3>
 <div id="pager" hidden>
 <button aria-label="이전 부캐" id="prevAlt" data-move="-1">${chevron}</button>
 <span id="position" aria-live="polite"></span>
 <button aria-label="다음 부캐" id="nextAlt" data-move="1">${chevron}</button></div></div>`,
 `<div id="deck"><div id="scroll"></div></div>`,`<section class="panel bottom"><div id="note" class="notice" aria-live="polite"></div>
 <footer><button id="lookup" data-action="lookup">조회</button><button class="primary" id="save" disabled data-action="save">팀 생성</button></footer></section>
`)
}
function capacity(){
 return matchMedia('(max-width: 900px), (pointer: coarse) and (max-width: 1150px)').matches?1:Math.max(1,Math.floor((innerWidth*.97-260)/221))
}
function layout(dir=0){
 if(!modal.open||!$('deck'))return
 const cap=capacity(),visible=Math.min(Math.max(1,n-1),cap),paged=n>1+cap
 firstAlt=Math.min(Math.max(1,firstAlt),Math.max(1,n-visible))
 const gap=8,width=Math.min(cap===1?225:211,Math.floor((innerWidth*.97-gap)/2))
 const actual=(visible+1)*width+visible*gap
 modal.style.setProperty('--unit',width+'px')
 modal.style.setProperty('--space',gap+'px')
 modal.style.setProperty('--deck',actual+'px')
 modal.style.width=actual+'px'
 $('pager').hidden=!paged
 $('nextAlt').disabled=firstAlt+visible>=n
 $('prevAlt').disabled=firstAlt===1
 $('position').textContent=firstAlt+'/'+(n-1)
 for(const c of range(Math.max(2,n))){
  const el=$('card'+c)
  const hidden=c>0&&(c<firstAlt||c>=firstAlt+visible)
  if(!hidden&&el.hidden&&dir&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   el.animate([{opacity:.15,transform:'translateX('+dir*24+'px)'},{opacity:1,transform:'none'}],{duration:230,easing:'ease-out'})
  }
  el.hidden=hidden
  el.classList.toggle('lead',c===firstAlt)
 }
}
function moveAlt(dir){firstAlt+=dir;layout(dir)}
window.addEventListener('resize',()=>layout(),{signal})
function chooseSize(next){
 n=next;firstAlt=1;enterGrid()
}
function draw(){
 for(const b of modal.querySelectorAll('[data-action=grow],[data-action=shrink]'))b.disabled=busy||b.dataset.action==='grow'&&n>=5
 if($('sizeChange'))$('sizeChange').disabled=busy
 const box=$('scroll'),y=box.scrollTop
 box.innerHTML=range(Math.max(2,n)).map(c=>`<section class="memberCard ${c>=n?'inactive':''}" id="card${c}"><h4>${c?'부캐 '+c+' · 서버':'본캐 · 서버'}</h4>${range(api.rows||10).map(r=>{
 let k=key(r,c),p=c<n&&data[k],label=(r+1)+'번 '+(c?'부캐 '+c:'본캐')
 return '<div class="field"><b>'+(r+1)+(c?'-'+c:'')+'</b>'+(p?`<button title="${esc(p.full)} · ${jobs[p.c]} · ${p.p}" class="slot row" ${(locked[k]&&!api.native)||busy?'disabled':''} data-edit="${k}">${image(p.c)}<span>${esc(p.name)}<em>${esc(shortServer(p.server))}</em></span><i>${fmt(p.p)}</i></button>`:`<input id="i${k}" class="${invalid.has(k)?'error':''}" aria-label="${label} 캐릭터명, 기본 서버 지켈" maxlength="38" autocomplete="off" placeholder="캐릭터명[서버]" value="${esc(c<n?raw[k]||'':'')}" ${busy||c>=n?'disabled':''} data-member="${k}">`)+'</div>'
 }).join('')}</section>`).join('')
 layout();box.scrollTop=y;sync()
}
const replacing=()=>api.native&&Object.keys(locked).some(k=>locked[k].full!==data[k]?.full)
function edit(k){
 if(api.native){
  if(busy||!editable||!data[k])return
  const ask=document.createElement('dialog')
  ask.setAttribute('aria-labelledby','removeQuestion')
  ask.style.width='min(310px,90vw)'
  const existing=locked[k]?.full===data[k].full
  const pinned=existing&&api.pinned(k)
  if(existing&&pinned==null){$('note').textContent='고정 상태를 확인한 뒤 다시 눌러 주세요.';return}
  const who=esc(data[k].name)+'['+esc(shortServer(data[k].server))+']'
  ask.innerHTML='<section class="panel" style="margin:0;padding:18px;text-align:center;overflow-wrap:anywhere"><h3 id="removeQuestion">'+who+' 캐릭터를<br>편성에서 제외할까요?</h3><div style="display:grid;gap:8px;margin-top:16px">'+
   (pinned?'<button class="primary" data-choice="today">오늘만 제외<br><span style="font-size:12px;font-weight:400">다음 오전 5시에 원래 자리로 복귀</span></button>':'')+
   '<button data-choice="remove">'+(pinned?'완전 제외':'제외')+'</button><button class="text" autofocus>취소</button></div></section>'
  root.append(ask)
  ask.onclose=()=>ask.remove()
  ask.onclick=e=>{
   const button=e.target.closest('button')
   if(!button)return
   ask.close()
   if(!button.dataset.choice)return
   if(existing){
    if(button.dataset.choice==='today')today.add(k)
    else today.delete(k)
   }
   delete data[k];delete raw[k];invalid.delete(k)
   draw();$('i'+k).focus()
  }
  ask.showModal()
  return
 }
 delete data[k];if(k.endsWith('-0'))for(let c=1;c<5;c++)delete data[key(k.split('-')[0],c)];draw();$('i'+k).focus()}
function change(k,input){invalid.delete(k);raw[k]=input.value.trim();input.classList.remove('error');sync()}
function sync(){
 let todo=keys().filter(k=>raw[k]&&!data[k]).length,ready=count(),changed=adding&&n>team.size||replacing()||keys().some(k=>data[k]&&!locked[k])
 $('counter').textContent=(ready+todo)+' / '+10*n+'명'
 $('lookup').disabled=busy||!todo
 $('lookup').innerHTML=busy?'<i class="spin"></i> 조회 중':todo?'조회 ('+todo+')':'조회'
 $('save').disabled=busy||!!todo||(!ready&&!api.native)||!changed
 $('save').textContent=!adding?'팀 생성':api.native||n>team.size?'편성 저장':ready===n*10?'추가 및 자동 편성':'추가 저장'
 $('note').textContent=busy?'클래스와 전투력을 확인하고 있어요.':api.native&&!todo?today.size?'오늘만 제외한 캐릭터는 다음 오전 5시에 복귀해요.':replacing()?'편성 저장을 누르면 제외·교체가 반영돼요.':changed&&n===team.size&&ready===n*10&&api.balance&&!api.hasReturns()?'저장하면 포스와 기믹을 자동 배정해요.':'본캐와 부캐는 같은 줄에 입력해 주세요.':todo?'서버를 생략하면 지켈로 조회해요.':ready?'조회 완료 · '+(ready===n*10?'저장하면 자동 편성돼요.':'빈자리는 나중에 채울 수 있어요.'):'기본은 지켈 · 다른 서버는 캐릭터명[서버]'
}
// Offline fallback from server_master. Refresh through the existing server reference on open.
let serverNames={"시엘":"시엘","네자":"네자칸","바이":"바이젤","카이":"카이시넬","유스":"유스티엘","아리":"아리엘","프레":"프레기온","메스":"메스람타에다","히타":"히타니에","나니":"나니아","타하":"타하바타","루터":"루터스","페르":"페르노스","다미":"다미누","카사":"카사카","바카":"바카르마","챈가":"챈가룽","코치":"코치룽","이슈":"이슈타르","티아":"티아마트","포에":"포에타","이스":"이스라펠","지켈":"지켈","트리":"트리니엘","루미":"루미엘","마르":"마르쿠탄","아스":"아스펠","에레":"에레슈키갈","브리":"브리트라","네몬":"네몬","하달":"하달","루드":"루드라","울고":"울고른","무닌":"무닌","오다":"오다르","젠카":"젠카카","크로":"크로메데","콰이":"콰이링","바바":"바바룽","파프":"파프니르","인드":"인드나흐","할겐":"이스할겐"}
const shortServer=name=>Object.keys(serverNames).find(key=>serverNames[key]===name)||name
const longServer=key=>Object.hasOwn(serverNames,key)?serverNames[key]:Object.values(serverNames).includes(key)?key:null
let host,record,editable=true,saveId
function mountWeekly(api){
 api.servers?.then(ref=>{if(signal.aborted)return;
  if(!ref?.ok||!ref.servers?.length)return
  const next=Object.fromEntries(ref.servers.map(s=>[s.shortName,s.serverName]))
  if(next['지켈']!=='지켈'||Object.keys(next).length!==ref.servers.length)return
  serverNames=next
  if(team&&!api.native&&!modal.open&&!busy)page()
 })
 host=api;record=api.row;saveId=record?.id||crypto.randomUUID()
 if(!record){start();return}
 editable=record.edit
 const b=record.body,raw={},data={}
 for(const [k,x] of Object.entries(b.members)){
  const [r,col]=k.split('-').map(Number),full=x.name+'['+x.server+']'
  data[k]={r,col,full,name:x.name,server:x.server,p:Number(x.p),c:Number(x.c)};raw[k]=x.name+'['+shortServer(x.server)+']'
 }
 team={raw,data,size:Number(b.size),forces:b.forces.map(f=>f.map(k=>data[k]||null)),roles:b.roles?.map(f=>f.map(([d,h])=>[d.map(String),h.map(Number)]))}
 page()
}
async function lookup(){
 if(busy)return
 busy=true;draw();const t=++ticket;await host.servers;if(t!==ticket)return;const bad=[],seen=new Set(Object.values(data).map(x=>x.full.toLowerCase()))
 let message=''
 for(let r=0;r<(api.rows||10);r++)for(let c of cols()){
  const k=key(r,c);if(!raw[k]||data[k])continue
  const m=raw[k].match(/^([가-힣a-zA-Z0-9]{1,20})(?:\[([가-힣a-zA-Z0-9]{1,16})\])?$/),main=data[key(r,0)],server=longServer(m?.[2]??'지켈')
  if(!m||!server||(c&&!main)){
   bad.push(k)
   message||=(r+1)+(c?'-'+c:'')+'번 · '+(!m?'캐릭터명[서버] 형식을 확인해 주세요.':!server?'등록되지 않은 서버명입니다.':'같은 줄 본캐를 먼저 확인해 주세요.')
   continue
  }
  try{
   $('note').textContent=(r+1)+(c?'-'+c:'')+'번 · '+m[1]+' 조회 중'
   const res=await host.search(m[1]+'['+server+']')
   if(t!==ticket)return
   const x=res.character||res.candidate,full=x.characterName+'['+x.serverName+']',job=jobs.indexOf(x.className)
   if(job<0||seen.has(full.toLowerCase())||x.characterName.toLowerCase()!==m[1].toLowerCase()||x.serverName!==server)throw Error('캐릭터 이름, 서버 또는 중복을 확인해 주세요.')
   if(locked[k]?.full===full)today.delete(k);seen.add(full.toLowerCase());data[k]={r,col:c,name:x.characterName,server,full,c:job,p:Math.round(Number(x.power)||0)}
   draw()
  }catch(e){if(t!==ticket)return;bad.push(k);message||=e.message}
 }
 busy=false;invalid=new Set(bad);if(bad.length)firstAlt=Number(bad[0].split('-')[1])||1;draw()
 if(bad.length){$('note').textContent=message||'캐릭터명과 서버를 확인해 주세요.';$('i'+bad[0]).focus()}
}
async function save(){
 if(busy||(!count()&&!api.native)||keys().some(k=>raw[k]&&!data[k]))return
 const prev=team
 const keep=o=>Object.fromEntries(keys().filter(k=>o[k]).map(k=>[k,o[k]]))
 team={raw:keep(raw),data:keep(data),size:n}
 const next=team
 const extending=adding&&n>prev.size
 if(api.native&&(extending||api.hasReturns()||replacing()||!api.balance||count()!==10*n||range(10).some(r=>cols().some(c=>!data[key(r,c)])))){
  try{
   next.forces=api.place(next.data,n)
   next.roles=prev.roles&&next.forces.map((list,i)=>prev.roles[i]||(list.every(Boolean)?auto(list):list.map(()=>[[],[]])))
  }
  catch(e){team=prev;$('note').textContent=e.message;return}
 }else if(extending||(!api.native&&prev?.roles)){
  next.forces=range(n).map(i=>prev.forces[i]?.slice()||range(10).map(()=>null))
  for(const [k,p] of Object.entries(next.data)){
   if(prev.data[k])continue
   const options=next.forces.filter(f=>f.includes(null)&&!f.some(x=>x?.r===p.r))
   const dest=options.includes(next.forces[p.col])?next.forces[p.col]:options.sort((a,b)=>members(a).length-members(b).length)[0]
   if(!dest){team=prev;$('note').textContent='같은 사람의 다른 캐릭터와 포스가 겹쳐요.';return}
   dest[dest.indexOf(null)]=p
  }
  if(host.code==='kaldrix'&&(prev.roles||next.forces.some(f=>f.every(Boolean)))){
   next.roles=next.forces.map((f,i)=>f.every(Boolean)?(prev.forces[i]?.every(Boolean)?prev.roles?.[i]||auto(f):auto(f)):f.map(()=>[[],[]]))
  }
 }else if(count()===10*n){next.forces=solve();if(host.code==='kaldrix')next.roles=next.forces.map(auto)}
 else next.forces=provisional()
 team=prev
 await commit(next)
}
async function commit(next){
 busy=true;result.inert=true;modal.inert=true
 if(modal.open)$('note').textContent='편성 저장 중'
 try{
 const members=Object.fromEntries(Object.entries(next.data).map(([k,{name,server,c,p}])=>[k,{name,server,c,p}]))
 const body={size:next.size,members,forces:next.forces.map(f=>f.map(x=>x?key(x.r,x.col):null)),roles:next.roles}
 if(api.native&&modal.open)body.todayOnly=[...today].filter(k=>locked[k]?.full!==next.data[k]?.full)
 record=await host.save(saveId,record?.rev||0,body)
 if(api.native){modal.close();api.lock(false);return}
 team=next;endEdit()
 if(modal.open){active=0;modal.close()}host.selected(record)
 page();toast('저장 완료')
 }catch(e){if(modal.open)$('note').textContent=e.message;else toast(e.message)}
 finally{busy=false;result.inert=false;modal.inert=false}
}
function score(grid,teams){
 let cost=0,avgs=[]
 for(let f=0;f<n;f++){
 let a=grid.map(row=>row[f]),mean=a.reduce((x,v)=>x+v.p,0)/10
 avgs.push(mean)
 if(!a.some(v=>v.c<2))cost+=100000
 else if(!a.some(v=>v.c===0))cost+=75

 for(let party=0;party<2;party++){
 let b=teams[f].slice(party*5,party*5+5).map(i=>a[i])
 let cleric=b.some(v=>v.c===2)
 if(!cleric)cost+=b.some(v=>v.c===3)?450:12000
 let set=new Set(),power=0
 for(let v of b){if(set.has(v.c))cost+=v.c<4?280:145;set.add(v.c);power+=v.p}
 cost+=((power/5-mean)/14500)**2
 }
 }
 const mid=avgs.reduce((a,b)=>a+b)/n
 return cost+avgs.reduce((a,b)=>a+((b-mid)/11000)**2,0)
}
function arrange(grid,f,order){
 let tank=grid.map(row=>row[f]).filter(p=>p.c<2).sort((a,b)=>a.c-b.c||b.p-a.p)[0]
 if(tank){let i=order.indexOf(tank.r);[order[0],order[i]]=[order[i],order[0]]}
}
function solve(){
 let g=range(10).map(r=>cols().map(c=>team.data[key(r,c)]).filter(Boolean)),a=range(n).map(()=>range(10))
 a.forEach((o,f)=>arrange(g,f,o))
 let seed=331,rand=m=>((seed=seed*16807%2147483647)%m),cur=score(g,a),best=cur,copy=x=>x.map(r=>r.slice()),bg=copy(g),ba=copy(a)
 for(let z=0;z<15000;z++){
 let f=rand(n),r=rand(10),i=rand(g[r].length),b=copy(a),v=g[r]
 if(rand(2)){let j=rand(5),k=5+rand(5);[b[f][k],b[f][j]]=[b[f][j],b[f][k]];v=null}
 else [v[f],v[i]]=[v[i],v[f]]
 b.forEach((o,h)=>arrange(g,h,o))
 let s=score(g,b)
 if(s<=cur||Math.exp((cur-s)/(200*(1-z/15000)**3+.01))>rand(100000)/100000){a=b;cur=s;if(s<best){best=s;bg=copy(g);ba=copy(a)}}
 else if(v)[v[f],v[i]]=[v[i],v[f]]
 }

 const out=ba.map((o,f)=>o.map(r=>bg[r][f]))
 return out
}
let editing=false,draft=null
const members=a=>a.filter(Boolean)
const avg=a=>members(a).length?fmt(Math.round(members(a).reduce((s,p)=>s+p.p,0)/members(a).length)):'—'
const parties=a=>[a.slice(0,5),a.slice(5)]
function provisional(){
 const forces=range(n).map(()=>[])
 for(let r of range(10)){
  let available=range(n).sort((a,b)=>forces[a].length-forces[b].length)
  for(let c of range(n))if(data[key(r,c)])forces[available.shift()].push(data[key(r,c)])
 }
 return forces.map(list=>{
  const first=list.filter(v=>v.c<2).sort((a,b)=>a.c-b.c||b.p-a.p)[0]
  const a=[[],[]]
  for(let v of list.sort((a,b)=>Number(b===first)-Number(a===first)||Number([2,3].includes(b.c))-Number([2,3].includes(a.c))||b.p-a.p)){
   const rank=t=>t.length*100+Number(t.some(w=>w.c===v.c))*10+t.reduce((s,w)=>s+w.p/1e7,0)
   a[rank(a[0])<=rank(a[1])?0:1].push(v)
  }
  return a.flatMap(t=>range(5).map(i=>t[i]||null))
 })
}
const paths=['3→3','9→12','6→6','12→9'],hours=[11,1,2,4,5,7,8,10]
const roleName=['드리블','신호등']
let pick=null,historyRoles=[]
function auto(list){
 let roles=list.map(()=>[[],[]])
 parties(list).forEach((group,i)=>{
  const rank=[...group].sort((a,b)=>Number([2,3].includes(a.c))-Number([2,3].includes(b.c))||b.p-a.p)
  rank.slice(0,4).forEach((p,j)=>{
   let r=roles[list.indexOf(p)]
   if(j<2)r[0]=[paths[i*2+j]]
   r[1]=[hours[i*4+j]]
  })
 })
 return roles
}
function check(roles){
 return [0,1].every(i=>[0,1].every(b=>roles.slice(5*i,5*i+5).filter(r=>r[b].length).length===[2,4][b]))
}
function endEdit(){editing=false;draft=null;pick=null;historyRoles=[]}
async function applyRoles(){
 if(busy||(!api.native&&!check(draft)))return
 const next=structuredClone(team);next.roles[active]=draft
 await commit(next)
}
function remember(){
 historyRoles.push(structuredClone(draft))
 if(historyRoles.length>50)historyRoles.shift()
}
function restoreRoles(){remember();draft=auto(team.forces[active]);page()}
function undoRole(){if(historyRoles.length){draft=historyRoles.pop();page()}}
const titleOf=(v,b)=>b?v+'시':v
function tap(a,b){if(busy)return;
 if(!editable){pick={a,b};page();return}if(!editing){draft=structuredClone(team.roles[active]);editing=true;historyRoles=[]}
 pick={a,b};page()
}
function pulse(indices,b){
 for(let i of indices)$('role'+i+'-'+b)?.classList.add('pulse')
}
function assign(value){if(!editable||busy)return;
 const {a,b}=pick,arr=draft[a][b],owner=draft.findIndex(x=>x[b].includes(value))
 if(owner===a){
  remember();arr.splice(arr.indexOf(value),1)
 }else if(owner>=0){
  remember()
  const other=draft[owner][b]
  other.splice(other.indexOf(value),1)
  if(arr.length)arr.shift()
  arr.push(value)
 }else{
  if(b&&arr.length>=2){toast('두 곳까지 맡을 수 있어요. 바꿀 시간을 먼저 눌러 해제하세요.');return}
  remember();if(!b)arr.length=0;arr.push(value)
 }
 if(b)arr.sort((x,y)=>x-y)
 page();pulse([a,owner],b)
}
function palette(){
 const {a,b}=pick||{a:-1,b:0},roles=draft||team.roles[active]
 return `<div class="palette"><div class="spread"><b>${pick?(a<5?'1':'2')+'파티 · '+esc(team.forces[active][a].name):'배정 현황'}</b><strong class="mechanic">${b+1}보스 ${roleName[b]}</strong></div>
 <div class="options ${b?'times':''}">${(b?range(12).map(i=>i+1):paths).map(v=>{
 const owner=roles.findIndex(u=>u[b].includes(v)),mine=!!pick&&owner===a
 return `<button class="${mine?'assigned':''}" aria-label="${titleOf(v,b)} ${mine?'선택':owner<0?'미배정':esc(team.forces[active][owner].name)}" aria-pressed="${mine}" data-option="${v}" data-owner="${owner}" ${!pick&&owner<0?'disabled':''}>${b?titleOf(v,b):routeLabel(v)}<small>${mine?'✓ 선택':owner<0?'미배정':esc(team.forces[active][owner].name)}</small></button>`
 }).join('')}</div></div>`
}
function party(list,i){
 const full=!!team.roles&&(api.native||team.forces[active].every(Boolean)),roles=full&&(editing?draft:team.roles[active])
 const warnings=[!i&&!list.some(p=>p&&p.c<2)?'탱커 없음':'',!list.some(p=>p&&(p.c===2||p.c===3))?'회복 클래스 없음':''].filter(Boolean).join(' · ')
 const head=full?`<div class="line label"><span>캐릭터</span>${roleName.map((v,b)=>{
 const cnt=roles.slice(5*i,5*i+5).filter(x=>x[b].length).length
 return '<span class="'+(cnt===[2,4][b]?'':'warn')+'">'+v+' '+cnt+'/'+[2,4][b]+'</span>'
 }).join('')}<span>전투력</span></div>`:''
 return `<div class="spread"><h3>${i+1}파티 <small>${members(list).length}/5명</small></h3><b class="power">평균 ${avg(list)}</b></div><div class="meter"><div style="width:${members(list).length*20}%"></div></div>${warnings?'<p class="warn">'+warnings+'</p>':''}${head}`+list.map((p,j)=>{
 if(!p&&!editable)return '<div class="person">빈자리</div>';if(!p)return '<button class="vacant" data-action="add" '+(editing?'disabled':'')+'>＋ 빈자리 · 편성 추가</button>'
 const a=5*i+j
 const buttons=full?roleName.map((v,b)=>{
 const values=roles[a][b].map(x=>titleOf(x,b)),chosen=pick?.a===a&&pick.b===b
 return `<button id="role${a}-${b}" aria-pressed="${chosen}" aria-label="${i+1}파티 ${esc(p.name)} ${v} ${values.join(' ')||'미배정'}" class="role ${values.length?'assigned':'free'} ${chosen?'chosen':''}" data-tap="${a},${b}">${(b?values:values.map(routeLabel)).join('<br>')||'＋'}</button>`
 }).join(''):''
 return `<div class="person ${full?'line':'spread'}"><div class="name">${image(p.c)}<span title="${esc(p.full)}">${esc(p.name)}<em>[${esc(shortServer(p.server))}]</em><small>${p.col&&team.data[key(p.r,0)]?esc(team.data[key(p.r,0)].name)+' 부캐':esc(api.labels?.[key(p.r,p.col)]||(p.col?'부캐':'본캐'))}</small></span></div>${buttons}<b class="power">${fmt(p.p)}</b></div>`
 }).join('')
}
function page(){
 n=team.size;data=team.data
 const full=count()===n*10,list=team.forces[active]
 const actions=(api.native||n<5)&&editable&&full?'<button data-action="add">편성 수정</button>':!full?(editable?'<button data-action="add">＋ 편성 추가하기</button>':''):(team.roles?'<span class="tag">기믹 배정</span>':'')
 result.innerHTML=`<div class="panel"><div class="spread wrap"><div><h3>참여 명단　<span class="tag">${full?'편성 완료':'모집 중'}</span></h3><small>${esc(api.title||'임시팀')} · ${n}포스 · ${count()}/${10*n}명</small></div><div class="actions">${actions}</div></div>
 <div class="rail under">${team.forces.map((a,i)=>`<button ${editing?'disabled':''} class="${active===i?'on':''}" data-force="${i}">${i+1}포스 · ${members(a).length}/10<small>평균 ${avg(a)}</small></button>`).join('')}</div>
 ${full||api.native?'':'<p class="dim under">모집 중에는 임시 배치예요. 모두 모이면 파티를 자동으로 배정해요.</p>'}
</div><div class="roster">
 ${team.roles&&(api.native||list.every(Boolean))?`<section class="rolebar">${palette()}<div class="actions" style="${editable?'':'display:none'}"><button data-action="cancel" ${editing?'':'disabled'}>취소</button><button data-action="undoRole" ${historyRoles.length?'':'disabled'}>되돌리기</button><button data-action="restoreRoles" ${editing?'':'disabled'}>자동 복원</button><button class="primary" data-action="applyRoles" ${editing&&(api.native||check(draft))?'':'disabled'}>배정 저장</button></div></section>`:''}
 <div class="partygrid under">${parties(list).map((arr,i)=>'<section class="panel" id="group'+i+'">'+party(arr,i)+'</section>').join('')}</div>
</div>`
 api.draw?.(result,active,editing)
 const rail=result.querySelector('.rail'),sel=rail.querySelector('.on')
 rail.scrollLeft=sel.offsetLeft-rail.offsetLeft-(rail.clientWidth-sel.clientWidth)/2
}

const actions={grow:()=>resizeForces(1),shrink:()=>resizeForces(-1),close:()=>modal.close(),fixed:()=>{modal.close();api.fixed()},expand,showType,lookup,save,undoRole,restoreRoles,applyRoles,add:()=>{if(!editing)start(true)},cancel:()=>{endEdit();page()}}
root.addEventListener('input',e=>{if(e.target.dataset.member)change(e.target.dataset.member,e.target)},{signal})
root.addEventListener('click',e=>{
 const btn=e.target.closest('button')
 if(!btn||btn.disabled)return
 const d=btn.dataset
 if(d.action)actions[d.action]()
 else if(d.size)chooseSize(+d.size)
 else if(d.move)moveAlt(+d.move)
 else if(d.edit)edit(d.edit)
 else if(d.force!=null){pick=null;active=+d.force;page()}
 else if(d.tap)tap(...d.tap.split(',').map(Number))
 else if(d.option!=null){if(pick)assign(pick.b?Number(d.option):d.option);else tap(+d.owner,0)}
},{signal})
mountWeekly(api)
return {busy:()=>busy,dirty:()=>editing&&historyRoles.length>0}
}
