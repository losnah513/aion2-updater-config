// The native view owns the form, validation and confirmation of input resets.
// The surrounding website owns the session and the shared character picker.
(()=>{
 const frame=document.getElementById('petView')
 const picker=document.getElementById('arcanaImportDialog')
 const token=()=>window.KinojoAuth?.getToken?.()||''
 const carousel=ArcanaApp.characterCarousel
 let current,attached
 const adapter={
  emblemUrl:icon=>icon,dialog:picker,
  status:document.getElementById('arcanaImportStatus'),
  list:document.getElementById('arcanaImportList'),
  getToken:token,
  invoke:(name,payload)=>window.KinojoSupabaseClientCore.invokeEdgeFunction(name,payload,{timeoutMs:20000}),
  isCurrent:r=>r===current&&picker.open&&r.token===token()&&r.doc===frame.contentDocument,
  loadCharacter(r,c){
   if(!adapter.isCurrent(r))return
   picker.close()
   const doc=r.doc,form=doc.getElementById('lookup')
   doc.getElementById('kjChoice').showModal()
   form.querySelector('input').value=c.characterName+'['+c.serverName+']'
   try{doc.defaultView.applyProfile(c,c.characterName,c.serverName)}
   catch{form.requestSubmit()}
  }
 }
 document.getElementById('arcanaImportClose').onclick=()=>picker.close()
 picker.onclick=e=>{if(e.target===picker)picker.close()}
 window.addEventListener('kinojo:auth-changed',()=>{if(current?.token!==token())picker.close()})
 function attach(){
  const doc=frame.contentDocument
  if(!doc||attached===doc||typeof doc.defaultView.applyProfile!=='function')return
  attached=doc
  picker.close()
  const choice=doc.getElementById('kjChoice'),form=doc.getElementById('lookup')
  const banner=doc.querySelector('.kj-welcome')
  KinojoLookup.bind(choice,doc.getElementById('kjSwitch'))
  const submit=form.onsubmit
  let pending
  choice.addEventListener('close',()=>{pending=null;KJLookup.flow(banner,'')})
  form.onsubmit=async e=>{
   const request=pending={}
   KJLookup.flow(banner,'캐릭터 확인 중')
   try{await submit.call(form,e)}
   finally{if(pending===request)KJLookup.flow(banner,'')}
  }
  doc.getElementById('dvMine').onclick=()=>{
   choice.close()
   KJLookup.mine(async()=>{
    if(frame.contentDocument!==doc||!token()||picker.open)return
    const request=current={token:token(),doc}
    carousel.beginList(adapter,request)
    picker.showModal()
    try{
     const rows=(await carousel.members(adapter,request.token)).filter(c=>c.characterName&&c.serverName)
     if(!adapter.isCurrent(request))return
     if(rows.length)return carousel.show(adapter,request,rows)
     carousel.endList(adapter,request)
     adapter.status.textContent='계정에 연결된 캐릭터가 없어요. 내 정보에서 캐릭터 연결을 확인해 주세요.'
    }catch{
     if(!adapter.isCurrent(request))return
     carousel.endList(adapter,request)
     adapter.status.textContent='목록을 불러오지 못했어요. 다시 시도해 주세요.'
    }
   })
  }
 }
 frame.addEventListener('load',attach)
 attach()
})()
