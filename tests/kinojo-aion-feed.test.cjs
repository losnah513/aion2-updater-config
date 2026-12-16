const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../supabase/functions/aion2-notice-sync/index.ts'),'utf8');
const now=Date.parse('2026-12-15T11:00Z');
const ctx=vm.createContext({Deno:{serve(){}},Date,AbortSignal,TextEncoder,crypto:require('node:crypto').webcrypto,setTimeout:f=>f()});
vm.runInContext(code,ctx);
const parse=(body,title='[안내] 12/16(수) AION2 정기점검 안내')=>ctx.maintenance(title,ctx.plain(body),now);
const normal='■ 점검 일시: 12/16 04:30 ~ 07:30 ※ 점검 시간은 연장될 수 있습니다.';
test('KST and pending end',()=>{
 const m=parse(normal);assert.equal(m.start,'2026-12-15T19:30:00.000Z');assert.equal(m.end,'2026-12-15T22:30:00.000Z');
 assert.equal(ctx.label(m,now),'planned');assert.equal(ctx.label(m,Date.parse(m.start)),'checking');assert.equal(ctx.label(m,Date.parse(m.end)),'waiting');
 assert.equal(parse('점검 일시: 12/16 04:30 ~ 추후 안내').end,null);
 assert.equal(parse('점검 일시: 12/31 23:30 ~ 01:00').end,'2026-12-31T16:00:00.000Z');
});
test('completion must be explicit',()=>{
 for(const msg of ['점검 완료 후 지급','일부 서버 점검이 완료되어','조기 완료될 수 있습니다','점검이 완료되는 경우'])assert.notEqual(parse(msg+normal).phase,'done');
 assert.equal(parse('점검이 완료되어 정상적으로 게임을 이용하실 수 있습니다.'+normal).phase,'done');
 assert.equal(parse('점검이 취소되었습니다.'+normal).phase,'cancelled');
 assert.equal(parse('긴급 점검이 진행 중입니다.').phase,'active');
 assert.equal(parse('점검이 08:30까지 연장되었습니다. '+normal).end,'2026-12-15T23:30:00.000Z');
 assert.equal(parse('<s>점검 일시: 12/16 02:30 ~ 03:30</s>'+normal).start,parse(normal).start);
});
test('scope exclusions',()=>{
 for(const title of ['홈페이지 점검','결제 점검','무점검 패치'])assert.equal(parse(normal,title).phase,undefined);
 assert.equal(parse(normal,'브리트라 서버 긴급 점검').phase,'review');
 assert.equal(parse(normal,'지켈 서버 긴급 점검').phase,'planned');
});
test('baseline, edits without timestamp changes, restart and separate completion',async()=>{
 const key='a'.repeat(24),title='12/16 정기점검 안내';
 let rows=[{id:key,title,statusCode:1,visibilityCode:1,timestamps:{postedAt:new Date(now).toISOString()}}];
 let html=normal;
 ctx.get=async url=>{if(url.includes('search'))return {contentList:rows};const row=rows.find(x=>url==='/'+x.id);return {article:{content:{id:row.id,content:row.id===key?html:'점검이 완료되었습니다.'},contentMeta:{title:row.title}}}};
 let {data}=await ctx.collect({},now);assert.equal(data.events.length,0);
 html=normal.replace('07:30','08:30');data=(await ctx.collect(data,now+35*60000)).data;assert.equal(data.events.length,1);
 data=(await ctx.collect(JSON.parse(JSON.stringify(data)),now+72*60000)).data;assert.equal(data.events.length,1);
 rows.unshift({...rows[0],id:'b'.repeat(24),title:'12/16 정기점검 완료',timestamps:{postedAt:'2026-12-15T22:40:00Z'}});
 data=(await ctx.collect(data,Date.parse('2026-12-15T22:41Z'))).data;
 assert.equal(data.items.find(x=>x.id===key).phase,'done');
 ctx.get=async()=>({contentList:[]});await assert.rejects(ctx.collect(data),/empty/);
});
