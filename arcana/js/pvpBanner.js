// Web simulator only. Keep the shared application importer and solver untouched.
(() => {
 const A=window.ArcanaApp
 if(!A?.characterImport||!A.snapshotCache)return
 const importer=A.characterImport, cache=A.snapshotCache
 const bar=document.querySelector('.arcana-character-entry'),name=document.querySelector('#arcanaCharacterName')
 if(!bar||!name)return
 const tip=document.createElement('div')
 tip.id='arcanaPvpWarning';tip.setAttribute('role','status')
 tip.innerHTML='<span><b>PVP</b> 세팅<span>으로 <em>확인됩니다.</em></span></span>'
 tip.setAttribute('aria-label','PVP 세팅으로 확인됩니다.')
 const triangle='<svg aria-hidden="true" viewBox="0 0 32 32"><path fill="#ffca05" stroke="#ffffff" stroke-width="1.65" stroke-linejoin="round" d="M13.6 4.5Q16 .5 18.4 4.5L30 25Q32 29 27.5 29H4.5Q0 29 2 25Z"/><path stroke="#ffffff" stroke-width="3.3" stroke-linecap="round" d="M16 11V18M16 23v.1"/></svg>'
 tip.insertAdjacentHTML('afterbegin',triangle)
 tip.insertAdjacentHTML('beforeend',triangle)
 bar.append(tip)

 function fit(){
   if(!bar.hasAttribute('data-arcana-pvp')||!bar.offsetWidth)return
   const edge=bar.getBoundingClientRect()
   // Keep the existing grid. Ellipsize long names before squeezing recommendations.
   const reserve=Math.max(45,Math.floor(edge.width)-144)+'px'
   if(bar.style.getPropertyValue('--pvp-name-limit')!==reserve)bar.style.setProperty('--pvp-name-limit',reserve)
   const end=[...bar.children].find(el=>el.matches('.kj-inline-plans,.kj-analysis-brief')&&el.offsetWidth)
   const right=end?end.getBoundingClientRect().left-edge.left-7:edge.width-6
   const left=name.getBoundingClientRect().right-edge.left+8
   let width=right-left
   const stack=width<108||(bar.hasAttribute('data-result')&&width<142)
   if(stack)width=right-7
   const compact=stack&&width<185
   const tall=edge.height>52
   const two=!stack&&width<254
   // Fit the full message, a two-line version or the compact label below the name.
   let size=Math.min(tall?46:30,(width-6)/14.8)
   if(two)size=Math.min(18.5,(width-7)/8.9)
   if(stack)size=Math.min(15,width/(compact?7.25:13.8))
   tip.style.setProperty('--signal-size',size+'px')
   tip.style.left=(stack?10+width/2:Math.max(left+width/2,Math.min(edge.width/2,right-size*7.25)))+'px'
   bar.toggleAttribute('data-pvp-stack',stack)
   bar.toggleAttribute('data-pvp-compact',compact)
   bar.toggleAttribute('data-pvp-two',two)
 }
 const watch=new ResizeObserver(fit)
 function watchLayout(){
   for(const el of [bar,name,...bar.querySelectorAll('.kj-inline-plans,.kj-analysis-brief')])watch.observe(el)
   fit()
 }
 watchLayout()
 new MutationObserver(watchLayout).observe(bar,{childList:true,attributes:true,attributeFilter:['data-result','data-arcana-pvp','data-flow']})

 // An equal skill signature can still have a different title. Always use
 // the final classification, even when finish() keeps the editable preview.
 function show(enabled){
   bar.toggleAttribute('data-arcana-pvp',enabled)
   if(!enabled){
     bar.style.removeProperty('--pvp-name-limit')
     for(const key of ['data-pvp-stack','data-pvp-compact','data-pvp-two'])bar.removeAttribute(key)
   }else fit()
 }
 const finish=importer.finish
 importer.finish=function(request,lookup,snapshot,cached){
   if(!this.isCurrent(request))return
   const result=finish.apply(this,arguments)
   const ready=cached!=='preview'&&cached!=='previous'&&!request.partial&&
     snapshot.detailRefresh?.status!=='partial_failed'&&snapshot.skillSources&&A.state.importedCharacter
   show(!!ready&&snapshot.arcanaGear==='PVP')
   return result
 }
 const clear=importer.clear
 importer.clear=function(){
   show(false)
   return clear.apply(this,arguments)
 }

 // The public device-only path can reuse its own verified result. Update
 // just that row, preserving the shared cache's projection and expiration.
 const write=cache.write
 cache.write=async function(key,data){
   await write.call(this,key,data)
   if(key[0]!=='public'||!data.skillSources||data.detailRefresh?.status==='partial_failed')return
   const setting=['PVP','PVE'].includes(data.arcanaGear)?data.arcanaGear:'UNKNOWN'
   await this.run('readwrite',store=>{
     const current=store.get(key)
     current.onsuccess=()=>{
       const row=current.result
       if(row?.snapshot?.detailRefresh?.refreshedAt!==data.detailRefresh?.refreshedAt||!row?.snapshot)return
       row.snapshot.arcanaGear=setting
       store.put(row)
     }
     return current
   })
 }
})()
