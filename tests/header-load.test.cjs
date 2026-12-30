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
      async fetchText(url){
        calls.push(url.split('/').pop());
        const status=responses.shift()||200;
        return {res:{ok:status===200,status},text:JSON.stringify(status===200?{ok:true}:{code:'57014'})};
      },
      async invokeEdgeFunction(name,{action}){calls.push(action);if(failures.length)throw failures.shift();return {ok:true}}
    }
  };
  const context=vm.createContext({window,setTimeout:(fn,ms)=>{if(ms<1500)queueMicrotask(fn)}});
  for(const name of ['rpc','features'])vm.runInContext(fs.readFileSync('core/kinojo-supabase-'+name+'.js','utf8'),context);
  return {api:window.KinojoSupabase,rpc:window.KinojoSupabaseRpcCore.rpc,calls,responses,failures,switchUser(){account++}};
}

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
