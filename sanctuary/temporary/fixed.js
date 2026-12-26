(()=>{
'use strict'
const list=document.getElementById('sanctuaryManagementTeamList')
if(!list||!window.KinojoMountWeekly)return
const bridge=()=>window.KinojoSanctuaryManagementDraftBridge
const jobs='수호성 검성 치유성 호법성 마도성 궁성 살성 정령성 권성'.split(' ')
const getSlots=f=>f.parties.flatMap(p=>p.slots)
const identity=c=>c.guestId?'g:'+c.guestId:'c:'+c.characterId
const byName=c=>JSON.stringify([c.name||c.characterName,c.server||c.serverName]).toLowerCase()
const current=new Map(),mounted=new Map()
let reference
function mount(card,t,snap){
 const id=Number(t.teamId),fs=t.forces,size=fs.length,slots=fs.map(getSlots)
 const code=snap.sanctuaries.find(s=>Number(s.id)===Number(t.sanctuaryId))?.code
 const carousel=card.querySelector('.sanctuary-management-force-carousel')
 if(!carousel||!size||!code||slots.some(f=>f.length!==10))return
 const controller=new AbortController(),node=document.createElement('div'),root=node.attachShadow({mode:'open'})
 const editable=t.canEditRoster&&snap.writeEnabled&&!snap.publicRead
 const groups=new Map(),keys=new Map(),members={},original={},labels={},found=new Map()
 for(const s of slots.flat()){
  const c=s.character
  if(!c)continue
  const group=c.familyRoot||(c.mainCharacterId?'c:'+c.mainCharacterId:c.ownerMemberId?'m:'+c.ownerMemberId:identity(c))
  if(!groups.has(group))groups.set(group,[])
  groups.get(group).push(s)
 }
 let row=0
 for(const group of groups.values()){
  group.sort((a,b)=>Number(b.character.isMain)-Number(a.character.isMain))
  const offset=group.length<size&&group.every(s=>s.character.isMain===false)?1:0
  group.forEach((s,index)=>{
   const i=index+offset
   if(i&&!(i%size))row++
   const c=s.character,k=row+'-'+i%size
   keys.set(s,k);original[k]=c
   members[k]={name:c.name,server:c.serverName||'',c:jobs.indexOf(c.className),p:Number(c.power)||0}
   if(!c.isMain&&c.mainCharacterName&&c.mainCharacterName!==c.name)labels[k]=c.mainCharacterName+' 부캐'
  })
  row++
 }
 const forces=slots.map(f=>f.map(s=>keys.get(s)||null))
 const roles=code==='kaldrix'?slots.map(f=>f.map(s=>{
  const r=s.character?.bossRoles||s.bossRoles
  return [r?.boss1?[r.boss1.replace('>','→')]:[],r?.boss2||[]]
 })):undefined
 const balance=row<=10&&slots.flat().every(s=>!s.placementLocked&&!s.character?.isRandomAlt&&(!s.requiredClassCode||s.requiredClassCode==='ALL'))&&fs.every(f=>f.difficulty===fs[0].difficulty&&!f.requirements?.rules?.length&&f.parties.every(p=>!p.requirements?.rules?.length))
 const rows=Math.max(10,row+Math.min(...forces.map(f=>f.filter(k=>!k).length)))
 const api=(params={})=>window.KinojoSupabaseRpcCore.rpc('kinojo_fixed_pins_v2',{p_credential:window.KinojoAuthSessionCore.getSession()?.token,p_team:id,...params})
 const originalSlots=new Map([...keys].map(([s,k])=>[k,s]))
 const pinned=k=>{
  const s=originalSlots.get(k),pin=pins?.slots?.[s?.slotId]
  return pin&&pin.rev===s.revision?pin.keep:null
 }
 const hasReturns=()=>!!Object.keys(pins?.returning||{}).length
 let pins=null
 function pinState(){
  root.querySelectorAll('[data-seat-id]').forEach(el=>{
   if(!pins?.returning?.[el.dataset.seatId])return
   const label=el.querySelector('.name small')
   if(label)label.textContent='오전 5시까지 대타'
   else el.textContent='＋ 대타 추가 · 오전 5시까지'
  })
  root.querySelectorAll('[data-pin]').forEach(box=>{
   const pin=pins?.slots?.[box.dataset.pin]
   box.indeterminate=!pin
   box.checked=!!pin?.keep
   box.disabled=!!pins?.returning?.[box.dataset.pin]||!pin||!pins?.edit||!editable||pin.rev!==+box.dataset.rev||box.dataset.busy==='1'
  })
 }
 async function refresh(){
  if(snap.publicRead)return
  try{pins=await api();pinState()}catch{window.KinojoToast?.error?.('고정 상태를 불러오지 못했어요.')}
 }
 function draw(result,index,editing){
  current.set(id,index)
  const f=fs[index],actions=result.querySelector('.actions')
  const add=actions.querySelector('[data-action=add]')
  if(add)add.disabled=editing
  for(const [attr,label] of [['force','이미지 복사'],['roles','역할 복사']]){
   const src=carousel.querySelector('[data-sanctuary-copy-'+attr+'="'+f.forceId+'"]')
   if(src){const b=document.createElement('button');b.textContent=label;b.onclick=()=>src.click();actions.append(b)}
  }
  const more=document.createElement('button')
  more.className='team-detail'
  more.textContent='상세 보기'
  more.onclick=()=>{carousel.hidden=!carousel.hidden;more.textContent=carousel.hidden?'상세 보기':'상세 닫기';if(!carousel.hidden)carousel.querySelector('[data-force-tab="'+index+'"]')?.click()}
  actions.append(more)
  if(snap.publicRead)return
  result.querySelectorAll('.partygrid .panel').forEach((p,j)=>{
   const header=p.querySelector('.label')
   if(header){const title=document.createElement('span');title.textContent='고정';header.append(title)}
   else p.querySelector('.spread .power')?.append('　 고정')
   p.querySelectorAll('.person,.vacant').forEach((el,i)=>{
    const slot=slots[index][j*5+i],box=document.createElement('input')
    el.dataset.seatId=slot.slotId
    box.type='checkbox';box.disabled=true;box.className='keep'
    box.setAttribute('aria-label',(slot.character?.name||'빈자리')+' 고정')
    if(slot.character){
     box.dataset.pin=slot.slotId;box.dataset.rev=slot.revision
     box.onchange=async()=>{
      const keep=box.checked;box.disabled=true;box.dataset.busy='1'
      try{
       const updated=await api({p_slot:slot.slotId,p_rev:slot.revision,p_keep:keep})
       if(updated.slots?.[slot.slotId]?.keep!==keep)throw Error('명단을 새로고침해 주세요.')
       pins.slots[slot.slotId]=updated.slots[slot.slotId]
       window.KinojoToast?.success?.(keep?'고정했어요.':'고정 해제 · 다음 오전 5시에 비워져요.')
      }catch(e){window.KinojoToast?.error?.(e.message)}
      finally{delete box.dataset.busy;pinState()}
     }
     el.append(box)
    }else{
     const wrap=document.createElement('div');wrap.className='open-seat';el.replaceWith(wrap);wrap.append(el,box)
    }
   })
  })
  pinState()
 }
 function place(data,total){
  const out=forces.map(f=>f.map(k=>data[k]||null))
  while(out.length<total)out.push(Array(10).fill(null))
  const additions=Object.entries(data).filter(([k])=>!original[k]).map(([,p])=>p)
  for(const p of additions){
   const options=out.map((f,i)=>({f,i,seat:f.findIndex((x,j)=>!x&&(!slots[i]?.[j]?.requiredClassName||slots[i][j].requiredClassCode==='ALL'||slots[i][j].requiredClassName===jobs[p.c]))}))
    .filter(o=>o.seat>=0&&!o.f.some(x=>x?.r===p.r)).sort((a,b)=>a.f.filter(Boolean).length-b.f.filter(Boolean).length)
   if(!options.length)throw Error(p.name+' · 다른 포스에 배치할 빈자리가 없어요. 편집하기에서 자리를 조정해 주세요.')
   const {f,seat}=options.find(o=>p.col>=size&&o.i===p.col)||options[0];f[seat]=p
  }
  return out
 }
 async function save(_,rev,body){
  if(!editable||controller.signal.aborted||!card.isConnected||bridge().findTeam(id)?.revision!==rev)throw Error('명단을 새로고침해 주세요.')
  const todayOnly=(body.todayOnly||[]).map(k=>{
   const s=originalSlots.get(k)
   if(!s||!pinned(k))throw Error('고정 상태가 변경됐어요. 새로고침해 주세요.')
   return {id:s.slotId,rev:s.revision}
  })
  const token=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','')
  const chars={},guests=[],linked=new Set(),unlockedSlotIds=[]
  const unchanged=k=>original[k]&&body.members[k]&&byName(members[k])===byName(body.members[k])
  await bridge().lease(id,'ACQUIRE',token)
  try{
   for(const [k,x] of Object.entries(body.members)){
    if(unchanged(k)){chars[k]=original[k];continue}
    const res=found.get(byName(x)),c=res?.character||res?.candidate
    if(!c||byName(c)!==byName(x))throw Error(x.name+' · 다시 조회해 주세요.')
    if(res.candidate||(!c.isOperationalLegion&&c.membershipRelation==='GUEST')){
     if(c.isOperationalLegion)throw Error(x.name+' · 레기온 명부 등록 후 다시 조회해 주세요.')
     const g=await bridge().prepareTeamGuest(id,res.candidate?.candidateId||null,res.character?.characterId||null)
     if(!g.guestId)throw Error('외부 캐릭터 정보를 확인해 주세요.')
     guests.push(g.guestId);chars[k]={...g,characterId:null}
    }else chars[k]=c
    linked.add(k.split('-')[0])
   }
   const rules=(scope,partyNo=null)=>(scope.requirements?.rules||[]).map(r=>({...r,partyNo,powerThreshold:r.powerThreshold||null,itemLevelThreshold:r.itemLevelThreshold||null}))
   const expanded=fs.slice(),seats=slots.slice()
   while(expanded.length<body.size){
    expanded.push({forceId:null,difficulty:fs.at(-1).difficulty||t.difficulty||'NORMAL',parties:[]})
    seats.push(Array.from({length:10},(_,j)=>({slotNo:j%5+1,requiredClassCode:'ALL',placementLocked:false})))
   }
   const composition=expanded.map((f,i)=>({
    sourceForceId:f.forceId,difficulty:f.difficulty,
    requirements:[...rules(f),...f.parties.flatMap(p=>rules(p,p.partyNo))],
    slots:seats[i].map((s,j)=>{
     const k=body.forces[i][j],c=chars[k],r=body.roles?.[i][j]
     const [line,col]=k?.split('-')||[],main=chars[line+'-0']
     const mainKey=line+'-0'
     const temporaryMain=body.todayOnly?.includes(mainKey)||pins?.returning?.[originalSlots.get(mainKey)?.slotId]
     const link=!!main&&!temporaryMain&&linked.has(line)&&Object.keys(chars).some(a=>a.startsWith(line+'-')&&!a.endsWith('-0'))
     const familyRoot=link?identity(main):c?.familyRoot
     const changed=s.occupied&&(!c||identity(s.character)!==identity(c))
     if(changed&&s.placementLocked)unlockedSlotIds.push(s.slotId)
     const bossRoles=!c||forces[i]?.[j]===k&&!unchanged(k)?{boss1:null,boss2:[]}:r?{boss1:r[0][0]?.replace('→','>')||null,boss2:r[1]}:c?.bossRoles||{boss1:null,boss2:[]}
     return {partyNo:Math.floor(j/5)+1,slotNo:s.slotNo,requiredClassCode:s.requiredClassCode,placementLocked:!changed&&s.placementLocked,
      characterId:c?.characterId||null,guestId:c?.guestId||null,mainCharacterId:c?.isRandomAlt?c.mainCharacterId:null,
      assignmentKind:c?.guestId?'TEAM_GUEST':c?.isRandomAlt?'RANDOM_ALT':'ACTUAL_CHARACTER',
      familyRoot,familyRole:familyRoot?(link?col==='0':c.isMain)?'MAIN':'ALT':null,bossRoles}
    })
   }))
   if(controller.signal.aborted||!card.isConnected)throw Error('팀 화면이 변경됐어요.')
   await bridge().saveComposition({...t,teamId:id,sanctuaryCode:code,activity:t.activity||t.title,placementMode:t.placementMode||'MANUAL',leaseToken:token,requestKey:'sm-compose-'+crypto.randomUUID(),todayOnly,unlockedSlotIds,composition})
   guests.length=0
   window.KinojoToast?.success?.('편성을 저장했어요.')
   return {rev}
  }finally{
   if(guests.length)bridge().releaseTeamGuests(guests).catch(()=>{})
   await bridge().lease(id,'RELEASE',token).catch(()=>{})
  }
 }
 node.dataset.fixedRoster="";
 root.innerHTML=`<link rel="stylesheet" href="/sanctuary/temporary/weekly.css?v=26122623">
 <style>.keep{width:17px;height:17px;accent-color:#175cd4;justify-self:center;margin:0;flex:none}
 .open-seat{display:grid;grid-template-columns:minmax(0,1fr) 30px;align-items:center;gap:4px;height:58px;border-top:1px solid #e6edf5}.open-seat .vacant{height:40px;padding:0 4px;font-size:13px;border-radius:4px}@media(max-width:500px){.open-seat{grid-template-columns:minmax(0,1fr) 23px;gap:2px}}
 .person.spread .power{margin-left:auto}.person.spread{gap:10px}
 .line:has(.keep),.label:has(span:nth-child(5)){grid-template-columns:minmax(0,1fr) 15% 16% 16% 30px;gap:4px}
 #result .actions{flex-wrap:wrap}#result .actions button{padding:7px 9px;font-size:12px}
 @media(max-width:500px){.line:has(.keep),.label:has(span:nth-child(5)){grid-template-columns:minmax(0,1fr) 48px 49px 56px 23px;column-gap:clamp(4px,calc(3vw - 5px),8px)}
 .line:has(.keep) .power,.label:has(span:nth-child(5))>:last-child{text-align:center;padding:0}
 .line .name img{flex:none}
 .open-seat{column-gap:clamp(4px,calc(3vw - 5px),8px)}
 #result .partygrid .panel{padding:8px 5px}#result .line .name span{font-size:12px}#result .role{padding:3px 0}.label{font-size:10px}.name em{display:none}}
 </style><div id="result"></div><dialog id="modal" aria-label="편성 추가하기"></dialog><div id="toast" role="status"></div>`
 const css=root.querySelector('link')
 css.onload=()=>{
  if(controller.signal.aborted)return
  reference??=window.KinojoSupabaseRpcCore.rpc('kinojo_web_legion_tree_server_reference_v372',{},{timeoutMs:3500}).catch(()=>{reference=null;return null})
  const active=Math.min(current.get(id)||0,size-1)
  window.KinojoMountWeekly(root,{native:true,pinned,hasReturns,title:t.title,labels,code,rows,active,balance,place,draw,servers:reference,
   row:{id,rev:t.revision,edit:editable,body:{size,members,forces,roles}},
   lock:flag=>document.body.classList.toggle('weekly-input',flag),
   search:async q=>{const res=await bridge().searchCharacter(id,q);const c=res.character||res.candidate;if(c)found.set(byName(c),res);return res},save
  },controller.signal)
  carousel.hidden=true;refresh()
 }
 carousel.before(node)
 mounted.set(card,{controller,root,refresh})
}
function render(){
 for(const [card,m] of mounted)if(!card.isConnected||!card.contains(m.root.host)){
  if(m.root.querySelector('dialog').open)document.body.classList.remove('weekly-input')
  m.controller.abort();mounted.delete(card)
 }
 const snap=bridge()?.snapshot()
 if(!snap)return
 for(const card of list.querySelectorAll('[data-sanctuary-team]')){
  const t=bridge().findTeam(Number(card.dataset.sanctuaryTeam))
  if(!t||mounted.has(card)||!['ACTIVE','FULL'].includes(t.status)||(t.mode!=='FIXED'&&+t.teamId!==13))continue
  mount(card,t,snap)
 }
}
const style=document.createElement('style')
style.textContent='.san-v3 .sanctuary-management-force-carousel[hidden]{display:none!important}'
document.head.append(style)
new MutationObserver(render).observe(list,{childList:true})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)for(const m of mounted.values())m.refresh()})
render()
})()
