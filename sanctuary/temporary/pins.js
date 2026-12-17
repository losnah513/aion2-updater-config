(()=>{
'use strict'
const list=document.getElementById('sanctuaryManagementTeamList')
if(!list||window.KinojoMuspelPins)return
const style=document.createElement('style')
style.textContent=`
.san-v3 [data-sanctuary-team="13"] .sanctuary-management-force-party.pin-enabled{--columns:minmax(0,1fr) 15% 19% clamp(58px,17%,88px) 42px}
.san-v3 .pin-enabled .pin-cell{display:flex;align-items:center;justify-content:center;min-height:34px;font-size:12px;color:#53657e;cursor:pointer}
.san-v3 .pin-enabled .pin-cell input{appearance:auto;width:17px;height:17px;cursor:pointer;accent-color:#175cd4;margin:0}
.san-v3 .pin-enabled .sanctuary-management-force-party-head>span:nth-last-child(2){text-align:right}
@media(max-width:480px){.san-v3 [data-sanctuary-team="13"] .sanctuary-management-force-party.pin-enabled{--columns:minmax(0,1fr) 15% 18% 56px 32px}.san-v3 .pin-enabled .pin-cell{font-size:11px}}
`
document.head.append(style)
let ticket=0
const bridge=()=>window.KinojoSanctuaryManagementDraftBridge
const api=async(params={})=>{
 const token=window.KinojoAuthSessionCore?.getSession?.()?.token
 if(!token)throw Error('로그인을 확인해 주세요.')
 return window.KinojoSupabaseRpcCore.rpc('kinojo_muspel_pins_v1',{p_credential:token,...params})
}
function draw(card,state,team){
 const slots=new Map(team.forces.flatMap(f=>f.parties.flatMap(p=>p.slots)).map(s=>[s.slotId,s]))
 for(const party of card.querySelectorAll('.sanctuary-management-force-party')){
  party.classList.add('pin-enabled')
  const head=party.querySelector('.sanctuary-management-force-party-head')
  if(!head)continue
  if(!head.querySelector('.pin-cell')){
   const h=document.createElement('span');h.className='pin-cell';h.textContent='고정';head.append(h)
  }
  for(const row of party.querySelectorAll('.sanctuary-management-force-slot.is-occupied')){
   const forceId=Number(row.closest('[data-sanctuary-support-force]')?.dataset.sanctuarySupportForce)
   const seat=Number(row.dataset.slotNumber)-1
   const id=Number(row.dataset.roleSlot||team.forces.find(f=>f.forceId===forceId)?.parties[Math.floor(seat/5)]?.slots[seat%5]?.slotId)
   const slot=slots.get(id),pin=state.slots[id]
   const label=document.createElement('label'),box=document.createElement('input')
   label.className='pin-cell';box.type='checkbox';box.checked=!!pin?.keep
   box.disabled=!slot||!pin||slot.revision!==pin.rev||!state.edit||!team.canEditRoster||!bridge().snapshot().writeEnabled
   box.setAttribute('aria-label',(slot?.character?.name||'참여자')+' 고정')
   label.title='매일 오전 5시에도 유지'
   label.append(box)
   const prior=row.querySelector('.pin-cell')
   if(prior)prior.replaceWith(label);else row.append(label)
   box.onchange=async()=>{
    const keep=box.checked;box.disabled=true
    try{
     const updated=await api({p_slot:id,p_rev:pin.rev,p_keep:keep})
     if(updated.slots?.[id]?.keep!==keep)throw Error('편성이 변경됐어요. 다시 확인해 주세요.')
     pin.keep=keep
     window.KinojoToast?.success?.(keep?'고정했어요.':'고정 해제 · 다음 오전 5시에 비워져요.')
    }catch(e){
     box.checked=!keep
     if(window.KinojoToast?.error)window.KinojoToast.error(e.message)
     else alert(e.message)
    }finally{box.disabled=false}
   }
  }
 }
}
// The legacy document capture handler opens boss roles for row clicks.
for(const type of ['click','keydown'])window.addEventListener(type,e=>{
 if(e.target.closest?.('[data-sanctuary-team="13"] label.pin-cell'))e.stopPropagation()
},true)
async function refresh(){
 const stamp=++ticket,card=list.querySelector('[data-sanctuary-team="13"]'),team=bridge()?.findTeam(13)
 if(!card||!team||bridge().snapshot()?.publicRead)return
 try{
 const state=await api()
 if(stamp===ticket&&state.slots&&card.isConnected)draw(card,state,team)
 }catch(e){if(stamp===ticket)window.KinojoToast?.error?.('쿠르 팀 고정 상태를 불러오지 못했어요.')}
}
new MutationObserver(refresh).observe(list,{childList:true})
window.KinojoMuspelPins={refresh}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
refresh()
})()
