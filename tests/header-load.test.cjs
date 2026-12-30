const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {test}=require('node:test');

function environment(){
  const calls=[];
  let responses=[],failures=[];
  let account=1;
  const window={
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
