'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createBudget,protect,isBanner,isProduction}=require('./helpers/production-budget.cjs');
const {interceptPuppeteerVisit}=require('./helpers/visitor-traffic');
const base=require('../config.json').supabase.url;
test('offline contexts isolate every unhandled production request including realtime',async()=>{
 let route,websocket,closed=0,blocked=0;
 const ctx={
  route:async(match,handler)=>{assert.equal(match(new URL(base)),true);route=handler},
  routeWebSocket:async(match,handler)=>{assert.ok(match(new URL(base.replace('https:','wss:'))));websocket=handler}
 };
 await protect(ctx);
 assert.ok(!isProduction(new URL('http://localhost:3000')));
 websocket({close:()=>closed++});
 for(const path of ['/rest/v1/rpc/kinojo_web_notification_summary_v316','/functions/v1/kinojo-home-bgm?action=playlist',
   '/functions/v1/kinojo-member-auth','/functions/v1/sanctuary-management','/functions/v1/kinojo-home-bgm?action=record-play']){
  const request={url:()=>base+path,method:()=>'POST',abort:async()=>blocked++};
  await route({request:()=>request,abort:request.abort});
  assert.equal(interceptPuppeteerVisit(request),true);
 }
 assert.equal(closed,1);assert.equal(blocked,10);
 const banner=new URL(base+'/functions/v1/kinojo-banner-media');
 assert.equal(isBanner(banner,'GET'),true);assert.equal(isBanner(banner,'POST'),false);
});
test('public projection replay is bounded, paced and single flight',async()=>{
 let time=0,active=0;
 const b=createBudget({now:()=>time,sleep:async ms=>{time+=ms},limit:2});
 const fetch=async()=>{assert.equal(active++,0);await Promise.resolve();active--;return {status:200}};
 await Promise.all(Array.from({length:50},(_,i)=>b.read(i%2,fetch)));
 assert.deepEqual(b.stats,{sent:2,reused:48,blocked:0});
 assert.equal(time,500);
 await assert.rejects(b.read('extra',fetch));
 assert.equal(b.stopped,true);
});
test('a timeout, 429, server error or slow response halts queued checks without retry',async()=>{
 for(const status of [0,429,503,200]){
  let t=0;
  const b=createBudget({now:()=>t});
  await Promise.allSettled([b.read('one',async()=>{
   if(!status)throw Error('timeout');
   if(status===200)t=5000;
   return {status};
  }),b.read('two',async()=>({status:200}))]);
  assert.equal(b.stats.sent,1);assert.ok(b.stopped);
 }
});
test('live roster scope denies unrelated actions and authenticated traffic',async()=>{
 let handler,blocked=0,sent=0,fulfilled=0;
 await protect({route:async(_,h)=>{handler=h}},{liveRoster:true});
 async function probe(path,headers={}){
  await handler({
    request:()=>({url:()=>base+path,method:()=>'POST',allHeaders:async()=>headers,postData:()=>'{}'}),
    fetch:async()=>{sent++;return {body:async()=>Buffer.from('{}'),headers:()=>({}),status:()=>200,dispose:async()=>{}}},
    fulfill:async()=>fulfilled++,abort:async()=>blocked++
  });
 }
 const path='/rest/v1/rpc/kinojo_web_roster_list_v465';
 await probe('/functions/v1/kinojo-member-auth');await probe(path,{cookie:'private'});
 await probe(path,{authorization:'Bearer private'});await probe(path);await probe(path);
 assert.deepEqual([sent,fulfilled,blocked],[1,2,3]);
});

test('BGM coalesces only pending public reads and separates caller CORS and writes',async()=>{
 const source=require('node:fs').readFileSync('supabase/functions/kinojo-home-bgm/index.ts','utf8');
 let run;const calls=[];
 require('node:vm').runInNewContext(require('node:module').stripTypeScriptTypes(source,{mode:'transform'}),{
  Deno:{serve(fn){run=fn},env:{get(){return 'fixture'}}},Response,Request,Headers,URL,AbortSignal,TextEncoder,TextDecoder,crypto,atob,btoa,
  fetch:async(_,options)=>{
    const body=JSON.parse(options.body);calls.push(body.p_action);
    await new Promise(resolve=>setImmediate(resolve));
    return Response.json({ok:true,image:'AA=='});
  }
 });
 const get=(action,origin='https://kinojo.info')=>run(new Request('https://fixture.test/?action='+action,{headers:{origin}}));
 const pair=await Promise.all([get('playlist'),get('playlist','https://www.kinojo.info')]);
 assert.equal(pair[0].headers.get('access-control-allow-origin'),'https://kinojo.info');
 assert.equal(pair[1].headers.get('access-control-allow-origin'),'https://www.kinojo.info');
 assert.deepEqual(calls,['playlist']);
 await get('playlist');
 await Promise.all([get('covers'),get('covers')]);
 const id='ffad2733-d0ef-4c98-8e1a-cccee1d9972a';
 await Promise.all([0,1].map(()=>get('cover&id='+id+'&v='+id)));
 assert.deepEqual(calls,['playlist','playlist','catalog','get']);
 await Promise.all([0,1].map(()=>run(new Request('https://fixture.test/?action=record-play&id='+id,{method:'POST',headers:{origin:'https://kinojo.info','content-type':'application/json'},body:JSON.stringify({id})}))));
 assert.deepEqual(calls.slice(4),['record-play','record-play']);
});
