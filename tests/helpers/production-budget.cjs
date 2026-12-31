'use strict';
// Browser fixtures must handle their own traffic. This is the last handler,
// at context level, after page fixtures. Never persist credentials or bodies.
const {origin,hostname}=new URL(require('../../config.json').supabase.url);
const isProduction=url=>url.origin===origin;
const roster=new Set(['kinojo_web_roster_list_v465','kinojo_web_roster_family_v465',
  'kinojo_web_roster_images_v467','kinojo_web_legion_tree_server_reference_v372']);
const publicMedia=u=>u.pathname.startsWith('/storage/v1/object/public/');
const isBanner=(u,method)=>['GET','OPTIONS','HEAD'].includes(method)&&
  (u.pathname==='/functions/v1/kinojo-banner-media'||publicMedia(u));
function createBudget({limit=40,interval=500,now=Date.now,sleep=ms=>new Promise(r=>setTimeout(r,ms))}={}){
  let tail=Promise.resolve(),next=0,stopped=false;
  const stats={sent:0,reused:0,blocked:0};
  const reads=new Map();
  function read(key,fetch){
    if(stopped)return Promise.reject(new Error('Production checks paused'));
    if(reads.has(key)){stats.reused++;return reads.get(key)}
    if(reads.size>=limit){stopped=true;return Promise.reject(new Error('Production request budget reached'))}
    const result=tail.then(async()=>{
      if(stopped)throw new Error('Production checks paused');
      if(now()<next)await sleep(next-now());
      const start=now();
      next=start+interval;
      stats.sent++;
      try{
        const response=await fetch();
        if(response.status===429||response.status>=500||now()-start>=5000)stopped=true;
        return response;
      }catch(e){stopped=true;throw e}
    });
    reads.set(key,result);
    tail=result.then(()=>{},()=>{});
    return result;
  }
  return {stats,read,get stopped(){return stopped}};
}
const budget=createBudget();
const installed=new WeakSet();
async function protect(context,{liveRoster=false}={}){
  if(installed.has(context))return;
  installed.add(context);
  if(context.routeWebSocket)await context.routeWebSocket(u=>u.hostname===hostname,ws=>ws.close());
  await context.route(isProduction,async route=>{
    const request=route.request(),url=new URL(request.url()),method=request.method();
    const rpc=url.pathname.split('/').pop();
    const rosterRead=method==='POST'&&url.pathname==='/rest/v1/rpc/'+rpc&&roster.has(rpc);
    const image=method==='GET'&&publicMedia(url);
    if(!liveRoster||(!rosterRead&&!image)){
      budget.stats.blocked++;
      return route.abort('blockedbyclient');
    }
    // Replay only anonymous roster projections for the same inputs within this run.
    const headers=await request.allHeaders();
    if(headers.cookie||headers['x-session-token']||headers.authorization&&
       headers.authorization!=='Bearer '+require('../../config.json').supabase.publishableKey){
      return route.abort('blockedbyclient');
    }
    const key=JSON.stringify([method,url.href,request.postData(),headers.origin,headers.accept]);
    try{
      const result=await budget.read(key,async()=>{
        const res=await route.fetch({timeout:10000,maxRedirects:0,maxRetries:0});
        try{
          const {status,body}={status:res.status(),body:await res.body()};
          const h=res.headers();
          if(h['set-cookie']||body.length>4*1024*1024||status>=300&&status<400)
            throw new Error('Unexpected public response');
          return {status,body,headers:{'content-type':h['content-type']||'application/octet-stream',
            'access-control-allow-origin':h['access-control-allow-origin']||'*'}};
        }finally{await res.dispose()}
      });
      await route.fulfill(result);
    }catch{await route.abort('failed').catch(()=>{})}
    if(budget.stopped)process.exitCode=1;
  });
}
module.exports={protect,isBanner,isProduction,createBudget,budget};
