const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const edgePath = path.join(root, 'supabase/functions/sanctuary-management/index.ts');
const configPath = path.join(root, 'supabase/config.toml');
const edge = fs.readFileSync(edgePath, 'utf8');
const config = fs.readFileSync(configPath, 'utf8');

for (const token of [
  'EDGE_CONTRACT_AUTHORITY',
  'DB RPC payloads can retain legacy apiVersion/schemaVersion values',
  'JSON.stringify({...body,service:SERVICE,apiVersion,databaseContract,schemaVersion:Number(databaseContract),availableContract:DATABASE_CONTRACT})',
]) assert.ok(edge.includes(token), `Edge contract authority rule missing: ${token}`);

assert.equal(
  edge.includes('JSON.stringify({service:SERVICE,apiVersion:API_VERSION,databaseContract:DATABASE_CONTRACT,...body})'),
  false,
  'DB payload must never overwrite Edge-owned contract fields',
);
assert.ok(config.includes('[functions.sanctuary-management]'), 'sanctuary-management function config missing');
assert.ok(config.includes('entrypoint = "./functions/sanctuary-management/index.ts"'), 'sanctuary-management source entrypoint missing');

console.log('KINOJO sanctuary-management Edge contract authority: PASS');

// Exercise both client generations against the same deployed handler. Database
// payload versions must never override the negotiated browser response.
const vm=require('node:vm'),{stripTypeScriptTypes}=require('node:module');
let handler;
const context=vm.createContext({
  Request,Response,Headers,URL,URLSearchParams,TextEncoder,AbortController,crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,
  Deno:{env:{get:name=>name==='SUPABASE_URL'?'https://fixture.invalid':name==='SUPABASE_SERVICE_ROLE_KEY'?'fixture-service-key':undefined},serve:fn=>{handler=fn;}},
  fetch:async url=>new Response(JSON.stringify(url.endsWith("session_validate_v320")?{ok:true,profile:{id:1,level:1}}:{ok:true,apiVersion:1.8,schemaVersion:446,databaseContract:446,teams:[]})),
});
vm.runInContext(stripTypeScriptTypes(require('node:fs').readFileSync(require('node:path').join(__dirname,'../supabase/functions/_shared/member-images.ts'),'utf8').replace('export async','async')+'\n'+edge.replace(/^import .*member-images.*$/m,''),{mode:'strip'}),context);
(async()=>{
 for(const contract of [458,480,554]){
  const modern=contract===480;
  const result=await handler(new Request('https://fixture.invalid/sanctuary-management',{method:'POST',headers:{'content-type':'application/json',origin:'https://kinojo.info'},body:JSON.stringify({action:'bootstrap',sessionToken:'kws_'+crypto.randomUUID()+crypto.randomUUID(),...(contract!==458?{clientContract:contract}:{})})}));
  const data=await result.json();
  assert.equal(result.status,200);
  assert.equal(String(data.apiVersion),contract===554?'2.6':modern?'2.5':'2.4');
  assert.equal(Number(data.schemaVersion),contract);
  assert.equal(String(data.availableContract),'554');
 }
 console.log('Sanctuary cached/current browser contract negotiation: PASS');
 // Exercise server-qualified guest lookup through the real edge parser with offline responses.
 const calls=[];
 context.fetch=async(url,options)=>{
   const target=new URL(url);
   const reply=body=>new Response(JSON.stringify(body));
   const rpc=target.pathname.split('/').pop();
   if(target.hostname==='fixture.invalid'){
     const payload=JSON.parse(options.body);
     calls.push(rpc);
     if(rpc.endsWith('write_access_v446'))return reply({effectiveWriteEnabled:true});
     if(rpc.endsWith('character_search_v480')){
       assert.equal(payload.p_server_name,'시엘');
       assert.equal(payload.p_character_name,'아침별');
       return reply({officialLookupRequired:true,request:{characterName:'아침별',serverId:1001,raceId:1}});
     }
     if(rpc.endsWith('official_prepare_v457'))return reply({allowed:true});
     if(rpc.endsWith('official_gate_v457'))return reply({ok:true});
     if(rpc.endsWith('official_record_v480'))return reply({ok:true,source:'OFFICIAL',candidate:payload.p_official_payload});
     throw Error(rpc);
   }
   assert.equal(target.hostname,'aion2.plaync.com');
   assert.equal(target.searchParams.get('serverId'),'1001');
   if(target.pathname.includes('/search/'))return reply({list:[
     {characterName:'아침별',serverId:2002,characterId:'wrong-server'},
     {characterName:'아침별',serverId:1001,characterId:'right-server'}
   ]});
   assert.equal(target.searchParams.get('characterId'),'right-server');
   return reply({profile:{characterName:'아침별',raceId:1,serverName:'시엘',className:'검성',profileImage:'https://example.invalid/?charKey=12345678901'},metrics:{pve:{itemLevel:5100,combatPower:1099000}}});
 };
 const search=await handler(new Request('https://fixture.invalid/sanctuary-management',{
   method:'POST',headers:{'content-type':'application/json',origin:'https://kinojo.info'},
   body:JSON.stringify({action:'character-search',clientContract:554,sessionToken:'kws_'+'x'.repeat(42),teamId:77,query:'아침별[시엘]'})
 }));
 const parsed=await search.json();
 assert.equal(search.status,200,parsed.message);
 assert.equal(parsed.candidate.serverId,1001);
 assert.equal(parsed.candidate.pveCombatPower,1099000);
 assert.equal(parsed.candidate.pveItemLevel,5100);
 assert.equal(calls.filter(n=>n.endsWith('official_prepare_v457')).length,2);
 assert.equal(calls.filter(n=>n.endsWith('official_gate_v457')).length,2);
 console.log('PASS explicit server, official search and info parsing, request gate');
})().catch(error=>{console.error(error);process.exitCode=1;});
