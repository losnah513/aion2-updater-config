(()=>{
'use strict'
if(window.KinojoWeekly)return
const get=id=>document.getElementById(id),add=get('sanctuaryManagementAddTeam'),list=get('sanctuaryManagementTeamList')
if(!add||!list)return
const root=document.createElement('div'),dialog=document.createElement('dialog')
list.before(root);document.body.append(dialog)
dialog.style.cssText='width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;overflow:hidden'
dialog.setAttribute('aria-label','성역 임시팀')
const style=document.createElement('style')
dialog.id='kinojoWeeklyModal'
style.textContent='#kinojoWeeklyModal::backdrop{background:#11254299;backdrop-filter:blur(4px)}body:has(#kinojoWeeklyModal[open]){overflow:hidden}#kinojoWeeklyModal:not([open]){display:none!important}'
document.head.append(style)
const bridge=()=>window.KinojoSanctuaryManagementDraftBridge,scope=()=>String(window.KinojoSanctuaryManagementCopyBridge?.selectedSanctuary()?.code||bridge()?.snapshot()?.selectedSanctuaryCode||'')
let seq=0,current='',batch=null,frame=null
async function call(code,save=null){
 if(!code||code!==scope())throw Error('성역을 다시 선택해 주세요.')
 const session=window.KinojoAuthSessionCore?.getSession?.()||window.KinojoAuth?.getSession?.()||JSON.parse(localStorage.getItem('kinojo_login_session_v1')||'{}')
 const response=await window.KinojoSupabaseRpcCore.rpc('kinojo_sanctuary_temporary_v1',{p_credential:session?.token||session?.sessionToken||'',p_scope:code,p_save:save})
 if(code!==scope())throw Error('성역이 변경되었어요.')
 return response
}
function render(){
 root.replaceChildren()
 for(const [i,t] of batch.teams.entries()){
 const button=document.createElement('button')
 button.type='button';button.className='kinojo-btn secondary'
 button.style.cssText='display:flex;align-items:center;justify-content:space-between;width:100%;margin:8px 0;padding:12px 14px;height:auto'
 button.textContent='임시팀 '+(batch.teams.length-i)+'  ·  '+t.body.size+'포스  ·  '+Object.keys(t.body.members).length+'/'+10*t.body.size+'명'
 const label=document.createElement('span');label.textContent='참여 명단';button.append(label)
 button.onclick=()=>open(t);root.append(button)
 }
}
async function refresh(){
 const ticket=++seq,code=scope(),snap=bridge()?.snapshot()
 if(current!==code||!snap||snap.publicRead){batch=null;root.replaceChildren();if(dialog.open)dialog.close()}
 current=code
 if(!code||!snap?.readEnabled||snap.publicRead)return
 try{const res=await call(code);if(seq===ticket){batch=res;render()}}
 catch(e){if(seq===ticket){batch=null;root.replaceChildren();const retry=document.createElement('button');retry.className='kinojo-btn secondary';retry.textContent='임시팀 다시 불러오기';retry.onclick=refresh;root.append(retry)}}
}
function open(row){
 if(dialog.open)return
 const code=scope(),week=current===code?batch?.week:null
 frame=document.createElement('iframe')
 frame.title='성역 팀 편성';frame.style.cssText='display:block;width:100%;height:100%;border:0;background:transparent'
 frame.src='/sanctuary/temporary/editor.html?v=26121708'
 frame.onload=()=>{
 const w=frame?.contentWindow
 if(!w?.mountWeekly){dialog.close();window.KinojoToast?.error?.('팀 편집기를 다시 열어 주세요.');return}
 w.mountWeekly({row,code,servers:window.KinojoSupabaseRpcCore.rpc('kinojo_web_legion_tree_server_reference_v372',{},{timeoutMs:3500}).catch(()=>null),close:()=>dialog.close(),fixed:()=>{dialog.close();window.KinojoSanctuaryManagementDraftUI.openMode(add)},
 search:name=>bridge().searchCharacter(0,name),
 save:async(id,rev,body)=>{
 const baseWeek=week||(await call(code)).week
 const res=await call(code,{week:baseWeek,id,rev,body})
 ++seq;batch=res;render();return res.teams.find(t=>t.id===id)
 }})
 }
 dialog.replaceChildren(frame);dialog.showModal()
}
dialog.onclose=()=>{dialog.replaceChildren();frame=null}
add.addEventListener('click',e=>{if(!add.disabled&&scope()&&window.KinojoSanctuaryManagementDraftUI){e.stopImmediatePropagation();open(null)}},true)
new MutationObserver(refresh).observe(list,{childList:true})
window.KinojoWeekly={refresh}
refresh()
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!dialog.open)refresh()})
function rollover(){const now=new Date(Date.now()+32400000),days=(3-now.getUTCDay()+7)%7||7
 setTimeout(()=>{if(dialog.open)dialog.close();root.replaceChildren();batch=null;refresh();rollover()},days*86400000-now.getTime()%86400000+1000)}
rollover()
})()
