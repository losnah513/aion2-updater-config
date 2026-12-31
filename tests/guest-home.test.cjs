// Chrome integration with isolated, in-memory replies. No request goes to production.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const {isolatePlaywrightPage}=require('./helpers/visitor-traffic');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),origin='http://127.0.0.1:49011';
const cases={PC:[[1920,846],[1440,900],[1280,800]],A:[[344,882],[320,720],[360,880]],
 B:[[390,844],[400,640],[412,915]],C:[[768,1024],[820,1180],[720,828]],D:[[1024,768],[1180,820],[700,620]]};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
// A silent PCM fixture exercises the real media element without fetching audio.
const track={id:'ffad2733-d0ef-4c98-8e1a-cccee1d9972a',title:'재생 검수',extension:'mp3',playCount:1};
const fileName=track.id+'.mp3';
const wave=Buffer.alloc(44+16000*15);
wave.write('RIFF');wave.writeUInt32LE(wave.length-8,4);wave.write('WAVEfmt ',8);
wave.writeUInt32LE(16,16);wave.writeUInt16LE(1,20);wave.writeUInt16LE(1,22);
wave.writeUInt32LE(8000,24);wave.writeUInt32LE(16000,28);wave.writeUInt16LE(2,32);
wave.writeUInt16LE(16,34);wave.write('data',36);wave.writeUInt32LE(wave.length-44,40);
async function setup(browser,type,media=false){
 const mobile=type!=='PC';
 const p=await browser.newPage({viewport:{width:cases[type][0][0],height:cases[type][0][1]},
  isMobile:mobile,hasTouch:mobile,serviceWorkers:'block',...(mobile?{userAgent:'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36'}:{})});
 p.setDefaultTimeout(8000);
 const errors=[],requests=[];
 p.on('pageerror',err=>errors.push(err.message));
 let identity;
 const replies=async r=>{
  const req=r.request(),url=new URL(req.url());let k=url.pathname;
  const json=data=>r.fulfill({json:data,headers:{'access-control-allow-origin':'*'}});
  if(req.method()==='OPTIONS')return r.fulfill({headers:{'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET, POST, OPTIONS'}});
  if(media&&k.endsWith('/'+fileName)){
   const signed=k.includes('/test-r2/');
   requests.push(signed?'signed':'original');
   if(signed&&media==='fail')return r.fulfill({status:403,body:''});
   return r.fulfill({contentType:'audio/wav',body:wave,headers:{'access-control-allow-origin':'*'}});
  }
  if(media&&k.endsWith('/kinojo-home-bgm')&&url.searchParams.get('action')==='playlist'){
   assert.equal(req.headers().accept,'application/vnd.kinojo.playback+json');
   return json({ok:true,tracks:[track],playback:{ttl:3600,urls:{[fileName]:origin+'/test-r2/'+fileName}}});
  }
  if(url.origin===origin){
   if(req.method()==='HEAD')return r.fulfill({headers:{date:new Date().toUTCString()}});
   const file=path.resolve(root,'.'+decodeURIComponent(k)+(k.endsWith('/')?'index.html':''));
   if(file.startsWith(root+path.sep)&&fs.existsSync(file)&&fs.statSync(file).isFile())return r.fulfill({path:file});
   return r.fulfill({status:404,body:''});
  }
  if (k.endsWith('/kinojo-member-read')) {
   const body=req.postDataJSON();
   assert(identity && body.sessionToken===identity);
   assert(!('p_pass_key' in body.params || 'p_credential' in body.params));
   k='/member/'+body.operation;
  }
  if(k.includes('/rest/v1/rpc/kinojo_web_get_') && /hof|legion|sanctuary/.test(k))errors.push('unexpected legacy read');
  requests.push(k);
  if(k.endsWith('/kj_aion_feed')){
   const now=new Date().toISOString();
   return json({now,checked:now,prefs:{},items:[{id:'a'.repeat(24),title:'공식 공지 예시',summary:'점검 안내',posted:now,updated:now}]});
  }
  if(k.endsWith('/kinojo-member-auth')){
    const body=req.postDataJSON();
    if(body.action==='login')identity='kws_'+require('node:crypto').randomBytes(36).toString('hex');
    else if(!identity||identity!==body.sessionToken)return json({ok:false,code:'SESSION_REVOKED',message:'SESSION_INVALID'});
    if(body.action==='logout')identity=null;
    return json({ok:true,session:{token:identity},profile:{id:1,mainCharacter:'예시회원',role:'MEMBER',level:1}});
  }
  if(k.endsWith('/kinojo_web_get_sanctuary_master'))return json({ok:true,items:['rudra','bagot','kaldrix','sanctuary4'].map((code,i)=>({code,id:i+1,name:'성역 '+(i+1)}))});
  if(k.endsWith('/kinojo_web_get_hof_display_v301'))return json({ok:true,summarySections:{pveTop:[{name:'예시회원',value:120000}]}});
  if(k.endsWith('/sanctuary-management'))return json({ok:true,occurrences:[]});
  if(k.includes('kinojo-home-bgm'))return json({ok:true,tracks:[]});
  return json({ok:true,items:[],rows:[],groups:[]});
 };
 await p.route('**/*',replies);
 await isolatePlaywrightPage(p);
 return {p,errors,requests,revoke:()=>{identity=null},home:origin+(mobile?'/m/':'/')};
}
async function login(p){
 await p.click('#kinojoLoginBtn');
 await p.fill('#kinojoLoginCodeInput',String(Date.now()).slice(-6));
 await p.click('#kinojoLoginSubmitBtn');
 await p.waitForSelector('#homeRecords .v3-row');
 await p.waitForSelector('.kinojo-sanctuary-link');
 await p.waitForSelector('#kinojoLoginModal',{state:'hidden'});
}
async function inspect(p,member){
 await p.waitForSelector(member?'#homeRecords tr':'.guest-home');
 await p.waitForSelector('[data-bgm-more]',{state:'attached'});
 await p.evaluate(()=>document.fonts.ready.then(()=>true));
 await pause(350);
 const data=await p.evaluate(async()=>{
  const q=s=>document.querySelector(s),count=s=>document.querySelectorAll(s).length;
  const nodes=[...document.querySelectorAll('.kinojo-home-workspace,.kinojo-home-workspace section,.guest-image,footer,[data-home-bgm]')];
  const box=()=>nodes.flatMap(el=>{const b=el.getBoundingClientRect();return [b.x,b.y,b.width,b.height]});
  const base=box(),more=q('[data-bgm-more]');
  let delta=0,opened;
  for(let i=0;i<2;i++){
   more.click();
   if(!i)opened=more.ariaExpanded;
   const start=performance.now();
   do { await new Promise(requestAnimationFrame);delta=Math.max(delta,...box().map((x,n)=>Math.abs(x-base[n]))); } while(performance.now()-start<380);
  }
  return {size:[innerWidth,innerHeight],meta:q('.home-meta')?.textContent,credit:count('.footer-powered'),guest:count('.guest-home a'),
   hall:count('#sideDrawer a[href*="hof/"]'),legion:count('#kinojoTopLegionToggle'),tree:count('#sideDrawer a[href*="legion-tree/"]'),
   roster:count('#sideDrawer a[href*="legion-roster/"]'),san:count('#kinojoTopSanctuaryToggle'),schedule:count('.kinojo-sanctuary-link'),
   overflow:document.documentElement.scrollWidth-innerWidth,players:count('[data-home-bgm]'),opened,closed:more.ariaExpanded,delta};
 });
 const expected={meta:member?'아이온2 · 지켈 서버 · 깡 레기온':'아이온2 · 시뮬레이터',credit:+(member&&!new URL(p.url()).pathname.startsWith('/m/')),guest:member?0:3,
  hall:+member,legion:+member,tree:+member,roster:+member,san:+member,schedule:member?4:0,overflow:0,players:1,opened:'true',closed:'false',delta:0};
 for(const [k,v] of Object.entries(expected))assert.equal(data[k],v,k+' '+JSON.stringify(data));
 assert.deepEqual(data.size,Object.values(p.viewportSize()));
 return data;
}
async function run(browser,type){
 const {p,errors,requests,home,revoke}=await setup(browser,type);
 try{
 await p.goto(home);
 for(let member of [false,true]){
  if(member)await login(p);
  for(let [width,height] of cases[type]){
   await p.setViewportSize({width,height});
   const result=await inspect(p,member);
   if(process.env.GUEST_SCREENSHOTS)await p.screenshot({path:path.join(process.env.GUEST_SCREENSHOTS,type+'-'+width+(member?'-member':'-guest')+'.png')});
   console.log(type,width,height,member?'member':'guest','delta',result.delta);
  }
  await p.click('#drawerToggleBtn');await p.waitForSelector('#sideDrawer.open');await p.keyboard.press('Escape');await pause(300);
  if(!member)assert(!requests.some(k=>/hof_display|sanctuary|legion_ranking/.test(k)),requests.join(','));
 }
 await p.evaluate(()=>{
   localStorage.setItem('kinojo_ranking_last_good_fixture','private');
   sessionStorage.setItem('kinojo_cache_roster:fixture','private');
   localStorage.setItem('kinojo_bgm_fixture','preserve');
 });
 await p.click('#kjAccountToggle');await p.click('#kinojoLogoutBtn');
 await inspect(p,false);
 assert.deepEqual(await p.evaluate(()=>[localStorage.getItem('kinojo_ranking_last_good_fixture'),
   sessionStorage.getItem('kinojo_cache_roster:fixture'),localStorage.getItem('kinojo_bgm_fixture')]),[null,null,'preserve']);
 await login(p);await inspect(p,true);
 await p.reload();await p.waitForSelector('#homeRecords tr');await inspect(p,true);
 revoke();await p.goto(home+'hof/');await p.waitForURL(home);await p.waitForSelector('.guest-home');
 assert.deepEqual(errors,[]);
 console.log(type,'logout, relogin, restore, invalid session OK');
 }catch(e){console.error(type,new URL(p.url()).pathname,errors,requests.slice(-10));throw e}finally{await p.context().close()}
}

async function music(browser,type){
 for(const mode of ['signed','fail']){
  const {p,requests,home,errors}=await setup(browser,type,mode);
  try{
   await p.goto(home);
   await p.waitForSelector('.guest-home');
   await p.waitForFunction(()=>document.querySelector('audio')?.readyState>=2);
   if(await p.locator('audio').first().evaluate(a=>a.paused))await p.locator('[data-bgm-play]').click();
   await p.waitForFunction(()=>document.querySelector('audio')?.currentTime>0.1);
   assert(requests.includes('signed'));
   assert.equal(requests.includes('original'),mode==='fail');
   const audio=await p.locator('audio').first().elementHandle();
   for(const member of [false,true,false]){
    if(member)await login(p);
    await inspect(p,member);
    assert(await audio.evaluate(a=>a.isConnected&&!a.paused&&a.currentTime>0));
    assert(!await p.evaluate(()=>[localStorage,sessionStorage].some(s=>JSON.stringify(s).includes('/test-r2/'))));
    if(member){await p.click('#kjAccountToggle');await p.click('#kinojoLogoutBtn')}
   }
   assert.deepEqual(errors,[]);
   console.log(type,mode,'guest, member, logout playback OK');
  }catch(error){console.error(type,mode,requests.slice(-16),errors,await p.locator('audio').evaluateAll(nodes=>nodes.map(a=>[a.paused,a.readyState,a.error?.code,a.currentTime])));throw error}finally{await p.context().close()}
 }
}
async function lifecycle(browser,type){
 const {p,requests,home,errors}=await setup(browser,type);
 try{
  await p.goto(home);
  await p.click('#kjAionFeed summary');await p.waitForSelector('#kjAionFeed article');
  await p.click('#kjAionFeed summary');
  await p.route('**/functions/v1/kinojo-member-auth',route=>{
   if(route.request().method()==='OPTIONS')return route.fallback();
   return route.fulfill({json:{ok:false,message:'인증 실패'},headers:{'access-control-allow-origin':'*'}});
  });
  await p.click('#kinojoLoginBtn');
  await p.fill('#kinojoLoginCodeInput',String(Date.now()).slice(-6));
  await p.click('#kinojoLoginSubmitBtn');
  await p.waitForFunction(()=>document.querySelector('#kinojoLoginStatus')?.textContent.includes('인증 실패'));
  await p.keyboard.press('Escape');
  await p.unroute('**/functions/v1/kinojo-member-auth');
  await inspect(p,false);
  await login(p);
  let release;
  const waiting=new Promise(resolve=>{release=resolve});
  await p.route('**/functions/v1/kinojo-member-auth',async route=>{
   if(route.request().method()!=='OPTIONS')await waiting;
   return route.fallback();
  });
  requests.length=0;
  await p.goto(home+'ranking/',{waitUntil:'domcontentloaded'});
  await pause(350);
  assert(await p.evaluate(()=>getComputedStyle(document.documentElement).display==='none'));
  assert(!requests.some(k=>k.includes('legion_ranking')));
  release();
  await p.waitForFunction(()=>window.KinojoMembership.active());
  await p.click('#kjAccountToggle');await p.click('#kinojoLogoutBtn');
  await p.waitForURL(home);await inspect(p,false);
  assert.deepEqual(errors,[]);
  console.log(type,'notice, rejected login, delayed verification, direct logout OK');
 }finally{await p.context().close()}
}
async function flow(browser,type){
 const {p,home,errors}=await setup(browser,type);
 try{
  await p.goto(home);
  for(const name of ['arcana','daevanion','pet']){
   await p.click('.guest-home a[href*="'+name+'/"]');
   await p.waitForURL(url=>url.pathname.includes('/'+name+'/'));
   await p.waitForFunction(()=>document.querySelector('iframe[data-kinojo-content]')?.contentDocument?.querySelector('main,body *'));
   assert.equal(await p.locator('#kinojoTopLegionToggle').count(),0);
   await p.goBack();await p.waitForSelector('.guest-home');
   assert.equal(await p.locator('[data-home-bgm]').count(),1);
  }
  await login(p);
  await p.click('.kinojo-directory-list a[href*="hof/"]');
  await p.waitForURL(home+'hof/');
  await p.waitForFunction(()=>document.querySelector('iframe[data-kinojo-content]')?.contentWindow?.KinojoMembership?.active());
  await p.click('#kjAccountToggle');await p.click('#kinojoLogoutBtn');
  await p.waitForURL(home);await inspect(p,false);
  await p.goBack({waitUntil:'commit'});
  await p.waitForSelector('.guest-home');
  await p.waitForURL(home);
  assert.equal(await p.locator('#kinojoTopLegionToggle').count(),0);
  assert.deepEqual(errors,[]);
  console.log(type,'tools, back, member logout, back OK');
 }catch(e){console.error(type,new URL(p.url()).pathname,errors);throw e}
 finally{await p.context().close()}
}
async function direct(browser,type){
 const {p,requests,home,errors}=await setup(browser,type);
 const paths=['hof/','ranking/','legion-roster/','legion-tree/','sanctuary/','sanctuary-schedule/','sanctuary-management/'];
 if(type==='PC')paths.push('hall-of-fame/','desktop/hall-of-fame/','desktop/sanctuary/','sanctuary/temporary/editor.html');
 try{
  for(const route of paths){
   await p.goto(home+route+'?id=1#detail',{waitUntil:'commit'});
   await p.waitForURL(home);
   await p.waitForSelector('.guest-home');
   assert.equal(await p.locator('#kinojoTopLegionToggle').count(),0);
   assert(!requests.some(k=>/hof_display|sanctuary|legion_ranking|legion_tree|legion_roster/.test(k)),requests.join(','));
   console.log(type,'blocked',route);
  }
  assert.deepEqual(errors,[]);
  await login(p);
  for(const route of paths.slice(0,5)){
   await p.goto(home+route);
   await p.waitForFunction(()=>window.KinojoMembership?.active());
   assert.equal(await p.evaluate(()=>getComputedStyle(document.documentElement).display==='none'),false);
   assert(new URL(p.url()).pathname.endsWith(route));
   console.log(type,'allowed',route);
  }
 }catch(e){console.error(type,new URL(p.url()).pathname,errors);throw e}
 finally{await p.context().close()}
}
(async()=>{
 const b=await chromium.launch({channel:process.env.CHROME_CHANNEL||undefined,args:process.argv.slice(2).every(v=>v.startsWith('music-'))?['--autoplay-policy=no-user-gesture-required']:[]});
 const plans = {home:run, direct, flow, music, life:lifecycle};
 const args = process.argv.slice(2);
 const selected = args.length ? args : Object.keys(cases).flatMap(type =>
  Object.keys(plans).map(plan=>plan+'-'+type));
 try {
  for (const name of selected) {
   const [plan,type] = name.includes('-') ? name.split('-') : ['home',name];
   await plans[plan](b,type);
  }
 }
 finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
