const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {test}=require('node:test');

function environment(){
  const calls=[];
  let responses=[],failures=[];
  let account=1;
  const window={
    KinojoAuthSessionCore:{getSession:()=>window.KinojoAuth.getSession()},
    KinojoAuth:{getSession:()=>({token:'kws_'+String(account).repeat(44)})},
    KinojoSupabaseClientCore:{
      ensureConfig:async()=>({url:'https://example.invalid'}),headers:()=>({}),
      async fetchText(url,init,options){
        timeouts.push(options.timeoutMs);
        calls.push(url.split('/').pop());
        const status=responses.shift()||200;
        return {res:{ok:status===200,status},text:JSON.stringify(status===200?{ok:true}:{code:'57014'})};
      },
      async invokeEdgeFunction(name,{action}){calls.push(action);if(failures.length)throw failures.shift();return {ok:true}}
    }
  };
  const timeouts=[];
  let clock=0;
  const context=vm.createContext({window,Date:class extends Date{static now(){return clock}},setTimeout:(fn,ms)=>{if(ms<1500){clock+=ms;queueMicrotask(fn)}}});
  for(const name of ['rpc','features'])vm.runInContext(fs.readFileSync('core/kinojo-supabase-'+name+'.js','utf8'),context);
  return {api:window.KinojoSupabase,rpc:window.KinojoSupabaseRpcCore.rpc,calls,responses,failures,timeouts,switchUser(){account++}};
}

test('family rankings retry once within the original deadline and respect cancellation',async()=>{
  const {rpc,responses,timeouts}=environment();
  const read=(timeoutMs,signal)=>rpc('kinojo_web_get_hof_family_rankings_v541',{},{timeoutMs,signal});
  responses.push(500,200,500,500,500,403,500);
  await read(15000);
  assert.equal(timeouts[0],15000);
  assert.ok(timeouts[1]<=14500&&timeouts[1]>14000);
  await assert.rejects(read(15000));
  await assert.rejects(read(1100));
  await assert.rejects(read(15000));
  await assert.rejects(read(15000,{aborted:true}));
  assert.equal(timeouts.length,7);
});

test('header reads share requests only within one session and default time',async()=>{
  const {api,calls,switchUser}=environment();
  const read=()=>Promise.all([api.getNotificationSummary(),api.getMySanctuaryTopbar()]);
  await Promise.all([read(),read(),read()]);
  await read();
  assert.equal(calls.length,3);
  await api.getMySanctuaryTopbar({now:'2026-01-01T00:00:00Z'});
  assert.equal(calls.length,4);
  switchUser();
  await read();
  assert.equal(calls.length,7);
});

test('only retry a transient read once, never writes or cancelled requests',async()=>{
  const {rpc,calls,responses}=environment();
  const read='kinojo_web_get_legion_ranking';
  responses.push(500,200,500,500,500,403,500);
  await rpc(read,{});
  assert.equal(calls.length,2);
  await assert.rejects(rpc(read,{}));
  assert.equal(calls.length,4);
  await assert.rejects(rpc('kinojo_admin_event_notice_save',{}));
  await assert.rejects(rpc(read,{}));
  await assert.rejects(rpc(read,{},{signal:{aborted:true}}));
  assert.equal(calls.length,7);
});

test('a wrapped database timeout can recover but a validation error stops',async()=>{
  const {api,calls,failures}=environment();
  const fail=message=>Object.assign(new Error(message),{code:'SANCTUARY_REQUEST_FAILED',status:400});
  failures.push(fail('canceling statement due to statement timeout'));
  await api.getSanctuaryManagementBootstrap('test');
  assert.deepEqual(calls,['bootstrap','bootstrap']);
  failures.push(fail('invalid selection'));
  await assert.rejects(api.getSanctuaryManagementBootstrap('test'));
  assert.equal(calls.length,3);
});

test('same session sanctuary reads join only in flight, and do not share objects',async()=>{
  const {api,calls,switchUser}=environment();
  const read=()=>api.getSanctuaryManagementBootstrap('a');
  const first=read(),second=read();
  switchUser();
  const [a,b]=await Promise.all([first,second,read(),api.getSanctuaryManagementBootstrap('b')]);
  assert.notEqual(a,b);assert.equal(calls.length,3);
  await read();assert.equal(calls.length,4);
});

test('concurrent ranking reads share retry, but not filters or caller cancellation',async()=>{
  const {rpc,calls,responses}=environment();
  const read=(page,options)=>rpc('kinojo_web_get_legion_ranking',{p_page:page},options);
  responses.push(500,200);
  const values=await Promise.all(Array.from({length:12},()=>read(1)));
  assert.equal(calls.length,2);
  assert.notEqual(values[0],values[1]);
  await Promise.all([read(1),read(2),read(1,{signal:{aborted:false}})]);
  assert.equal(calls.length,5);
});

function publicFixture(){
  let user=1;
  let now=Date.parse('2026-12-30T14:59:59Z'),calls=0,fail=false;
  const data=new Map(),locks=new Map();
  const storage={get length(){return data.size},key:i=>[...data.keys()][i],removeItem:k=>data.delete(k),getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};
  const navigator={locks:{request(k,opts,read){
    const next=(locks.get(k)||Promise.resolve()).then(read);
    locks.set(k,next.catch(()=>{}));
    return next;
  }}};
  function tab(pathname='/',localStorage=storage){
    const window={KinojoAuthSessionCore:{getSession:()=>user?{token:'kws_'+String(user).repeat(44)}:null},localStorage,navigator,location:{pathname},KinojoSupabaseClientCore:{
      ensureConfig:async()=>({url:'https://example.invalid'}),headers:()=>({}),
      fetchText:async()=>{
        calls++;
        if(fail)throw Error('offline');
        const stats={totalVisits:calls,date:new Date(now+32400000).toISOString().slice(0,10)};
        return {res:{ok:true},text:JSON.stringify({ok:true,items:[calls],groups:[],stats})};
      }
    }};
    vm.runInNewContext(fs.readFileSync('core/kinojo-supabase-rpc.js','utf8'),
      {window,AbortSignal,Date:class extends Date{static now(){return now}}});
    return window.KinojoSupabaseRpcCore.rpc;
  }
  return {tab,data,setUser:n=>user=n,calls:()=>calls,tick:ms=>now+=ms,fail:value=>fail=value};
}
const master='kinojo_web_get_sanctuary_master',visit='kinojo_public_visit_summary_266',events='kinojo_web_event_notice_groups';
test('public reads only join exact presets, return copies and expire independently',async()=>{
  const f=publicFixture(),rpc=f.tab();
  const group=()=>rpc(events,{p_limit:10});
  const values=await Promise.all(Array.from({length:10},()=>rpc(master,{})));
  values[0].items.pop();
  assert.equal(values[1].items.length,1);
  await group();await rpc(visit,{});await rpc(visit,{});
  assert.equal(f.calls(),3);
  f.tick(1000);await rpc(visit,{});assert.equal(f.calls(),4,'KST midnight');
  f.tick(14000);await group();await rpc(master,{});assert.equal(f.calls(),5);
  f.tick(16000);await rpc(visit,{});assert.equal(f.calls(),6);
  f.tick(29000);await rpc(master,{});assert.equal(f.calls(),7);
  f.tick(-1000);await rpc(master,{});assert.equal(f.calls(),8);
});
test('separate browser contexts do not share, same-origin tabs share under a lock',async()=>{
  for(const count of [10,50,100]){
    const f=publicFixture();
    await Promise.all(Array.from({length:count},()=>f.tab()(visit,{})));
    assert.equal(f.calls(),1);
    const isolated=Array.from({length:count},()=>publicFixture());
    await Promise.all(isolated.map(o=>o.tab()(visit,{})));
    assert.equal(isolated.reduce((n,o)=>n+o.calls(),0),count);
  }
});
test('no persistent reuse for writes, notification, session, options, other arguments or admin',async()=>{
  const f=publicFixture(),rpc=f.tab(),admin=f.tab('/m/admin/index.html');
  for(let i=0;i<2;i++){
    await rpc(events,{p_limit:5});await rpc(master,{extra:true});
    await rpc(visit,{},{});await admin(master,{});
    await rpc('kinojo_web_notification_summary_v316',{});
    await rpc('kinojo_log_page_view',{});
  }
  assert.equal(f.calls(),12);assert.equal(f.data.size,0);
});
test('cache corruption, disabled storage and upstream failure do not duplicate a request',async()=>{
  const f=publicFixture(),rpc=f.tab();
  await rpc(visit,{});f.data.set([...f.data.keys()][0],'{');
  f.fail(true);await assert.rejects(rpc(visit,{}),/offline/);assert.equal(f.calls(),2);
  f.fail(false);await rpc(visit,{});assert.equal(f.calls(),3);
  const deny=()=>{throw Error('denied')};
  const locked=f.tab('/',{getItem:deny,setItem:deny});
  await locked(visit,{});await locked(visit,{});assert.equal(f.calls(),5);
});
test('master never persists or crosses sessions and old public copies are purged',async()=>{
  const f=publicFixture();
  f.data.set('kj:public:1:https://example.invalid:'+master,'old');
  f.setUser(0);
  const rpc=f.tab();
  assert.equal(f.data.size,0);
  await assert.rejects(rpc(master,{}),e=>e.status===401);
  assert.equal(f.calls(),0);
  f.setUser(1);
  const stale=rpc(master,{});
  f.setUser(2);
  await assert.rejects(stale,e=>e.status===401);
  const first=await rpc(master,{});
  assert.deepEqual(await rpc(master,{}),first);
  f.setUser(3);
  assert.notEqual((await rpc(master,{})).items[0],first.items[0]);
  assert.equal(f.data.size,0);
  f.setUser(0);
  await assert.rejects(rpc(master,{}),e=>e.status===401);
});
test('only one visible poll survives overlapping boot, session changes and a slow response',async()=>{
  const source=fs.readFileSync('ui/kinojo-common-ui.js','utf8');
  let id=0,calls=0,finish;
  const timers=new Map(),document={hidden:false};
  const ctx=vm.createContext({document,commonNotificationTimer:0,commonNotificationSeq:0,
    setTimeout:(fn,ms)=>{timers.set(++id,{fn,ms});return id},clearInterval:n=>timers.delete(n),
    setInterval:(fn,ms)=>{timers.set(++id,{fn,ms,repeat:true});return id},
    loadCommonNotificationSummary_:()=>{calls++;return new Promise(resolve=>{finish=resolve})}});
  vm.runInContext(source.slice(source.indexOf('  function scheduleCommonNotifications_'),source.indexOf('  function pageTimeId')),ctx);
  const schedule=()=>ctx.scheduleCommonNotifications_({});
  const fire=()=>{const [key,t]=[...timers][0];if(!t.repeat)timers.delete(key);return t.fn()};
  schedule();schedule();assert.equal(timers.size,1);
  const slow=fire();assert.equal(timers.size,1);
  assert.equal([...timers.values()][0].ms,30000);await fire();assert.equal(calls,1);
  document.hidden=true;schedule();finish();await slow;assert.equal(timers.size,0);
  document.hidden=false;schedule();const resumed=fire();finish();await resumed;
  assert.equal(calls,2);assert.equal(timers.size,1);
});
