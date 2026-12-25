const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic');
(async()=>{const server=http.createServer((req,res)=>{if(req.url==='/bridge.js'){res.setHeader('content-type','text/javascript; charset=utf-8');return res.end(fs.readFileSync(path.join(__dirname,'../ui/kinojo-admin-notifications.js')));}res.setHeader('content-type','text/html; charset=utf-8');res.end('<html><body>Original page<button>Origin</button></body></html>');});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{browser=await chromium.launch({headless:true,...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{})});
const base='http://127.0.0.1:'+server.address().port;
for(const [route,width]of [['/hof/',1440],['/m/hof/',320],['/admin/',1440]]){
 const receipts=new Map();
 async function connect(client){
   await client.exposeFunction('receiptStore',(id,keys=[])=>{
     if(!receipts.has(id))receipts.set(id,new Set());
     const seen=receipts.get(id);
     for(const key of keys)seen.add(key);
     return [...seen];
   });
   await client.evaluate(()=>{
     window.account={id:101};
     window.session={token:'offline-session-one'};
     window.summary={ok:true,totalCount:0};
     window.KinojoAuthSessionCore={getSession:()=>window.session,getAccount:()=>window.account};
     window.KinojoApi={getAction:async()=>window.defer?await new Promise(r=>window.release=r):
       {...window.summary,confirmedNoticeKeys:await window.receiptStore(window.account.id)}};
     window.KinojoSupabaseRpcCore={rpc:async(name,params)=>{
       if(name!=='kinojo_ack_admin_notices'||params.p_session_token!==window.session.token||'p_member_id' in params)throw Error('unexpected RPC');
       if(window.offline)throw Error('offline');
       await window.receiptStore(window.account.id,params.p_keys);
       return {ok:true};
     }};
   });
 }
 const context=await browser.newContext({viewport:{width,height:800}});const page=await context.newPage();await isolatePlaywrightPage(page);
 await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.fallback():r.abort());await page.goto(base+route);
 await connect(page);
 await page.evaluate(()=>document.body.dataset.kinojoLayout='daevanion');
 for(const name of ['kinojo-page-theme','kinojo-data-layout']){
   await page.addStyleTag({path:path.join(__dirname,'../ui/'+name+'.css')});
 }
 await page.addScriptTag({url:base+'/bridge.js'});
 const send=async data=>page.evaluate(async d=>{window.summary=d;await window.KinojoApi.getAction('notificationSummary',{});},data);
 const payload=(bytes,key='a'.repeat(32))=>({ok:true,totalCount:0,storageAlert:{databaseBytes:bytes,alertBytes:400000000,targetBytes:500000000,loginKey:key}});
 await page.evaluate(()=>{window.defer=true;window.pending=window.KinojoApi.getAction('notificationSummary',{});});
 await page.evaluate(d=>{window.session={token:'offline-new-session'};window.defer=false;window.release(d);},payload(480000000,'c'.repeat(32)));
 await page.evaluate(()=>window.pending);assert.equal(await page.locator('dialog').count(),0,'stale login response ignored');
 await send(payload(400000000));assert.equal(await page.locator('dialog').count(),0);
 await send(payload(400000001));await page.locator('dialog').waitFor({state:'visible'});
 assert.match(await page.locator('dialog').innerText(),/DB 용량 주의/);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2),false);
 if(process.env.CHARACTER_UI_EVIDENCE)await page.screenshot({path:path.join(process.env.CHARACTER_UI_EVIDENCE,'capacity-'+width+'-'+(route.includes('admin')?'admin':'web')+'.png')});
 await page.locator('dialog button').click();await page.locator('dialog').waitFor({state:'detached'});await send(payload(480000000));assert.equal(await page.locator('dialog').count(),0);
 await page.evaluate(()=>{window.session={token:'offline-session-two'};window.dispatchEvent(new CustomEvent('kinojo:auth-changed',{detail:{loggedIn:true}}));});
 await send(payload(499000000,'b'.repeat(32)));await page.locator('dialog').waitFor({state:'visible'});await page.keyboard.press('Escape');await page.locator('dialog').waitFor({state:'detached'});assert.equal(await page.locator('dialog').count(),0);
 if(!route.includes('admin')){
 for(const kind of ['change','failure']){
 const row={ok:true,calendarAlerts:[{kind,at:kind==='change'?'2026-12-23T00:01:00Z':'2026-12-23T00:02:00Z',msg:'지켈 21:40'}]};
 await send(row);
 const card=page.locator('.kinojo-admin-notification-card');
 await card.waitFor({state:'visible',timeout:3500});
 assert.match(await card.innerText(),/지켈 21:40/);
 assert.deepEqual(await card.evaluate(el=>[el,...el.querySelectorAll('button')].map(e=>getComputedStyle(e).borderRadius)),['17px','10px','10px']);
 assert.notEqual(await card.evaluate(el=>getComputedStyle(el).boxShadow),'none');
 await send(row);
 await card.getByRole('button',{name:kind==='change'?'확인':'알림 닫기'}).click();
 await card.waitFor({state:'detached'});
 await page.evaluate(()=>{
   window.dispatchEvent(new CustomEvent('kinojo:auth-changed',{detail:{loggedIn:false}}));
   sessionStorage.clear();
   window.dispatchEvent(new CustomEvent('kinojo:auth-changed',{detail:{loggedIn:true}}));
 });
 row.calendarAlerts[0].at='2026-12-24T12:00:00Z';
 await send(row);assert.equal(await card.count(),0);
 }
 const changed={ok:true,calendarAlerts:[{kind:'change',at:'2026-12-24T12:00:00Z',msg:'지켈 22:00'}]};
 const notice=page.locator('.kinojo-admin-notification-card');
 for(const id of [101,102]){
   await page.evaluate(id=>window.account={id},id);
   await send(changed);
   await notice.getByRole('button',{name:'확인'}).click();
   await notice.waitFor({state:'detached'});
 }
 await page.evaluate(()=>window.account={id:101});
 await send(changed);assert.equal(await notice.count(),0);
 // Separate browser stores, shared account receipts.
 const secondContext=await browser.newContext();
 const other=await secondContext.newPage();
 await isolatePlaywrightPage(other);
 await other.goto(base+route);
 const batch={ok:true,calendarAlerts:['일반 이벤트 시간표 갱신 · 20261223 · 공식 매칭 우선','다음 일정'].map((msg,i)=>({kind:'change',msg,at:'2026-12-24T12:0'+(2-i)+':00Z'}))};
 await connect(other);
 await other.evaluate(data=>{window.summary=data;},batch);
 await other.addScriptTag({url:base+'/bridge.js'});
 await send(batch);
 await other.getByText(batch.calendarAlerts[0].msg).waitFor({timeout:5000});
 if(process.env.CHARACTER_UI_EVIDENCE)await notice.screenshot({path:path.join(process.env.CHARACTER_UI_EVIDENCE,'admin-notice-'+width+'.png')});
 await notice.getByRole('button',{name:'알림 닫기'}).click();
 await page.getByText('다음 일정').waitFor({state:'visible'});
 await other.evaluate(()=>window.KinojoApi.getAction('notificationSummary',{}));
 await other.getByText('다음 일정').waitFor({timeout:3000});
 await other.getByRole('button',{name:'확인'}).click();
 await other.locator('article').waitFor({state:'detached'});
 await send(batch);
 await notice.waitFor({state:'detached'});
 await secondContext.close();
 assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(key=>key.startsWith('kinojo_admin_notification_seen'))),false);
 const legacy={ok:true,calendarAlerts:[{kind:'change',at:'2026-12-25',msg:'기존 확인'}]};
 await page.evaluate(()=>localStorage.setItem('kinojo_admin_notification_seen_v444:id:101',JSON.stringify(['CALENDAR:["change","기존 확인"]'])));
 await send(legacy);
 assert.equal(await notice.count(),0);
 assert(receipts.get(101).has('CALENDAR:["change","기존 확인"]'));
 assert.equal(await page.evaluate(()=>localStorage.getItem('kinojo_admin_notification_seen_v444:id:101')),null);
 await page.evaluate(()=>window.offline=true);
 await send({ok:true,latestSupportRequest:{id:999}});
 await notice.getByRole('button',{name:'확인'}).click();
 await notice.getByRole('status').waitFor({state:'visible',timeout:3000});
 assert(!receipts.get(101).has('FORCE_REQUEST:999'));
 await page.evaluate(()=>window.offline=false);
 await notice.getByRole('button',{name:'확인'}).click();
 await notice.waitFor({state:'detached'});
 assert(receipts.get(101).has('FORCE_REQUEST:999'));
 await send(batch);assert.equal(await notice.count(),0);
 for(const [type,hash]of [['code','#requests'],['image','#members/character-images']]){
 await send(type==='code'?{ok:true,totalCount:1,latestCodeRequest:{requestId:'fixture-code',characterName:'Synthetic',createdAt:'2026-11-06T00:00:00Z'}}:{ok:true,totalCount:1,latestImageRequest:{requestId:'fixture-image',characterName:'Synthetic',createdAt:'2026-11-06T00:01:00Z'}});
 const card=page.locator('.kinojo-admin-notification-card');await card.waitFor({state:'visible'});
 const popupPromise=page.waitForEvent('popup');
 if(type==='image'){await card.locator('a').focus();await page.keyboard.press('Enter');}else await card.click();
 const popup=await popupPromise;await popup.waitForLoadState('domcontentloaded');assert.equal(new URL(popup.url()).hash,hash);
 assert.equal(page.url(),base+route);assert.equal(await popup.evaluate(()=>window.opener===null),true);await popup.close();
 await card.waitFor({state:'detached'});
 }
 }else{await send({ok:true,latestCodeRequest:{requestId:'never-render',characterName:'Synthetic'}});assert.equal(await page.locator('.kinojo-admin-notification-card').count(),0);}
 await context.close();
}
console.log('PASS: account receipts across browser contexts, legacy import, retry, >400MB boundary, per-login dedupe/relogin, admin+PC+320px dialog, Escape, notification mouse/keyboard new tabs and opener isolation; original URL preserved');
}finally{await browser?.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1});
