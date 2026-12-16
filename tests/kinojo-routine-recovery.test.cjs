// node --test tests/kinojo-routine-recovery.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {stripTypeScriptTypes} = require('node:module');
function edge(name, ctx={}) {
 const file=path.join(__dirname,'../supabase/functions',name,'index.ts');
 const src=stripTypeScriptTypes(fs.readFileSync(file,'utf8')).replace(/export\s*\{\s*\};?/g,'');
 const env=vm.createContext({Deno:{serve(){},env:{get(){}}}, TextEncoder,TextDecoder,URL,crypto:require('node:crypto').webcrypto,setTimeout:fn=>fn(),...ctx});
 vm.runInContext(src,env);
 return env;
}
test('start retries transient database errors with same run ID and bounded attempts',async()=>{
 const env=edge('scheduled-maintenance-control');
 const seen=[];
 env.rpc=async(n,b)=>{seen.push(b);return {ok:false,sqlState:'57014'}};
 await env.startOnce('sample');
 assert.deepEqual(seen.map(x=>x.p_attempt),[0,1,2]);
 assert.ok(seen.every(x=>x.p_id==='sample'));
 seen.length=0;
 env.rpc=async(n,b)=>{seen.push(b);return {ok:false,code:'STALE_RUN'}};
 await env.startOnce('sample');assert.equal(seen.length,1);
});
test('skipped recovery never dispatches workers',async()=>{
 const env=edge('scheduled-maintenance-control');
 env.rpc=async()=>({ok:true,skipped:true});
 env.callEdge=()=>assert.fail();
 assert.ok((await env.resumeStalled('')).skipped);
});
test('equipment verdicts do not infer absent fields',()=>{
 const env=edge('character-refresh-worker');
 assert.equal(env.missingOfficialFields({gearType:'PVP',itemLevel:5,combatPower:9}),'');
 assert.equal(env.missingOfficialFields({gearType:'UNKNOWN',itemLevel:5}),' [판독:장비 유형·전투력]');
});
test('monitor escapes text, hides retry for read-only, tolerates old payloads',()=>{
 const root={innerHTML:'',querySelectorAll:()=>[]};
 const A={$:s=>s==='#serverRoutineList'?root:null,esc:v=>String(v).replaceAll('<','&lt;'),setStatus:()=>{},state:{}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../admin/js/admin-system.js'),'utf8'),{window:{KinojoAdmin:A}});
 A.renderServerRoutines({});
 const data={automationHealth:{runs:[{id:'x',status:'expired',total:83,done:35,failed:0,errors:'<img>'}]}};
 A.renderServerRoutines(data);
 assert.match(root.innerHTML,/미완료 48/);assert.doesNotMatch(root.innerHTML,/<img>|data-kj-retry/);
 A.renderServerRoutines({...data,characterSchedule:{canEdit:true}});
 assert.match(root.innerHTML,/data-kj-retry/);
});
