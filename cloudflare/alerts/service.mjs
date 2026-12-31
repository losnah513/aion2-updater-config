export function gate(record,now=Date.now()){
 const data=record?.data
 const windows=[]
 let blocked=false
 const age=now-record?.checked
 let fresh=!!data?.ready && !data.seed?.length && !!data.items?.length && age>=0 && age<=150000
 for(const item of data?.items||[]){
  if(item.phase==='review'||!item.readAt) fresh=false
  if(!pending(item))continue
  const start=Date.parse(item.start),end=item.end?Date.parse(item.end):null
  if(!Number.isFinite(start)||(end!==null&&!(end>start)))fresh=false
  if(item.phase==='active'||now>=start)blocked=true
  windows.push([start,end,item.phase])
 }
 return {now,fresh,blocked:blocked||!fresh,windows}
}
export class Notices {
 constructor(ctx){this.ctx=ctx}
 async fetch(request){
  const storage=this.ctx.storage
  if(request.method==='POST'){
   await this.ctx.blockConcurrencyWhile(async()=>{
    const now=Date.now()
    const old=await storage.get('state')
    if(old?.retryAt>now)return
    try{
     const {data}=await collect(old?.data||{},now)
     await storage.put('state',{data,checked:now})
     if(!data.ready||!old?.data?.ready)console.log('notice sync',data.items.length,data.seed.length,data.ready)
    }catch(e){
     console.warn('notice sync failed',/^(HTTP \d{3}|empty|gap|detail|oversize)$/.test(e.message)?e.message:e.name)
     await storage.put('state',{data:old?.data,checked:0,retryAt:now+1000*Math.max(30,e.retry||0)})
    }
   })
   return new Response(null,{status:204})
  }
  const body=gate(await storage.get('state'))
  return Response.json(body,{headers:{'cache-control':'no-store'},status:body.fresh?200:503})
 }
}
function instance(env){return env.NOTICES.get(env.NOTICES.idFromName('aion2-ko'))}
export default {
 async scheduled(event,env){await instance(env).fetch('https://internal/',{method:'POST'})},
 async fetch(req,env){
  if(req.method!=='GET'||new URL(req.url).pathname!=='/v1/gate')return new Response(null,{status:404})
  return instance(env).fetch('https://internal/')
 }
}
