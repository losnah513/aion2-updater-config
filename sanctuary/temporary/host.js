(()=>{
'use strict'
if(window.KinojoWeekly||!window.KinojoMountWeekly)return
const get=id=>document.getElementById(id),add=get('sanctuaryManagementAddTeam'),list=get('sanctuaryManagementTeamList')
const tabs=get('sanTeamSwitch'),bar=get('sanTeamBar')
if(!add||!list||!tabs||!bar)return
const panel=document.createElement('div'),style=document.createElement('style')
panel.id='sanWeeklyRoster'
list.before(panel)
style.textContent='#sanWeeklyRoster:empty,#sanWeeklyRoster.active+#sanctuaryManagementTeamList,#sanTeamBar.weekly #sanEditCurrent,#sanTeamBar.weekly #sanLeaveActions{display:none!important}body.weekly-input{overflow:hidden}'
document.head.append(style)
const bridge=()=>window.KinojoSanctuaryManagementDraftBridge,scope=()=>String(window.KinojoSanctuaryManagementCopyBridge?.selectedSanctuary()?.code||bridge()?.snapshot()?.selectedSanctuaryCode||'')
let seq=0,current='',batch=null,selected=null,view=null,composer=null,reference=null
async function call(code,save=null){
 if(!code||code!==scope())throw Error('성역을 다시 선택해 주세요.')
 const session=window.KinojoAuthSessionCore?.getSession?.()||window.KinojoAuth?.getSession?.()||JSON.parse(localStorage.getItem('kinojo_login_session_v1')||'{}')
 const response=await window.KinojoSupabaseRpcCore.rpc('kinojo_sanctuary_temporary_v1',{p_credential:session?.token||session?.sessionToken||'',p_scope:code,p_save:save})
 if(code!==scope())throw Error('성역이 변경되었어요.')
 return response
}
function lock(flag){document.body.classList.toggle('weekly-input',flag)}
function dispose(item){
 if(!item)return
 item.controller.abort();item.node.remove()
 if(item===composer)composer=null
 if(item===view)view=null
}
function fixed(){
 selected=null;dispose(view);panel.classList.remove('active');bar.classList.remove('weekly')
 for(const b of tabs.querySelectorAll('[data-weekly-tab]'))b.setAttribute('aria-pressed','false')
}
function highlight(){
 bar.classList.add('weekly');panel.classList.add('active')
 for(const b of tabs.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.weeklyTab===selected.id))
}
function mount(row){
 const code=scope(),week=current===code?batch?.week:null
 const node=document.createElement('div'),root=node.attachShadow({mode:'open'}),controller=new AbortController()
 const item={node,controller}
 root.innerHTML='<link rel="stylesheet" href="/sanctuary/temporary/weekly.css?v=26121726"><div id="result"></div><dialog id="modal" aria-label="새 일정"></dialog><div id="toast" role="status"></div>'
 const css=root.querySelector('link')
 css.onerror=()=>{if(controller.signal.aborted)return;dispose(item);if(row){fixed();render()}window.KinojoToast?.error?.('편성 화면을 다시 열어 주세요.')}
 css.onload=()=>{
 if(controller.signal.aborted)return
 reference??=window.KinojoSupabaseRpcCore.rpc('kinojo_web_legion_tree_server_reference_v372',{},{timeoutMs:3500}).catch(()=>{reference=null;return null})
 item.editor=window.KinojoMountWeekly(root,{row,code,servers:reference,
 lock:flag=>{if(!controller.signal.aborted)lock(flag)},
 close:()=>dispose(item),
 fixed:()=>{dispose(item);lock(false);window.KinojoSanctuaryManagementDraftUI.openMode(add)},
 search:name=>bridge().searchCharacter(0,name),
 save:async(id,rev,body)=>{
 const baseWeek=week||(await call(code)).week
 const res=await call(code,{week:baseWeek,id,rev,body})
 if(controller.signal.aborted)throw Error('성역이 변경되었어요.')
 ++seq;batch=res;return res.teams.find(t=>t.id===id)
 },
 selected:saved=>{
 if(item===composer){dispose(view);composer=null;view=item;panel.replaceChildren(node);lock(false)}
 selected=saved;render()
 }
 },controller.signal)
 }
 if(row){view=item;panel.replaceChildren(node)}
 else{composer=item;document.body.append(node)}
}
function choose(t){
 if(selected?.id!==t.id){dispose(view);selected=t;mount(t)}
 highlight()
}
function render(retry=false){
 const hasFixed=!!list.querySelector('[data-sanctuary-team]')
 const items=batch?.teams||[]
 for(const old of tabs.querySelectorAll('[data-weekly-tab]'))old.remove()
 if(!hasFixed){
  tabs.replaceChildren();get('sanEditCurrent').hidden=true
 }
 bar.hidden=!hasFixed&&!items.length&&!retry
 if(retry){
  const b=document.createElement('button');b.type='button';b.dataset.weeklyTab='retry';b.textContent='임시팀 새로고침'
  b.onclick=e=>{e.stopPropagation();refresh()};tabs.append(b)
 }
 items.forEach((t,i)=>{
  const b=document.createElement('button')
  b.type='button';b.dataset.weeklyTab=t.id;b.textContent='임시팀 '+(items.length-i)
  b.title=b.textContent+' · '+t.body.size+'포스 · '+Object.keys(t.body.members).length+'/'+10*t.body.size+'명'
  b.setAttribute('aria-controls',panel.id);b.setAttribute('aria-pressed','false')
  b.onclick=e=>{e.stopPropagation();choose(t)};tabs.append(b)
 })
 const match=items.find(t=>t.id===selected?.id)
 if(match){
  if(match.rev!==selected.rev&&!view?.editor?.dirty()&&!view?.editor?.busy()&&!document.body.classList.contains('weekly-input')){fixed();choose(match)}
  else highlight()
 }else if(!hasFixed&&items.length)choose(items[0])
 else if(selected){fixed();const b=tabs.querySelector('button:not([data-weekly-tab])');if(b)b.click()}
}
new MutationObserver(records=>{
 if(batch?.teams.length&&current===scope()&&!tabs.querySelector('[data-weekly-tab]')&&
    records.some(r=>Array.from(r.removedNodes).some(n=>n.dataset?.weeklyTab!==undefined)))render()
}).observe(tabs,{childList:true})
function reset(){
 dispose(composer);fixed();lock(false);batch=null;reference=null;render()
}
async function refresh(){
 const ticket=++seq,code=scope(),snap=bridge()?.snapshot()
 if(current!==code||!snap?.readEnabled||snap.publicRead)reset()
 current=code
 if(!code||!snap?.readEnabled||snap.publicRead)return
 try{const res=await call(code);if(seq===ticket){batch=res;render()}}
 catch(e){if(seq===ticket){reset();render(true)}}
}
function leave(e){
 if(!selected)return
 if(view?.editor?.busy()||(view?.editor?.dirty()&&!confirm('저장하지 않은 기믹 변경을 취소할까요?'))){e.stopImmediatePropagation();e.preventDefault();return}
 fixed()
}
tabs.addEventListener('click',e=>{if(e.target.closest('button:not([data-weekly-tab])'))leave(e)},true)
document.addEventListener('click',e=>{if(e.target.closest('[data-week-team],.san-day,#sanScope button'))leave(e)},true)
add.addEventListener('click',e=>{if(!add.disabled&&scope()&&window.KinojoSanctuaryManagementDraftUI){e.stopImmediatePropagation();if(!composer)mount(null)}},true)
new MutationObserver(refresh).observe(list,{childList:true})
window.KinojoWeekly={refresh}
refresh()
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!document.body.classList.contains('weekly-input'))refresh()})
function rollover(){const now=new Date(Date.now()+32400000),days=(3-now.getUTCDay()+7)%7||7
 setTimeout(()=>{reset();refresh();rollover()},days*86400000-now.getTime()%86400000+1000)}
rollover()
})()
