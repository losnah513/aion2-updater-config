import assert from 'node:assert/strict'
import service,{gate,Notices} from './worker.mjs'
const now=Date.now(), start=now+300000
const item={readAt:now,phase:'planned',start:new Date(start).toISOString(),end:new Date(start+60000).toISOString()}
const record={checked:now,data:{ready:true,seed:[],items:[item]}}
assert.equal(gate(record,now).blocked,false)
assert.equal(gate(record,now).windows[0][0],start)
assert.equal(gate(record,now+150001).fresh,false)
for(const phase of ['active','planned','extended','review','done','cancelled']){
 item.phase=phase
 record.checked=start+90000
 assert.equal(gate(record,record.checked).blocked,!['done','cancelled'].includes(phase))
}
const db=new Map()
db.put=db.set.bind(db)
const obj=new Notices({storage:db,blockConcurrencyWhile:fn=>fn()})
const env={NOTICES:{idFromName:x=>x,get:()=>({fetch:(url,init)=>obj.fetch(new Request(url,init))})}}
const get=()=>service.fetch(new Request('https://example.org/v1/gate'),env)
assert.equal((await get()).status,503)
assert.equal((await service.fetch(new Request('https://example.org/v1/gate',{method:'POST'}),env)).status,404)
assert.equal((await service.fetch(new Request('https://example.org/'),env)).status,404)
const rows=Array.from({length:20},(_,i)=>({
 id:i.toString(16).padStart(24,'0'),title:'일반 공지',statusCode:1,visibilityCode:1,
 timestamps:{postedAt:new Date(now-i*1000).toISOString()}
}))
global.fetch=async (url,options)=>{
 assert.equal(options.redirect,'manual')
 assert.equal(new URL(url).hostname,'api-community.plaync.com')
 if(url.includes('moreArticle'))return Response.json({contentList:rows})
 const id=url.split('/').pop()
 return Response.json({article:{content:{id,content:'안내'},contentMeta:{title:'일반 공지'}}})
}
for(let n=1;n<=4;n++){
 await service.scheduled({},env)
 assert.equal(db.get('state').data.items.length,n*5)
 assert.equal((await get()).status,n===4?200:503)
}
global.fetch=async()=>new Response(null,{status:302,headers:{location:'https://example.org/'}})
await service.scheduled({},env)
assert.equal((await get()).status,503)
db.clear()
const mock=process.argv[2]
if(mock){
 const {readFileSync}=await import('node:fs')
 const list=JSON.parse(readFileSync(mock+'/list.json')).contentList.filter(r=>r.title.includes('점검'))
 global.fetch=async url=>url.includes('moreArticle')?Response.json({contentList:list}):new Response(readFileSync(mock+'/'+url.split('/').pop()+'.json'))
 for(let i=0;i<2;i++)await service.scheduled({},env)
 console.log(db.get('state').data?.items.map(r=>r.phase))
 assert.equal((await get()).status,200)
}
global.fetch=async()=>new Response(null,{status:503})
await service.scheduled({},env)
assert.equal((await get()).status,503)
console.log('gate OK')
